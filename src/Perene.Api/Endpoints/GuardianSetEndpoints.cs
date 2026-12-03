using Npgsql;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;

internal static partial class SuccessionEndpoints
{
    record ReplaceGuardianInput(Guid RemovedActorId, long ExpectedSharedRevision, string Fixture);
    static async Task<long> GuardianSetVersion(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid k, CancellationToken ct) => (long)(await Scalar(c, tx, "SELECT COALESCE(max(version),0) FROM case_guardian_set WHERE workspace_id=@w AND case_id=@k", ct, ("w", w), ("k", k)))!;
    static async Task<IResult> ReadGuardians(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var a = await Session(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (a.Role is not ("HOLDER" or "OPERATOR" or "ADVISOR"))
            return Err(403, "FORBIDDEN", "A composição é reservada à instituição e titular.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        var version = await GuardianSetVersion(c, tx, a.Workspace, id, ct);
        var members = new List<object>();
        await using (var cmd = Cmd(c, tx, "SELECT a.id,a.display_name,t.decision FROM case_guardian_member m JOIN actor a ON a.workspace_id=m.workspace_id AND a.id=m.actor_id LEFT JOIN attestation t ON t.workspace_id=m.workspace_id AND t.case_id=m.case_id AND t.guardian_id=m.actor_id AND t.guardian_set_version=m.set_version AND t.shared_revision=@r WHERE m.workspace_id=@w AND m.case_id=@k AND m.set_version=@v ORDER BY a.display_name", ("w", a.Workspace), ("k", id), ("v", version), ("r", k.Revision)))
        await using (var r = await cmd.ExecuteReaderAsync(ct))
        {
            while (await r.ReadAsync(ct))
                members.Add(new { id = r.GetGuid(0), name = r.GetString(1), decision = r.IsDBNull(2) ? null : r.GetString(2) });
        }

        await tx.CommitAsync(ct);
        return Results.Ok(new { version, members, sharedRevision = k.Revision, simulation = true });
    }

    static async Task<IResult> ReplaceGuardian(Guid id, ReplaceGuardianInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "OPERATOR")
            return Err(403, "FORBIDDEN", "Somente operador pode revisar a substituição.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        if (await IsFullySettled(c, tx, a.Workspace, id, ct) || await IsRevoked(c, tx, a.Workspace, id, ct))
            return Err(409, "CASE_CLOSED", "Caso encerrado.");
        if (k.Revision != input.ExpectedSharedRevision)
            return Err(409, "REVISION_CONFLICT", "A composição ou evidência mudou.");
        if (input.Fixture != "VALID_REPLACEMENT_FIXTURE")
            return Err(422, "REPLACEMENT_EVIDENCE_REQUIRED", "É necessária uma autorização fictícia de substituição revisada.");
        var v = await GuardianSetVersion(c, tx, a.Workspace, id, ct);
        if (v < 1 || v >= 10)
            return Err(409, "SET_LIMIT", "Composição indisponível ou limite da demonstração atingido.");
        var current = new List<Guid>();
        await using (var cmd = Cmd(c, tx, "SELECT m.actor_id FROM case_guardian_member m JOIN actor a ON a.workspace_id=m.workspace_id AND a.id=m.actor_id AND a.role='GUARDIAN' WHERE m.workspace_id=@w AND m.case_id=@k AND m.set_version=@v ORDER BY m.actor_id", ("w", a.Workspace), ("k", id), ("v", v)))
        await using (var r = await cmd.ExecuteReaderAsync(ct))
        {
            while (await r.ReadAsync(ct))
                current.Add(r.GetGuid(0));
        }

        if (current.Count != 3 || !current.Remove(input.RemovedActorId))
            return Err(422, "GUARDIAN_INVALID", "Selecione uma pessoa da composição vigente.");
        var replacement = Guid.NewGuid();
        var next = checked(v + 1);
        // Only the predefined synthetic replacement can be introduced, never an arbitrary actor supplied by the client.
        await Exec(c, tx, "INSERT INTO actor(workspace_id,id,role,display_name) VALUES(@w,@a,'GUARDIAN',@name)", ct, ("w", a.Workspace), ("a", replacement), ("name", $"Pessoa de confiança substituta {next - 1}"));
        current.Add(replacement);
        await Exec(c, tx, "INSERT INTO case_guardian_set(workspace_id,case_id,version,created_by,reason) VALUES(@w,@k,@v,@a,@reason)", ct, ("w", a.Workspace), ("k", id), ("v", next), ("a", a.Actor), ("reason", input.Fixture));
        foreach (var g in current)
            await Exec(c, tx, "INSERT INTO case_guardian_member(workspace_id,case_id,set_version,actor_id) VALUES(@w,@k,@v,@a)", ct, ("w", a.Workspace), ("k", id), ("v", next), ("a", g));
        await Invalidate(c, tx, a.Workspace, id, null, ct);
        await Audit(c, tx, a, "GUARDIAN_SET_REPLACED", id, new { previousVersion = v, version = next, removedActorId = input.RemovedActorId, replacementActorId = replacement, fixture = input.Fixture, requiresNewQuorum = true }, ct);
        await tx.CommitAsync(ct);
        return Results.Json(new { version = next, replacementActorId = replacement, requiresNewQuorum = true }, statusCode: 201);
    }
}
