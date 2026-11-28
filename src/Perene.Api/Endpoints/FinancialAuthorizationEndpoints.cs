using Npgsql;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;

internal static partial class SuccessionEndpoints
{
    static async Task<QuoteRow?> ReadQuote(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid claim, Guid quote, CancellationToken ct)
    {
        await using var cmd = Cmd(c, tx, "SELECT approval_id,units,price_cents,gross_cents,fee_cents,net_cents,expires_at,price_version,terms_code,terms_version FROM quote WHERE workspace_id=@w AND id=@q AND claim_id=@cl AND authorization_protocol=1 AND ordinal IS NOT NULL", ("w", w), ("q", quote), ("cl", claim));
        await using var rd = await cmd.ExecuteReaderAsync(ct);
        return !await rd.ReadAsync(ct) ? null : new(rd.GetGuid(0), rd.GetInt64(1), rd.GetInt64(2), rd.GetInt64(3), rd.GetInt64(4), rd.GetInt64(5), new(rd.GetDateTime(6), TimeSpan.Zero), rd.IsDBNull(7) ? null : rd.GetInt64(7), rd.IsDBNull(8) ? null : rd.GetString(8), rd.IsDBNull(9) ? null : rd.GetInt32(9));
    }

    static async Task<Guid?> LatestQuote(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid claim, CancellationToken ct) => (Guid? )await Scalar(c, tx, "SELECT id FROM quote WHERE workspace_id=@w AND claim_id=@cl AND authorization_protocol=1 AND ordinal IS NOT NULL ORDER BY ordinal DESC LIMIT 1", ct, ("w", w), ("cl", claim));
    static async Task<bool> QuoteMatches(NpgsqlConnection c, NpgsqlTransaction tx, ActorSession a, ValidContext v, ApprovalRow ap, Guid id, QuoteRow q, DateTimeOffset now, CancellationToken ct, bool lockPosition = true)
    {
        if (await LatestQuote(c, tx, a.Workspace, v.Claim.Id, ct) != id)
            return false;
        var financial = await FinancialStore.Read(c, tx, a.Workspace, a.Position, ct, lockPosition);
        var money = financial.Terms.Calculate(ap.Action, v.Claim.Units, financial.Price, DateOnly.FromDateTime(now.UtcDateTime));
        return q.PriceVersion == financial.PriceVersion && q.TermsCode == financial.Terms.Code && q.TermsVersion == financial.Terms.Version && q.Approval == ap.Id && q.Expiry > now && q.Units == v.Claim.Units && q.Price == financial.Price && q.Gross == money.GrossCents && q.Fee == money.FeeCents && q.Net == money.NetCents;
    }

