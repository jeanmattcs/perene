using Npgsql;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;

internal static partial class SuccessionEndpoints
{
    record RepresentationRow(Guid Id, long Version, Guid? Representative);
    record RepresentationInput(long ExpectedVersion, string Fixture);
    static async Task<RepresentationRow?> Representation(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid claim, CancellationToken ct)
    {
        await using var cmd = Cmd(c, tx, "SELECT id,version,representative_id FROM representation WHERE workspace_id=@w AND claim_id=@cl ORDER BY version DESC LIMIT 1", ("w", w), ("cl", claim));
        await using var rd = await cmd.ExecuteReaderAsync(ct);
        return !await rd.ReadAsync(ct) ? null : new(rd.GetGuid(0), rd.GetInt64(1), rd.IsDBNull(2) ? null : rd.GetGuid(2));
    }

    static async Task<bool> IsMinor(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid claim, CancellationToken ct) => (bool)(await Scalar(c, tx, "SELECT EXISTS(SELECT 1 FROM claim cl JOIN succession_case k ON k.workspace_id=cl.workspace_id AND k.id=cl.case_id JOIN actor b ON b.workspace_id=cl.workspace_id AND b.id=cl.beneficiary_id WHERE cl.workspace_id=@w AND cl.id=@cl AND b.birth_date<=k.event_date AND b.birth_date+interval '18 years'>k.event_date)", ct, ("w", w), ("cl", claim)))!;
    static async Task<Guid?> ActiveRepresentativeClaim(NpgsqlConnection c, NpgsqlTransaction tx, ActorSession a, CancellationToken ct) => a.Role != "REPRESENTATIVE" ? null : (Guid? )await Scalar(c, tx, "SELECT r.claim_id FROM representation r WHERE r.workspace_id=@w AND r.representative_id=@a AND r.version=(SELECT max(version) FROM representation WHERE workspace_id=r.workspace_id AND claim_id=r.claim_id)", ct, ("w", a.Workspace), ("a", a.Actor));
    static bool CanConsent(ActorSession a, ValidContext v) => v.Decision.RequiredDestination == "DIRECT" ? a.Role == "BENEFICIARY" && a.Actor == v.Claim.Beneficiary : v.Decision.RequiredDestination == "SUPERVISED" && a.Role == "REPRESENTATIVE" && v.Representation?.Representative == a.Actor;
    static async Task<IResult> ReadRepresentation(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var a = await Session(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        var owner = await Scalar(c, tx, "SELECT beneficiary_id FROM claim WHERE workspace_id=@w AND id=@cl", ct, ("w", a.Workspace), ("cl", id));
        if (owner is not Guid beneficiary)
            return Err(404, "NOT_FOUND", "Solicitação não encontrada.");
        var rep = await Representation(c, tx, a.Workspace, id, ct);
        if (a.Role is not ("ADVISOR" or "OPERATOR" or "HOLDER") && !(a.Role == "BENEFICIARY" && a.Actor == beneficiary) && !(a.Role == "REPRESENTATIVE" && rep?.Representative == a.Actor))
            return Err(404, "NOT_FOUND", "Solicitação não encontrada.");
        var minor = await IsMinor(c, tx, a.Workspace, id, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { minor, version = rep?.Version ?? 0, representativeId = rep?.Representative, destinationId = rep?.Representative is null ? (Guid? )null : rep.Id, simulation = true });
    }

    static async Task<IResult> ChangeRepresentation(Guid id, RepresentationInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "ADVISOR")
            return Err(403, "FORBIDDEN", "Somente assessor registra o vínculo fictício.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        var cl = (await Claims(c, tx, a.Workspace, k.Id, ct)).SingleOrDefault(x => x.Id == id);
        if (cl is null)
            return Err(404, "NOT_FOUND", "Solicitação não encontrada.");
        if (cl.State is "INVITED" or "SETTLED" || await IsRevoked(c, tx, a.Workspace, k.Id, ct))
            return Err(409, "CLAIM_CLOSED", "Solicitação ainda não iniciada ou encerrada.");
        if (!await IsMinor(c, tx, a.Workspace, id, ct))
            return Err(422, "NOT_MINOR", "O cenário supervisionado é reservado a menores.");
        if (input.Fixture is not ("VALID_LINK_FIXTURE" or "WITHDRAW_LINK_FIXTURE"))
            return Err(422, "INVALID_FIXTURE", "Selecione um vínculo fictício válido.");
        var prior = await Representation(c, tx, a.Workspace, id, ct);
        var version = prior?.Version ?? 0;
        if (version != input.ExpectedVersion)
            return Err(409, "VERSION_CONFLICT", "O vínculo mudou. Recarregue.");
        if (version >= 10 || input.Fixture == "WITHDRAW_LINK_FIXTURE" && prior?.Representative is null)
            return Err(409, "LINK_UNAVAILABLE", "Vínculo indisponível.");
        Guid? rep = null;
        if (input.Fixture == "VALID_LINK_FIXTURE")
        {
            rep = Guid.NewGuid();
            await Exec(c, tx, "INSERT INTO actor(workspace_id,id,role,display_name) VALUES(@w,@a,'REPRESENTATIVE',@n)", ct, ("w", a.Workspace), ("a", rep.Value), ("n", $"Representante fictício {version + 1}"));
        }

        var rid = Guid.NewGuid();
        await Exec(c, tx, "INSERT INTO representation(workspace_id,id,claim_id,version,representative_id,created_by,fixture) VALUES(@w,@id,@cl,@v,@r,@a,@f)", ct, ("w", a.Workspace), ("id", rid), ("cl", id), ("v", version + 1), ("r", rep is Guid actor ? (object)actor : DBNull.Value), ("a", a.Actor), ("f", input.Fixture));
        await Invalidate(c, tx, a.Workspace, k.Id, id, ct);
        await Audit(c, tx, a, "REPRESENTATION_CHANGED", rid, new { claimId = id, version = version + 1, representativeId = rep, fixture = input.Fixture, requiresNewReview = true }, ct);
        await tx.CommitAsync(ct);
        return Results.Json(new { id = rid, version = version + 1, representativeId = rep, requiresNewReview = true }, statusCode: 201);
    }

    static async Task<bool> ReviewedRepresentativeEvidence(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid claim, Guid representative, CancellationToken ct) => (bool)(await Scalar(c, tx, "SELECT count(*)=2 AND bool_and(status='APPROVED' AND submitted_by=@r AND reviewed_by<>submitted_by AND issuer_public_key IS NOT NULL AND cardinality(validation_codes)=0) FROM (SELECT DISTINCT ON(kind) kind,status,submitted_by,reviewed_by,issuer_public_key,validation_codes FROM evidence WHERE workspace_id=@w AND claim_id=@cl AND kind IN ('REPRESENTATION','SUPERVISED_ACCOUNT') ORDER BY kind,submitted_at DESC,id DESC) e", ct, ("w", w), ("cl", claim), ("r", representative)))!;
}
