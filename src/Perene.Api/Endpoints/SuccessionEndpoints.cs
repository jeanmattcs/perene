using Perene.Application;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Npgsql;
using Perene.Domain;

internal static partial class SuccessionEndpoints
{
    record RoleInput(Guid ActorId);
    record CaseInput(Guid PositionId, long ExpectedVersion, string EventFixture);
    record InviteInput(Guid ClaimId, string Channel = "DEMO_INBOX");
    record ClaimInput(Guid InvitationId);
    record EvidenceInput(Guid? ClaimId, string Kind, string FixtureId);
    record ReviewInput(string Decision, string? Reason = null);
    record AttestInput(long ExpectedSharedRevision, string Decision);
    record CaseRow(Guid Id, Guid Instruction, long Revision, long Version);
    record ClaimRow(Guid Id, Guid Beneficiary, string State, long Units);
    public static void Map(RouteGroupBuilder api, bool development)
    {
        api.MapGet("/demo/context", async Task<IResult> (HttpContext ctx, NpgsqlDataSource db, CancellationToken ct) =>
        {
            await using var c = await db.OpenConnectionAsync(ct);
            await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
            var a = await Session(c, tx, ctx, ct);
            if (a is null)
                return Err(401, "SESSION_REQUIRED", "Inicie uma demonstração.");
            var actors = new List<object>();
            await using (var cmd = Cmd(c, tx, "SELECT id,role,display_name FROM actor WHERE workspace_id=@w ORDER BY role,display_name", ("w", a.Workspace)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                while (await r.ReadAsync(ct))
                    actors.Add(new { id = r.GetGuid(0), role = r.GetString(1), name = r.GetString(2) });
            }

            await tx.CommitAsync(ct);
            return Results.Ok(new { actorId = a.Actor, role = a.Role, scenario = a.Scenario, positionId = a.Role is "HOLDER" or "OPERATOR" or "ADVISOR" ? a.Position : (Guid? )null, csrfToken = a.Csrf, actors, simulation = true });
        });
        api.MapPost("/demo/role", async Task<IResult> (RoleInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct) =>
        {
            await using var c = await db.OpenConnectionAsync(ct);
            await using var tx = await c.BeginTransactionAsync(ct);
            var a = await Locked(c, tx, ctx, ct);
            if (a is null)
                return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
            if (!Csrf(ctx, a))
                return Err(403, "CSRF_DENIED", "Recarregue a sessão.");
            var role = await Scalar(c, tx, "SELECT role FROM actor WHERE workspace_id=@w AND id=@a", ct, ("w", a.Workspace), ("a", input.ActorId));
            if (role is null)
                return Err(404, "NOT_FOUND", "Perfil não encontrado.");
            var token = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
            var csrf = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
            var old = ctx.Request.Cookies["perene_demo"]!;
            await Exec(c, tx, "DELETE FROM demo_session WHERE token_hash=@h", ct, ("h", AuditHash.Digest(old)));
            await Exec(c, tx, "INSERT INTO demo_session(token_hash,workspace_id,actor_id,csrf_token,expires_at) VALUES(@h,@w,@a,@c,@e)", ct, ("h", AuditHash.Digest(token)), ("w", a.Workspace), ("a", input.ActorId), ("c", csrf), ("e", a.Expires));
            await tx.CommitAsync(ct);
            ctx.Response.Cookies.Append("perene_demo", token, new CookieOptions { HttpOnly = true, Secure = !development || ctx.Request.IsHttps, SameSite = SameSiteMode.Strict, Path = "/", Expires = new DateTimeOffset(a.Expires, TimeSpan.Zero), IsEssential = true });
            return Results.Ok(new { actorId = input.ActorId, role, csrfToken = csrf });
        });
        api.MapPost("/cases", async Task<IResult> (CaseInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct) =>
        {
            await using var c = await db.OpenConnectionAsync(ct);
            await using var tx = await c.BeginTransactionAsync(ct);
            var a = await Locked(c, tx, ctx, ct);
            if (a is null)
                return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
            if (!Csrf(ctx, a) || a.Role is not ("OPERATOR" or "ADVISOR"))
                return Err(403, "FORBIDDEN", "Somente assessor ou operador comunica o evento.");
            if (input.PositionId != a.Position)
                return Err(404, "NOT_FOUND", "Posição não encontrada.");
            if (input.EventFixture != "DEATH_REPORTED")
                return Err(422, "EVENT_INVALID", "Use o evento fictício disponível.");
            if (await ReadCase(c, tx, a.Workspace, ct)is not null)
                return Err(409, "CASE_EXISTS", "Já existe um caso para esta posição.");
            Guid instruction;
            long units, version;
            await using (var cmd = Cmd(c, tx, "SELECT i.id,p.units,p.version FROM position p JOIN instruction i ON i.workspace_id=p.workspace_id AND i.position_id=p.id AND i.active WHERE p.workspace_id=@w AND p.id=@p FOR UPDATE OF p", ("w", a.Workspace), ("p", a.Position)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                if (!await r.ReadAsync(ct))
                    return Err(422, "INSTRUCTION_REQUIRED", "Publique uma instrução antes de comunicar o evento.");
                instruction = r.GetGuid(0);
                units = r.GetInt64(1);
                version = r.GetInt64(2);
            }

            if (version != input.ExpectedVersion)
                return Err(409, "VERSION_CONFLICT", "A instrução mudou.");
            var allocations = new List<Allocation>();
            await using (var cmd = Cmd(c, tx, "SELECT beneficiary_id,basis_points FROM allocation WHERE workspace_id=@w AND instruction_id=@i", ("w", a.Workspace), ("i", instruction)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                while (await r.ReadAsync(ct))
                    allocations.Add(new(r.GetGuid(0), r.GetInt32(1)));
            }

            var reserved = InstructionDraft.Distribute(units, allocations);
            var id = Guid.NewGuid();
            await Exec(c, tx, "INSERT INTO succession_case(workspace_id,id,position_id,instruction_id,reported_by,reported_at) VALUES(@w,@id,@p,@i,@a,now())", ct, ("w", a.Workspace), ("id", id), ("p", a.Position), ("i", instruction), ("a", a.Actor));
            await Exec(c, tx, "INSERT INTO case_guardian_set(workspace_id,case_id,version,created_by,reason) VALUES(@w,@k,1,@a,'ORIGINAL_INSTRUCTION')", ct, ("w", a.Workspace), ("k", id), ("a", a.Actor));
            await Exec(c, tx, "INSERT INTO case_guardian_member(workspace_id,case_id,set_version,actor_id) SELECT workspace_id,@k,1,actor_id FROM guardian_member WHERE workspace_id=@w AND instruction_id=@i", ct, ("w", a.Workspace), ("k", id), ("i", instruction));
            foreach (var claim in reserved)
                await Exec(c, tx, "INSERT INTO claim(workspace_id,id,case_id,instruction_id,beneficiary_id,reserved_units) VALUES(@w,@id,@case,@i,@b,@u)", ct, ("w", a.Workspace), ("id", Guid.NewGuid()), ("case", id), ("i", instruction), ("b", claim.BeneficiaryId), ("u", claim.Units));
            await DocumentActStore.Record(c, tx, a.Workspace, a.Actor, "EVENT_REPORTED", id, null, new { positionId = a.Position, instructionId = instruction, fixture = input.EventFixture }, ct);
            await tx.CommitAsync(ct);
            return Results.Json(new { id, state = "REPORTED" }, statusCode: 201);
        });
        api.MapGet("/succession", async Task<IResult> (HttpContext ctx, NpgsqlDataSource db, CancellationToken ct) =>
        {
            await using var c = await db.OpenConnectionAsync(ct);
            await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
            var a = await Session(c, tx, ctx, ct);
            if (a is null)
                return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
            var k = await ReadCase(c, tx, a.Workspace, ct);
            var version = await Scalar(c, tx, "SELECT version FROM position WHERE workspace_id=@w AND id=@p", ct, ("w", a.Workspace), ("p", a.Position));
            if (k is null)
                return Results.Ok(new { positionVersion = version, caseId = (Guid? )null, role = a.Role, state = "NOT_REPORTED" });
            if (a.Role == "GUARDIAN" && !await IsGuardian(c, tx, a, k, ct))
                return Err(404, "NOT_FOUND", "Caso não encontrado.");
            var claims = await Claims(c, tx, a.Workspace, k.Id, ct);
            var death = await Latest(c, tx, a.Workspace, k.Id, null, "DEATH", ct);
            var(yes, no) = await Votes(c, tx, a.Workspace, k, ct);
            // Only the active guardian may read their own decision for the current revision.
            var ownAttestation = a.Role == "GUARDIAN" ? (string?)await Scalar(c, tx, "SELECT decision FROM attestation WHERE workspace_id=@w AND case_id=@k AND guardian_id=@a AND shared_revision=@r AND guardian_set_version=(SELECT max(version) FROM case_guardian_set WHERE workspace_id=@w AND case_id=@k)", ct, ("w", a.Workspace), ("k", k.Id), ("a", a.Actor), ("r", k.Revision)) : null;
            var progress = await FinancialProgress(c, tx, a.Workspace, k, ct);
            var state = CaseProgress.Project(await IsRevoked(c, tx, a.Workspace, k.Id, ct), claims.Count, claims.Count(x => x.State == "SETTLED"), death, yes, no, claims.Any(x => x.State == "VERIFIED"), progress.Window, progress.Ready);
            var staff = ClaimVisibility.IsCaseStaff(a.Role);
            var representativeClaim = await ActiveRepresentativeClaim(c, tx, a, ct);
            if (a.Role == "REPRESENTATIVE" && representativeClaim is null)
                return Err(404, "NOT_FOUND", "Vínculo indisponível.");
            var visible = claims.Where(x => ClaimVisibility.CanReadClaim(a.Role, a.Actor, x.Beneficiary, x.Id, representativeClaim, x.State)).ToArray();
            var representationView = new Dictionary<Guid, object>();
            if (a.Role is "HOLDER" or "OPERATOR" or "ADVISOR" or "BENEFICIARY" or "REPRESENTATIVE")
            {
                var ids = visible.Where(x => x.State is not ("INVITED" or "SETTLED")).Select(x => x.Id).ToArray();
                if (ids.Length > 0)
                {
                    await using var cmd = Cmd(c, tx, "SELECT cl.id,(b.birth_date<=k.event_date AND b.birth_date+interval '18 years'>k.event_date),COALESCE(r.version,0),r.representative_id,r.id FROM claim cl JOIN succession_case k ON k.workspace_id=cl.workspace_id AND k.id=cl.case_id JOIN actor b ON b.workspace_id=cl.workspace_id AND b.id=cl.beneficiary_id LEFT JOIN LATERAL (SELECT id,version,representative_id FROM representation WHERE workspace_id=cl.workspace_id AND claim_id=cl.id ORDER BY version DESC LIMIT 1) r ON true WHERE cl.workspace_id=@w AND cl.id=ANY(@ids)", ("w", a.Workspace), ("ids", ids));
                    await using var r = await cmd.ExecuteReaderAsync(ct);
                    while (await r.ReadAsync(ct))
                    {
                        representationView.Add(r.GetGuid(0), new { minor = r.GetBoolean(1), version = r.GetInt64(2), representativeId = r.IsDBNull(3) ? (Guid? )null : r.GetGuid(3), destinationId = r.IsDBNull(3) ? (Guid? )null : r.GetGuid(4) });
                    }
                }
            }

            var invitations = new List<object>();
            if (a.Role == "BENEFICIARY" && !await IsRevoked(c, tx, a.Workspace, k.Id, ct))
            {
                await using var cmd = Cmd(c, tx, "SELECT i.id,i.claim_id,i.expires_at FROM invitation i JOIN claim cl ON cl.workspace_id=i.workspace_id AND cl.id=i.claim_id WHERE i.workspace_id=@w AND cl.beneficiary_id=@a AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now()", ("w", a.Workspace), ("a", a.Actor));
                await using var rr = await cmd.ExecuteReaderAsync(ct);
                while (await rr.ReadAsync(ct))
                    invitations.Add(new { id = rr.GetGuid(0), claimId = rr.GetGuid(1), expiresAt = rr.GetDateTime(2) });
            }

            var evidence = new List<object>(); var evidenceStatus = new List<EvidenceStatus>();
            await using (var cmd = Cmd(c, tx, "SELECT e.id,e.claim_id,e.kind,e.status,e.fixture_ref,e.submitted_at,e.validation_codes,e.issuer_public_key IS NOT NULL,e.review_reason,NOT EXISTS(SELECT 1 FROM evidence n WHERE n.workspace_id=e.workspace_id AND n.case_id=e.case_id AND n.claim_id IS NOT DISTINCT FROM e.claim_id AND n.kind=e.kind AND (n.submitted_at,n.id)>(e.submitted_at,e.id)),e.submitted_by,cl.state FROM evidence e LEFT JOIN claim cl ON cl.workspace_id=e.workspace_id AND cl.id=e.claim_id WHERE e.workspace_id=@w AND e.case_id=@k AND (@staff OR e.claim_id IS NULL OR cl.beneficiary_id=@a OR cl.id=@rep) ORDER BY e.submitted_at DESC,e.id DESC", ("w", a.Workspace), ("k", k.Id), ("staff", staff), ("a", a.Actor), ("rep", representativeClaim is Guid rc ? (object)rc : DBNull.Value)))
            await using (var rr = await cmd.ExecuteReaderAsync(ct))
            {
                while (await rr.ReadAsync(ct))
                {
                    var claimId = rr.IsDBNull(1) ? (Guid?)null : rr.GetGuid(1);
                    var kind = rr.GetString(2); var status = rr.GetString(3); var current = rr.GetBoolean(9);
                    var canReadDocument = a.Role == "OPERATOR" || (a.Role == "ADVISOR" && kind == "DEATH")
                        || (a.Role == "BENEFICIARY" && claimId is not null && rr.GetString(11) != "INVITED")
                        || (a.Role == "REPRESENTATIVE" && claimId is not null && representativeClaim == claimId && rr.GetGuid(10) == a.Actor && rr.GetString(11) != "INVITED");
                    evidenceStatus.Add(new(kind,status,current));
                    evidence.Add(new { id = rr.GetGuid(0), claimId, kind, status, fixture = rr.GetString(4),
                        submittedAt = rr.GetDateTime(5), validationCodes = canReadDocument && !rr.IsDBNull(6) ? rr.GetFieldValue<string[]>(6) : null,
                        hasDocument = rr.GetBoolean(7), reviewReason = canReadDocument && !rr.IsDBNull(8) ? rr.GetString(8) : null, current, canReadDocument });
                }
            }

            var acts = await CartorioReadStore.Acts(c, tx, a, ct);
            var contacts = await CartorioReadStore.Contacts(c, tx, a, ct);
            var dossier = new { instructionId = staff ? (Guid?)k.Instruction : null, acts, contacts, pending = DossierProjection.Pending(a.Role,state,death=="APPROVED",yes,visible.Select(x=>x.State).ToArray(),evidenceStatus,invitations.Count>0) };
            await tx.CommitAsync(ct);
            return Results.Ok(new { caseId = k.Id, positionVersion = version, version = k.Version, sharedRevision = k.Revision, state, role = a.Role, confirmations = yes, contests = no, ownAttestation, deathApproved = death == "APPROVED", claims = visible.Select(x => new { id = x.Id, beneficiaryId = x.Beneficiary, state = x.State, representation = representationView.GetValueOrDefault(x.Id), reservedUnits = ClaimVisibility.CanReadReservedUnits(a.Role, x.State) ? (long?)x.Units : null }), invitations, evidence, dossier, simulation = true });
        });
        api.MapPost("/cases/{id:guid}/invitations", Invite);
        api.MapPost("/invitations/claim", Claim);
        api.MapPost("/cases/{id:guid}/evidence", Submit);
        api.MapPost("/evidence/{id:guid}/review", Review);
        api.MapPost("/cases/{id:guid}/attestations", Attest);
        api.MapPost("/cases/{id:guid}/opinions", IssueOpinions);
        api.MapGet("/cases/{id:guid}/opinions", ReadOpinions);
        api.MapGet("/cases/{id:guid}/guardians", ReadGuardians);
        api.MapPost("/cases/{id:guid}/guardians/replace", ReplaceGuardian);
        api.MapGet("/claims/{id:guid}/representation", ReadRepresentation);
        api.MapPost("/claims/{id:guid}/representation", ChangeRepresentation);
        MapSettlement(api);
        api.MapPost("/demo/reset", Reset);
    }

    static async Task<IResult> Attest(Guid id, AttestInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "GUARDIAN")
            return Err(403, "FORBIDDEN", "Somente guardiões podem confirmar.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id || !await IsGuardian(c, tx, a, k, ct))
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        if (await IsFullySettled(c, tx, a.Workspace, id, ct))
            return Err(409, "CASE_CLOSED", "Caso encerrado.");
        if (await IsRevoked(c, tx, a.Workspace, id, ct))
            return Err(409, "CASE_REVOKED", "Caso revogado.");
        if (input.ExpectedSharedRevision != k.Revision)
            return Err(409, "REVISION_CONFLICT", "A evidência do evento mudou.");
        if (input.Decision is not ("CONFIRM" or "CONTEST"))
            return Err(422, "INVALID_DECISION", "Escolha confirmar ou contestar.");
        if (await Latest(c, tx, a.Workspace, id, null, "DEATH", ct) != "APPROVED")
            return Err(422, "DEATH_EVIDENCE_REQUIRED", "A prova do evento ainda não foi aprovada.");
        if ((bool)(await Scalar(c, tx, "SELECT EXISTS(SELECT 1 FROM attestation WHERE workspace_id=@w AND case_id=@k AND shared_revision=@v AND guardian_id=@a)", ct, ("w", a.Workspace), ("k", id), ("v", k.Revision), ("a", a.Actor)))!)
            return Err(409, "ALREADY_ATTESTED", "Sua confirmação já foi registrada.");
        await Exec(c, tx, "INSERT INTO attestation(workspace_id,case_id,instruction_id,shared_revision,guardian_id,decision,created_at,guardian_set_version) VALUES(@w,@k,@i,@v,@a,@d,now(),(SELECT max(version) FROM case_guardian_set WHERE workspace_id=@w AND case_id=@k))", ct, ("w", a.Workspace), ("k", id), ("i", k.Instruction), ("v", k.Revision), ("a", a.Actor), ("d", input.Decision));
        await Exec(c, tx, "UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=@k", ct, ("w", a.Workspace), ("k", id));
        await Audit(c, tx, a, "GUARDIAN_ATTESTED", id, new { revision = k.Revision, decision = input.Decision }, ct);
        var(yes, no) = await Votes(c, tx, a.Workspace, k, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { confirmations = yes, contests = no, quorum = yes >= 2 && no == 0 });
    }

    static async Task Invalidate(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid k, Guid? cl, CancellationToken ct)
    {
        if (cl is null)
        {
            await Exec(c, tx, "UPDATE succession_case SET shared_revision=shared_revision+1,version=version+1 WHERE workspace_id=@w AND id=@k", ct, ("w", w), ("k", k));
            return;
        }

        var identity = await Latest(c, tx, w, k, cl, "IDENTITY", ct);
        var doc = await Latest(c, tx, w, k, cl, "DOCUMENT", ct);
        await Exec(c, tx, "UPDATE claim SET identity_revision=identity_revision+1,state=@s WHERE workspace_id=@w AND id=@cl AND state NOT IN ('INVITED','SETTLED')", ct, ("s", SuccessionRules.ClaimState(true, identity, doc)), ("w", w), ("cl", cl.Value));
        await Exec(c, tx, "UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=@k", ct, ("w", w), ("k", k));
    }

    static bool Csrf(HttpContext ctx, ActorSession a) => SameSecret(ctx.Request.Headers["X-Perene-CSRF"].ToString(), a.Csrf);
    static Task<ActorSession?> Session(NpgsqlConnection c, NpgsqlTransaction? tx, HttpContext ctx, CancellationToken ct) => SessionStore.Read(c, tx, ctx.Request.Cookies["perene_demo"], ct);
    static Task<ActorSession?> Locked(NpgsqlConnection c, NpgsqlTransaction tx, HttpContext ctx, CancellationToken ct) => SessionStore.Lock(c, tx, ctx.Request.Cookies["perene_demo"], ct);
    static async Task<CaseRow?> ReadCase(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, CancellationToken ct)
    {
        await using var cmd = Cmd(c, tx, "SELECT id,instruction_id,shared_revision,version FROM succession_case WHERE workspace_id=@w", ("w", w));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        return await r.ReadAsync(ct) ? new(r.GetGuid(0), r.GetGuid(1), r.GetInt64(2), r.GetInt64(3)) : null;
    }

    static async Task<List<ClaimRow>> Claims(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid k, CancellationToken ct)
    {
        var result = new List<ClaimRow>();
        await using var cmd = Cmd(c, tx, "SELECT id,beneficiary_id,state,reserved_units FROM claim WHERE workspace_id=@w AND case_id=@k ORDER BY beneficiary_id", ("w", w), ("k", k));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
            result.Add(new(r.GetGuid(0), r.GetGuid(1), r.GetString(2), r.GetInt64(3)));
        return result;
    }

    static async Task<bool> IsGuardian(NpgsqlConnection c, NpgsqlTransaction tx, ActorSession a, CaseRow k, CancellationToken ct) => (bool)(await Scalar(c, tx, "SELECT EXISTS(SELECT 1 FROM case_guardian_member WHERE workspace_id=@w AND case_id=@k AND actor_id=@a AND set_version=(SELECT max(version) FROM case_guardian_set WHERE workspace_id=@w AND case_id=@k))", ct, ("w", a.Workspace), ("k", k.Id), ("a", a.Actor)))!;
    static async Task<string?> Latest(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid k, Guid? cl, string kind, CancellationToken ct) => (string? )await Scalar(c, tx, "SELECT CASE WHEN status='APPROVED' AND (submitted_by=reviewed_by OR issuer_public_key IS NULL OR cardinality(validation_codes)<>0) THEN 'PENDING' ELSE status END FROM evidence WHERE workspace_id=@w AND case_id=@k AND claim_id IS NOT DISTINCT FROM @cl AND kind=@kind ORDER BY submitted_at DESC,id DESC LIMIT 1", ct, ("w", w), ("k", k), ("cl", cl.HasValue ? (object)cl.Value : DBNull.Value), ("kind", kind));
    static async Task<(int Yes, int No)> Votes(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, CaseRow k, CancellationToken ct)
    {
        await using var cmd = Cmd(c, tx, "SELECT count(*) FILTER(WHERE decision='CONFIRM' AND shared_revision=@r AND guardian_set_version=(SELECT max(version) FROM case_guardian_set WHERE workspace_id=@w AND case_id=@k)),count(*) FILTER(WHERE decision='CONTEST' AND resolved_at IS NULL) FROM attestation WHERE workspace_id=@w AND case_id=@k", ("w", w), ("k", k.Id), ("r", k.Revision));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        await r.ReadAsync(ct);
        var yes = checked((int)r.GetInt64(0));
        var no = checked((int)r.GetInt64(1));
        await r.DisposeAsync();
        no += checked((int)(long)(await Scalar(c, tx, "SELECT count(*) FROM dispute WHERE workspace_id=@w AND case_id=@k AND resolved_at IS NULL", ct, ("w", w), ("k", k.Id)))!);
        return (yes, no);
    }

    static async Task Audit(NpgsqlConnection c, NpgsqlTransaction tx, ActorSession a, string action, Guid resource, object payload, CancellationToken ct) => _ = await AuditStore.Append(c, tx, a.Workspace, a.Actor, action, resource, payload, ct);
    static async Task<(bool Window, bool Ready)> FinancialProgress(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, CaseRow k, CancellationToken ct)
    {
        var pd = await CurrentPolicyDigest(c, tx, w, k.Id, ct);
        var now = await Now(c, tx, w, ct);
        await using var cmd = Cmd(c, tx, "SELECT count(*)>0,COALESCE(bool_or(w.closes_at<=@now AND ap.expires_at>@now),false) FROM claim cl JOIN LATERAL (SELECT input_digest,policy_digest,shared_revision,identity_revision,outcome FROM opinion WHERE workspace_id=cl.workspace_id AND claim_id=cl.id ORDER BY created_at DESC,id DESC LIMIT 1) o ON true JOIN contest_window w ON w.workspace_id=cl.workspace_id AND w.claim_id=cl.id AND w.invalidated_at IS NULL AND w.context_digest=o.input_digest LEFT JOIN approval ap ON ap.workspace_id=cl.workspace_id AND ap.claim_id=cl.id AND ap.window_id=w.id AND ap.context_digest=w.context_digest AND ap.revoked_at IS NULL WHERE cl.workspace_id=@w AND cl.case_id=@k AND cl.state='VERIFIED' AND o.outcome='ELIGIBLE' AND o.policy_digest=@pd AND o.shared_revision=@sr AND o.identity_revision=cl.identity_revision", ("w", w), ("k", k.Id), ("now", now), ("pd", pd), ("sr", k.Revision));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        await r.ReadAsync(ct);
        return (r.GetBoolean(0), r.GetBoolean(1));
    }

    static async Task<bool> IsFullySettled(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid k, CancellationToken ct) => (bool)(await Scalar(c, tx, "SELECT EXISTS(SELECT 1 FROM claim WHERE workspace_id=@w AND case_id=@k) AND NOT EXISTS(SELECT 1 FROM claim WHERE workspace_id=@w AND case_id=@k AND state<>'SETTLED')", ct, ("w", w), ("k", k)))!;
}