    static async Task<IResult> AuthorizeQuote(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "FINANCIAL_AUTHORIZER")
            return Err(403, "FORBIDDEN", "Somente o autorizador financeiro independente pode aprovar a cotação.");
        var claim = await Scalar(c, tx, "SELECT claim_id FROM quote WHERE workspace_id=@w AND id=@q AND authorization_protocol=1 AND ordinal IS NOT NULL", ct, ("w", a.Workspace), ("q", id));
        if (claim is not Guid cl)
            return Err(404, "QUOTE_NOT_FOUND", "Cotação não encontrada.");
        var v = await Valid(c, tx, a, cl, ct);
        if (v is null)
            return Err(409, "CONTEXT_INVALID", "Contexto indisponível.");
        var win = await Window(c, tx, a.Workspace, v, ct);
        if (win is null)
            return Err(409, "WINDOW_REQUIRED", "Janela necessária.");
        var now = await Now(c, tx, a.Workspace, ct);
        var ap = await Approval(c, tx, a.Workspace, v, win, ct);
        if (now < win.Closes || ap?.Expires is null || ap.Expires <= now || !v.Decision.AllowedActions.Contains(ap.Action))
            return Err(409, "APPROVAL_REQUIRED", "Revisão institucional vigente necessária.");
        var quote = await ReadQuote(c, tx, a.Workspace, cl, id, ct);
        if (quote is null || !await QuoteMatches(c, tx, a, v, ap, id, quote, now, ct))
            return Err(409, "QUOTE_STALE", "Cotação expirada ou alterada. Solicite outra.");
        var conflicts = (bool)(await Scalar(c, tx, "SELECT EXISTS(SELECT 1 FROM opinion WHERE workspace_id=@w AND id=@o AND created_by=@a) OR EXISTS(SELECT 1 FROM approval WHERE workspace_id=@w AND id=@ap AND approved_by=@a) OR EXISTS(SELECT 1 FROM evidence WHERE workspace_id=@w AND case_id=@k AND (claim_id IS NULL OR claim_id=@cl) AND reviewed_by=@a)", ct, ("w", a.Workspace), ("o", v.OpinionId), ("ap", ap.Id), ("k", v.Case.Id), ("cl", cl), ("a", a.Actor)))!;
        if (conflicts || v.Claim.Beneficiary == a.Actor)
            return Err(403, "SEPARATION_REQUIRED", "A revisão financeira exige uma identidade independente.");
        if (await Scalar(c, tx, "SELECT actor_id FROM quote_authorization WHERE workspace_id=@w AND quote_id=@q", ct, ("w", a.Workspace), ("q", id))is not null)
            return Results.Ok(new { id, authorized = true, replayed = true });
        await Exec(c, tx, "INSERT INTO quote_authorization(workspace_id,quote_id,actor_id,authorized_at) VALUES(@w,@q,@a,@n)", ct, ("w", a.Workspace), ("q", id), ("a", a.Actor), ("n", now));
        await Audit(c, tx, a, "QUOTE_AUTHORIZED", id, new { claimId = cl, approvalId = ap.Id, action = ap.Action, destinationActorId = v.Claim.Beneficiary, destinationKind = v.Decision.RequiredDestination, destinationId = v.Representation?.Id, representativeId = v.Representation?.Representative, context = v.Digest, units = quote.Units, priceCents = quote.Price, grossCents = quote.Gross, feeCents = quote.Fee, netCents = quote.Net, priceVersion = quote.PriceVersion, termsCode = quote.TermsCode, termsVersion = quote.TermsVersion, expiresAt = quote.Expiry }, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { id, authorized = true, replayed = false });
    }

    static async Task<IResult> CurrentQuote(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var a = await Session(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (a.Role is not ("BENEFICIARY" or "FINANCIAL_AUTHORIZER" or "REPRESENTATIVE"))
            return Err(403, "FORBIDDEN", "Cotação reservada às partes autorizadas.");
        var owner = await Scalar(c, tx, "SELECT beneficiary_id FROM claim WHERE workspace_id=@w AND id=@cl AND state='VERIFIED'", ct, ("w", a.Workspace), ("cl", id));
        if (owner is not Guid beneficiary || a.Role == "BENEFICIARY" && a.Actor != beneficiary || a.Role == "REPRESENTATIVE" && await ActiveRepresentativeClaim(c, tx, a, ct) != id)
            return Err(404, "NOT_FOUND", "Solicitação não encontrada.");
        var v = await Valid(c, tx, a, id, ct);
        if (v is null || a.Role != "FINANCIAL_AUTHORIZER" && !CanConsent(a, v))
            return Results.Ok(new { quote = (object? )null });
        var win = await Window(c, tx, a.Workspace, v, ct);
        if (win is null)
            return Results.Ok(new { quote = (object? )null });
        var now = await Now(c, tx, a.Workspace, ct);
        var ap = await Approval(c, tx, a.Workspace, v, win, ct);
        if (now < win.Closes || ap?.Expires is null || ap.Expires <= now)
            return Results.Ok(new { quote = (object? )null });
        var qid = await LatestQuote(c, tx, a.Workspace, id, ct);
        if (qid is not Guid quoteId)
            return Results.Ok(new { quote = (object? )null });
        var quote = await ReadQuote(c, tx, a.Workspace, id, quoteId, ct);
        if (quote is null || !await QuoteMatches(c, tx, a, v, ap, quoteId, quote, now, ct, false))
            return Results.Ok(new { quote = (object? )null });
        var authorized = await Scalar(c, tx, "SELECT actor_id FROM quote_authorization WHERE workspace_id=@w AND quote_id=@q", ct, ("w", a.Workspace), ("q", quoteId)) is Guid;
        await tx.CommitAsync(ct);
        return Results.Ok(new { quote = new { id = quoteId, action = ap.Action, units = quote.Units, grossCents = quote.Gross, feeCents = quote.Fee, netCents = quote.Net, expiresAt = quote.Expiry, authorized, destinationActorId = beneficiary, destinationKind = v.Decision.RequiredDestination, destinationId = v.Representation?.Id, representativeId = v.Representation?.Representative, priceVersion = quote.PriceVersion, termsCode = quote.TermsCode, termsVersion = quote.TermsVersion } });
    }
}
