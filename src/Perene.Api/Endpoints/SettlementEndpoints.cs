using Perene.Application;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;
using System.Text.Json;
using Npgsql;
using Perene.Domain;

internal static partial class SuccessionEndpoints
{
    record WindowInput(Guid ClaimId, Guid OpinionId);
    record ChoiceInput(string Action);
    record ExecuteInput(Guid QuoteId, Guid IdempotencyKey);
    record ClockInput(string Step);
    record DisputeInput(string Reason);
    record ResolutionInput(string Fixture);
    record ValidContext(CaseRow Case, ClaimRow Claim, Guid OpinionId, string Digest, PolicyDecision Decision, RepresentationRow? Representation);
    record WindowRow(Guid Id, Guid OpinionId, string Digest, DateTimeOffset Closes);
    record ApprovalRow(Guid Id, Guid WindowId, string Action, string Digest, DateTimeOffset? Expires, string Destination, Guid? RepresentationId);
    static void MapSettlement(RouteGroupBuilder api)
    {
        api.MapGet("/cases/{id:guid}/settlement", SettlementView);
        api.MapPost("/cases/{id:guid}/windows", OpenWindow);
        api.MapPost("/claims/{id:guid}/choice", Choose);
        api.MapPost("/claims/{id:guid}/approve", Approve);
        api.MapPost("/claims/{id:guid}/quotes", Quote);
        api.MapPost("/claims/{id:guid}/execute", Execute);
        api.MapPost("/quotes/{id:guid}/authorize", AuthorizeQuote);
        api.MapGet("/claims/{id:guid}/quotes/current", CurrentQuote);
        api.MapPost("/cases/{id:guid}/disputes", Dispute);
        api.MapPost("/cases/{id:guid}/resolve", Resolve);
        api.MapPost("/cases/{id:guid}/revoke", Revoke);
        api.MapPost("/demo/clock", Advance);
    }

    static async Task<bool> IsRevoked(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid k, CancellationToken ct) => (bool)(await Scalar(c, tx, "SELECT EXISTS(SELECT 1 FROM succession_case WHERE workspace_id=@w AND id=@k AND revoked_at IS NOT NULL)", ct, ("w", w), ("k", k)))!;
    static async Task<string> CurrentPolicyDigest(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid k, CancellationToken ct)
    {
        var asOf = DateOnly.FromDateTime((await Now(c, tx, w, ct)).UtcDateTime);
        var raw = new List<string>();
        await using var cmd = Cmd(c, tx, "SELECT config_json FROM policy_version WHERE effective_from<=@date ORDER BY code,version", ("date", asOf));
        await using var rd = await cmd.ExecuteReaderAsync(ct);
        while (await rd.ReadAsync(ct))
            raw.Add(rd.GetString(0));
        return AuditHash.Digest(JsonSerializer.Serialize(raw));
    }

    static async Task<DateTimeOffset> Now(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, CancellationToken ct) => new((DateTime)(await Scalar(c, tx, "SELECT demo_now FROM workspace WHERE id=@w", ct, ("w", w)))!, TimeSpan.Zero);
    static async Task<ValidContext?> Valid(NpgsqlConnection c, NpgsqlTransaction tx, ActorSession a, Guid claimId, CancellationToken ct)
    {
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || await IsRevoked(c, tx, a.Workspace, k.Id, ct))
            return null;
        var cl = (await Claims(c, tx, a.Workspace, k.Id, ct)).SingleOrDefault(x => x.Id == claimId);
        if (cl is null || cl.State != "VERIFIED")
            return null;
        var(yes, no) = await Votes(c, tx, a.Workspace, k, ct);
        if (yes < 2 || no != 0 || await Latest(c, tx, a.Workspace, k.Id, null, "DEATH", ct) != "APPROVED")
            return null;
        await Exec(c, tx, "SELECT public.perene_lock_policy_catalog()", ct);
        var pd = await CurrentPolicyDigest(c, tx, a.Workspace, k.Id, ct);
        await using var cmd = Cmd(c, tx, "SELECT o.id,o.input_digest,o.policy_digest,o.shared_revision,o.identity_revision,cl.identity_revision,o.result_json FROM opinion o JOIN claim cl ON cl.workspace_id=o.workspace_id AND cl.id=o.claim_id WHERE o.workspace_id=@w AND o.claim_id=@cl ORDER BY o.created_at DESC,o.id DESC LIMIT 1", ("w", a.Workspace), ("cl", claimId));
        await using var rd = await cmd.ExecuteReaderAsync(ct);
        if (!await rd.ReadAsync(ct) || rd.GetString(2) != pd || rd.GetInt64(3) != k.Revision || rd.GetInt64(4) != rd.GetInt64(5))
            return null;
        using var doc = JsonDocument.Parse(rd.GetString(6));
        var d = doc.RootElement.GetProperty("decision").Deserialize<PolicyDecision>(PolicyJson)!;
        if (d.Outcome != "ELIGIBLE" || d.RequiredDestination is not ("DIRECT" or "SUPERVISED") || d.AllowedActions.Length == 0)
            return null;
        var opinionId = rd.GetGuid(0);
        var digest = rd.GetString(1);
        await rd.DisposeAsync();
        RepresentationRow? rep = null;
        if (d.RequiredDestination == "SUPERVISED")
        {
            rep = await Representation(c, tx, a.Workspace, claimId, ct);
            if (rep?.Representative is not Guid representative || !await ReviewedRepresentativeEvidence(c, tx, a.Workspace, claimId, representative, ct))
                return null;
            var facts = doc.RootElement.GetProperty("facts");
            if (!facts.TryGetProperty("representationId", out var rid) || rid.ValueKind != JsonValueKind.String || rid.GetGuid() != rep.Id)
                return null;
        }
        else if (await IsMinor(c, tx, a.Workspace, claimId, ct))
            return null;
        return new(k, cl, opinionId, digest, d, rep);
    }

    static async Task<WindowRow?> Window(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, ValidContext v, CancellationToken ct)
    {
        await using var cmd = Cmd(c, tx, "SELECT id,opinion_id,context_digest,closes_at FROM contest_window WHERE workspace_id=@w AND claim_id=@cl AND invalidated_at IS NULL", ("w", w), ("cl", v.Claim.Id));
        await using var rd = await cmd.ExecuteReaderAsync(ct);
        if (!await rd.ReadAsync(ct) || rd.GetString(2) != v.Digest)
            return null;
        return new(rd.GetGuid(0), rd.GetGuid(1), rd.GetString(2), new(rd.GetDateTime(3), TimeSpan.Zero));
    }

    static async Task<ApprovalRow?> Approval(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, ValidContext v, WindowRow win, CancellationToken ct)
    {
        await using var cmd = Cmd(c, tx, "SELECT id,window_id,action,context_digest,expires_at,destination,representation_id FROM approval WHERE workspace_id=@w AND claim_id=@cl AND revoked_at IS NULL", ("w", w), ("cl", v.Claim.Id));
        await using var rd = await cmd.ExecuteReaderAsync(ct);
        if (!await rd.ReadAsync(ct) || rd.GetGuid(1) != win.Id || rd.GetString(3) != v.Digest || rd.GetString(5) != v.Decision.RequiredDestination || (rd.IsDBNull(6) ? (Guid? )null : rd.GetGuid(6)) != v.Representation?.Id)
            return null;
        return new(rd.GetGuid(0), rd.GetGuid(1), rd.GetString(2), rd.GetString(3), rd.IsDBNull(4) ? null : new DateTimeOffset(rd.GetDateTime(4), TimeSpan.Zero), rd.GetString(5), rd.IsDBNull(6) ? null : rd.GetGuid(6));
    }

    static async Task<IResult> OpenWindow(Guid id, WindowInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "OPERATOR")
            return Err(403, "FORBIDDEN", "Somente o operador inicia a janela.");
        var v = await Valid(c, tx, a, input.ClaimId, ct);
        if (v is null || v.Case.Id != id || v.OpinionId != input.OpinionId)
            return Err(409, "CONTEXT_INVALID", "Parecer não elegível ou desatualizado.");
        if (await Window(c, tx, a.Workspace, v, ct)is not null)
            return Err(409, "WINDOW_EXISTS", "Já existe uma janela vigente.");
        var now = await Now(c, tx, a.Workspace, ct);
        var closes = now.AddDays(v.Decision.ContestDays);
        var wid = Guid.NewGuid();
        await Exec(c, tx, "UPDATE contest_window SET invalidated_at=now() WHERE workspace_id=@w AND claim_id=@cl AND invalidated_at IS NULL", ct, ("w", a.Workspace), ("cl", input.ClaimId));
        await Exec(c, tx, "UPDATE approval SET revoked_at=now() WHERE workspace_id=@w AND claim_id=@cl AND revoked_at IS NULL", ct, ("w", a.Workspace), ("cl", input.ClaimId));
        await Exec(c, tx, "INSERT INTO contest_window(workspace_id,id,claim_id,opinion_id,context_digest,opened_at,closes_at) VALUES(@w,@id,@cl,@o,@d,@n,@close)", ct, ("w", a.Workspace), ("id", wid), ("cl", input.ClaimId), ("o", input.OpinionId), ("d", v.Digest), ("n", now), ("close", closes));
        await Audit(c, tx, a, "WINDOW_OPENED", wid, new { claimId = input.ClaimId, closesAt = closes, context = v.Digest }, ct);
        await tx.CommitAsync(ct);
        return Results.Json(new { id = wid, closesAt = closes }, statusCode: 201);
    }

    static async Task<IResult> Choose(Guid id, ChoiceInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role is not ("BENEFICIARY" or "REPRESENTATIVE"))
            return Err(403, "FORBIDDEN", "Somente o beneficiário escolhe a saída.");
        var v = await Valid(c, tx, a, id, ct);
        if (v is null || !CanConsent(a, v) || !v.Decision.AllowedActions.Contains(input.Action))
            return Err(409, "CONTEXT_INVALID", "Saída indisponível.");
        var win = await Window(c, tx, a.Workspace, v, ct);
        if (win is null)
            return Err(409, "WINDOW_REQUIRED", "Janela necessária.");
        var now = await Now(c, tx, a.Workspace, ct);
        var aid = Guid.NewGuid();
        await Exec(c, tx, "UPDATE approval SET revoked_at=now() WHERE workspace_id=@w AND claim_id=@cl AND revoked_at IS NULL", ct, ("w", a.Workspace), ("cl", id));
        await Exec(c, tx, "INSERT INTO approval(workspace_id,id,claim_id,window_id,action,destination,representation_id,context_digest,chosen_at) VALUES(@w,@a,@cl,@win,@act,@dest,@rep,@d,@n)", ct, ("w", a.Workspace), ("a", aid), ("cl", id), ("win", win.Id), ("act", input.Action), ("dest", v.Decision.RequiredDestination), ("rep", v.Representation is null ? DBNull.Value : (object)v.Representation.Id), ("d", v.Digest), ("n", now));
        await Audit(c, tx, a, "ACTION_CHOSEN", aid, new { claimId = id, action = input.Action, context = v.Digest }, ct);
        await tx.CommitAsync(ct);
        return Results.Json(new { id = aid, action = input.Action }, statusCode: 201);
    }

    static async Task<IResult> Approve(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "OPERATOR")
            return Err(403, "FORBIDDEN", "Somente o operador aprova.");
        var v = await Valid(c, tx, a, id, ct);
        if (v is null)
            return Err(409, "CONTEXT_INVALID", "Parecer não vigente.");
        var win = await Window(c, tx, a.Workspace, v, ct);
        if (win is null)
            return Err(409, "WINDOW_REQUIRED", "Janela necessária.");
        var now = await Now(c, tx, a.Workspace, ct);
        if (now < win.Closes)
            return Err(409, "WINDOW_OPEN", "Prazo de contestação ainda aberto.");
        var ap = await Approval(c, tx, a.Workspace, v, win, ct);
        if (ap is null)
            return Err(409, "CHOICE_REQUIRED", "Beneficiário precisa escolher.");
        if (ap.Expires is not null && ap.Expires > now)
            return Err(409, "ALREADY_APPROVED", "Aprovação já vigente.");
        await Exec(c, tx, "UPDATE approval SET approved_at=@n,approved_by=@a,expires_at=@e WHERE workspace_id=@w AND id=@id", ct, ("n", now), ("a", a.Actor), ("e", now.AddDays(7)), ("w", a.Workspace), ("id", ap.Id));
        await Audit(c, tx, a, "ACTION_APPROVED", ap.Id, new { claimId = id, action = ap.Action, context = v.Digest }, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { id = ap.Id, expiresAt = now.AddDays(7) });
    }

    static async Task<IResult> Quote(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role is not ("BENEFICIARY" or "REPRESENTATIVE"))
            return Err(403, "FORBIDDEN", "Somente o beneficiário solicita cotação.");
        var v = await Valid(c, tx, a, id, ct);
        if (v is null || !CanConsent(a, v))
            return Err(409, "CONTEXT_INVALID", "Contexto indisponível.");
        var win = await Window(c, tx, a.Workspace, v, ct);
        if (win is null)
            return Err(409, "WINDOW_REQUIRED", "Janela necessária.");
        var now = await Now(c, tx, a.Workspace, ct);
        var ap = await Approval(c, tx, a.Workspace, v, win, ct);
        if (now < win.Closes || ap?.Expires is null || ap.Expires <= now)
            return Err(409, "APPROVAL_REQUIRED", "Aprovação vigente necessária.");
        var financial = await FinancialStore.Read(c, tx, a.Workspace, a.Position, ct);
        var price = financial.Price;
        var money = financial.Terms.Calculate(ap.Action, v.Claim.Units, price, DateOnly.FromDateTime(now.UtcDateTime));
        var qid = Guid.NewGuid();
        var expiry = now.AddMinutes(5);
        await Exec(c, tx, "INSERT INTO quote(workspace_id,id,claim_id,approval_id,units,price_cents,gross_cents,fee_cents,net_cents,expires_at,created_at,position_id,price_version,terms_code,terms_version,ordinal) VALUES(@w,@id,@cl,@a,@u,@p,@g,@f,@net,@e,@n,@pos,@pv,@tc,@tv,(SELECT COALESCE(max(ordinal),0)+1 FROM quote WHERE workspace_id=@w AND claim_id=@cl))", ct, ("w", a.Workspace), ("id", qid), ("cl", id), ("a", ap.Id), ("u", v.Claim.Units), ("p", price), ("g", money.GrossCents), ("f", money.FeeCents), ("net", money.NetCents), ("e", expiry), ("n", now), ("pos", a.Position), ("pv", financial.PriceVersion), ("tc", financial.Terms.Code), ("tv", financial.Terms.Version));
        await Audit(c, tx, a, "QUOTE_CREATED", qid, new { claimId = id, action = ap.Action, units = v.Claim.Units, money, priceVersion = financial.PriceVersion, terms = financial.Terms, expiresAt = expiry }, ct);
        await tx.CommitAsync(ct);
        return Results.Json(new { id = qid, action = ap.Action, units = v.Claim.Units, grossCents = money.GrossCents, feeCents = money.FeeCents, netCents = money.NetCents, expiresAt = expiry, destinationKind = v.Decision.RequiredDestination, destinationId = v.Representation?.Id }, statusCode: 201);
    }

    static async Task<IResult> Execute(Guid id, ExecuteInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role is not ("BENEFICIARY" or "REPRESENTATIVE"))
            return Err(403, "FORBIDDEN", "Somente o beneficiário confirma sua saída.");
        if (input.IdempotencyKey == Guid.Empty || input.QuoteId == Guid.Empty)
            return Err(422, "INVALID_KEY", "Identificador obrigatório.");
        var owner = await Scalar(c, tx, "SELECT beneficiary_id FROM claim WHERE workspace_id=@w AND id=@cl", ct, ("w", a.Workspace), ("cl", id));
        if (owner is not Guid beneficiary || !(a.Role == "BENEFICIARY" && beneficiary == a.Actor) && !(a.Role == "REPRESENTATIVE" && await ActiveRepresentativeClaim(c, tx, a, ct) == id))
            return Err(404, "NOT_FOUND", "Reivindicação não encontrada.");
        await using (var cmd = Cmd(c, tx, "SELECT id,claim_id,quote_id,action FROM settlement_order WHERE workspace_id=@w AND actor_id=@a AND idempotency_key=@key", ("w", a.Workspace), ("a", a.Actor), ("key", input.IdempotencyKey)))
        await using (var rd = await cmd.ExecuteReaderAsync(ct))
        {
            if (await rd.ReadAsync(ct))
            {
                if (rd.GetGuid(1) != id || rd.GetGuid(2) != input.QuoteId)
                    return Err(409, "IDEMPOTENCY_CONFLICT", "Chave utilizada para outra solicitação.");
                return Results.Ok(new { id = rd.GetGuid(0), action = rd.GetString(3), replayed = true });
            }
        }

        if (await Scalar(c, tx, "SELECT id FROM settlement_order WHERE workspace_id=@w AND claim_id=@cl", ct, ("w", a.Workspace), ("cl", id))is not null)
            return Err(409, "ALREADY_SETTLED", "Reivindicação já liquidada.");
        var v = await Valid(c, tx, a, id, ct);
        if (v is null || !CanConsent(a, v))
            return Err(409, "CONTEXT_INVALID", "Parecer não vigente.");
        var win = await Window(c, tx, a.Workspace, v, ct);
        if (win is null)
            return Err(409, "WINDOW_REQUIRED", "Janela necessária.");
        var now = await Now(c, tx, a.Workspace, ct);
        var ap = await Approval(c, tx, a.Workspace, v, win, ct);
        if (now < win.Closes || ap?.Expires is null || ap.Expires <= now || !v.Decision.AllowedActions.Contains(ap.Action))
            return Err(409, "APPROVAL_REQUIRED", "Aprovação vigente necessária.");
        var quote = await QuoteStore.Read(c, tx, a.Workspace, id, input.QuoteId, ct);
        if (quote is null)
            return Err(404, "QUOTE_NOT_FOUND", "Cotação não encontrada.");
        if (!await QuoteMatches(c, tx, a, v, ap, input.QuoteId, quote, now, ct))
            return Err(409, "QUOTE_STALE", "Cotação expirada ou alterada. Solicite outra.");
        if (await Scalar(c, tx, "SELECT actor_id FROM quote_authorization WHERE workspace_id=@w AND quote_id=@q AND authorized_at<=@n", ct, ("w", a.Workspace), ("q", input.QuoteId), ("n", now))is not Guid)
            return Err(409, "FINANCIAL_AUTHORIZATION_REQUIRED", "A cotação precisa da autorização financeira independente.");
        var command = new SettlementCommand(a.Workspace, a.Actor, v.Case.Id, id, input.QuoteId, input.IdempotencyKey, ap.Action, quote.Units, new Redemption(quote.Gross, quote.Fee, quote.Net), v.Digest, now, v.Representation?.Id);
        var order = await SettlementExecution.Run(command, new SettlementWriter(c, tx), ct);
        if (order is null)
            return Err(409, "INSUFFICIENT_BALANCE", "Reserva insuficiente.");
        await tx.CommitAsync(ct);
        return Results.Json(new { id = order, action = ap.Action, replayed = false }, statusCode: 201);
    }

    static async Task<IResult> SettlementView(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var a = await Session(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        if (a.Role == "GUARDIAN" && !await IsGuardian(c, tx, a, k, ct))
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        var representativeClaim = await ActiveRepresentativeClaim(c, tx, a, ct);
        if (a.Role == "REPRESENTATIVE" && representativeClaim is null)
            return Err(404, "NOT_FOUND", "Vínculo indisponível.");
        var staff = ClaimVisibility.IsCaseStaff(a.Role);
        var financialStaff = ClaimVisibility.IsFinancialStaff(a.Role);
        var now = await Now(c, tx, a.Workspace, ct);
        var revoked = await IsRevoked(c, tx, a.Workspace, id, ct);
        var votes = await Votes(c, tx, a.Workspace, k, ct);
        var pd = await CurrentPolicyDigest(c, tx, a.Workspace, id, ct);
        var rows = new List<object>();
        await using (var cmd = Cmd(c, tx, "SELECT cl.id,cl.beneficiary_id,cl.state,w.closes_at,ap.action,ap.expires_at,so.id,so.action,q.units,q.gross_cents,q.fee_cents,q.net_cents,(SELECT destination FROM approval WHERE workspace_id=q.workspace_id AND id=q.approval_id) FROM claim cl LEFT JOIN LATERAL (SELECT input_digest,policy_digest,shared_revision,identity_revision,outcome FROM opinion WHERE workspace_id=cl.workspace_id AND claim_id=cl.id ORDER BY created_at DESC,id DESC LIMIT 1) o ON true LEFT JOIN contest_window w ON w.workspace_id=cl.workspace_id AND w.claim_id=cl.id AND w.invalidated_at IS NULL AND w.context_digest=o.input_digest AND o.policy_digest=@pd AND o.shared_revision=@sr AND o.identity_revision=cl.identity_revision AND o.outcome='ELIGIBLE' AND @unblocked LEFT JOIN approval ap ON ap.workspace_id=cl.workspace_id AND ap.claim_id=cl.id AND ap.window_id=w.id AND ap.context_digest=w.context_digest AND ap.revoked_at IS NULL LEFT JOIN settlement_order so ON so.workspace_id=cl.workspace_id AND so.claim_id=cl.id LEFT JOIN quote q ON q.workspace_id=so.workspace_id AND q.id=so.quote_id WHERE cl.workspace_id=@w AND cl.case_id=@k AND (@staff OR ((cl.beneficiary_id=@a OR cl.id=@rep) AND cl.state<>'INVITED')) ORDER BY cl.id", ("w", a.Workspace), ("k", id), ("staff", staff || financialStaff), ("a", a.Actor), ("rep", representativeClaim is Guid rc ? (object)rc : DBNull.Value), ("pd", pd), ("sr", k.Revision), ("unblocked", !revoked && votes.No == 0)))
        await using (var rd = await cmd.ExecuteReaderAsync(ct))
        {
            while (await rd.ReadAsync(ct))
            {
                if (!ClaimVisibility.CanReadOpinion(a.Role, a.Actor, rd.GetGuid(1), rd.GetGuid(0), representativeClaim, rd.GetString(2))) continue;
                rows.Add(new { claimId = rd.GetGuid(0), beneficiaryId = rd.GetGuid(1), state = rd.GetString(2), closesAt = rd.IsDBNull(3) ? (DateTime? )null : rd.GetDateTime(3), choice = rd.IsDBNull(4) ? null : rd.GetString(4), approvalExpires = rd.IsDBNull(5) ? (DateTime? )null : rd.GetDateTime(5), receipt = rd.IsDBNull(6) ? null : new { id = rd.GetGuid(6), action = rd.GetString(7), units = rd.GetInt64(8), grossCents = rd.GetInt64(9), feeCents = rd.GetInt64(10), netCents = rd.GetInt64(11), destinationKind = rd.IsDBNull(12) ? "DIRECT" : rd.GetString(12) } });
            }
        }

        var balances = new List<object>();
        await using (var cmd = Cmd(c, tx, "SELECT code,asset,balance FROM account WHERE workspace_id=@w AND (@staff OR code=@dest OR code IN (SELECT 'SUPERVISED:' || r.id::text FROM representation r JOIN claim cl ON cl.workspace_id=r.workspace_id AND cl.id=r.claim_id WHERE r.workspace_id=@w AND cl.case_id=@k AND ((@role='BENEFICIARY' AND cl.beneficiary_id=@actor) OR (@role='REPRESENTATIVE' AND r.representative_id=@actor)) AND r.version=(SELECT max(version) FROM representation WHERE workspace_id=r.workspace_id AND claim_id=r.claim_id))) ORDER BY code,asset", ("w", a.Workspace), ("k", id), ("staff", staff), ("dest", "BENEFICIARY:" + a.Actor.ToString("D")), ("role", a.Role), ("actor", a.Actor)))
        await using (var rd = await cmd.ExecuteReaderAsync(ct))
        {
            while (await rd.ReadAsync(ct))
                balances.Add(new { account = rd.GetString(0), asset = rd.GetString(1), balance = rd.GetInt64(2) });
        }

        await tx.CommitAsync(ct);
        return Results.Ok(new { now, revoked, contests = votes.No, claims = rows, balances, simulation = true });
    }

    static async Task<IResult> Reset(HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a))
            return Err(403, "CSRF_DENIED", "Recarregue a sessão.");
        await Audit(c, tx, a, "DEMO_RESET", a.Workspace, new { simulation = true }, ct);
        await Exec(c, tx, "DELETE FROM demo_session WHERE workspace_id=@w", ct, ("w", a.Workspace));
        await Exec(c, tx, "UPDATE workspace SET expires_at=clock_timestamp() WHERE id=@w", ct, ("w", a.Workspace));
        await tx.CommitAsync(ct);
        ctx.Response.Cookies.Delete("perene_demo", new CookieOptions { Path = "/", HttpOnly = true, SameSite = SameSiteMode.Strict, Secure = ctx.Request.IsHttps });
        return Results.Ok(new { reset = true });
    }
}
