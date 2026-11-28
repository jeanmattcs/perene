using Perene.Application;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;
using System.Text.Json;
using Npgsql;
using Perene.Domain;

internal static partial class SuccessionEndpoints
{
    static async Task<IResult> Dispute(Guid id, DisputeInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role is not ("HOLDER" or "BENEFICIARY" or "GUARDIAN"))
            return Err(403, "FORBIDDEN", "Parte interessada necessária.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id || a.Role == "GUARDIAN" && !await IsGuardian(c, tx, a, k, ct))
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        var claims = await Claims(c, tx, a.Workspace, id, ct);
        if (a.Role == "BENEFICIARY" && !claims.Any(x => x.Beneficiary == a.Actor && x.State != "INVITED"))
            return Err(403, "FORBIDDEN", "Reivindicação necessária.");
        if (await IsRevoked(c, tx, a.Workspace, id, ct) || claims.All(x => x.State == "SETTLED"))
            return Err(409, "CASE_CLOSED", "Caso encerrado.");
        if (input.Reason is not ("INCONSISTENT_EVIDENCE" or "BENEFICIARY_CONFLICT"))
            return Err(422, "REASON_REQUIRED", "Selecione um motivo fictício.");
        if ((bool)(await Scalar(c, tx, "SELECT EXISTS(SELECT 1 FROM dispute WHERE workspace_id=@w AND case_id=@k AND opened_by=@a AND resolved_at IS NULL)", ct, ("w", a.Workspace), ("k", id), ("a", a.Actor)))!)
            return Err(409, "ALREADY_DISPUTED", "Contestação já aberta.");
        var did = Guid.NewGuid();
        await Exec(c, tx, "INSERT INTO dispute(workspace_id,id,case_id,opened_by,reason,opened_at) VALUES(@w,@id,@k,@a,@r,now())", ct, ("w", a.Workspace), ("id", did), ("k", id), ("a", a.Actor), ("r", input.Reason));
        await Invalidate(c, tx, a.Workspace, id, null, ct);
        await Audit(c, tx, a, "DISPUTE_OPENED", did, new { caseId = id, reason = input.Reason }, ct);
        await tx.CommitAsync(ct);
        return Results.Json(new { id = did }, statusCode: 201);
    }

    static async Task<IResult> Resolve(Guid id, ResolutionInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "OPERATOR")
            return Err(403, "FORBIDDEN", "Somente o operador resolve contestações.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        if (await IsRevoked(c, tx, a.Workspace, id, ct))
            return Err(409, "CASE_REVOKED", "Caso revogado.");
        if (input.Fixture != "VALID_RESOLUTION_FIXTURE")
            return Err(422, "RESOLUTION_EVIDENCE_REQUIRED", "Prova de resolução fictícia necessária.");
        var votes = await Votes(c, tx, a.Workspace, k, ct);
        if (votes.No == 0)
            return Err(409, "NO_DISPUTE", "Nenhuma contestação aberta.");
        await Exec(c, tx, "UPDATE dispute SET resolved_at=now(),resolved_by=@a,resolution=@f WHERE workspace_id=@w AND case_id=@k AND resolved_at IS NULL", ct, ("w", a.Workspace), ("k", id), ("a", a.Actor), ("f", input.Fixture));
        await Exec(c, tx, "UPDATE attestation SET resolved_at=now() WHERE workspace_id=@w AND case_id=@k AND decision='CONTEST' AND resolved_at IS NULL", ct, ("w", a.Workspace), ("k", id));
        await Invalidate(c, tx, a.Workspace, id, null, ct);
        await Audit(c, tx, a, "DISPUTES_RESOLVED", id, new { fixture = input.Fixture, resolvedBy = a.Actor }, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { resolved = true, requiresNewQuorum = true });
    }

    static async Task<IResult> Revoke(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "HOLDER")
            return Err(403, "FORBIDDEN", "Somente titular revoga instrução.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        if (await IsRevoked(c, tx, a.Workspace, id, ct) || (await Claims(c, tx, a.Workspace, id, ct)).All(x => x.State == "SETTLED"))
            return Err(409, "CASE_CLOSED", "Caso encerrado.");
        await Exec(c, tx, "UPDATE succession_case SET revoked_at=now(),version=version+1,shared_revision=shared_revision+1 WHERE workspace_id=@w AND id=@k", ct, ("w", a.Workspace), ("k", id));
        await Exec(c, tx, "UPDATE instruction SET active=false WHERE workspace_id=@w AND id=@i", ct, ("w", a.Workspace), ("i", k.Instruction));
        await Exec(c, tx, "UPDATE position SET version=version+1 WHERE workspace_id=@w AND id=@p", ct, ("w", a.Workspace), ("p", a.Position));
        await Audit(c, tx, a, "INSTRUCTION_REVOKED", id, new { instructionId = k.Instruction, settledPreserved = true }, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { revoked = true });
    }

    static async Task<IResult> Advance(ClockInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "OPERATOR")
            return Err(403, "FORBIDDEN", "Somente operador controla relógio fictício.");
        var now = await Now(c, tx, a.Workspace, ct);
        DateTimeOffset next;
        switch (input.Step)
        {
            case "DAY":
                next = now.AddDays(1);
                break;
            case "FIVE_MINUTES":
                next = now.AddMinutes(5);
                break;
            case "NEXT_WINDOW":
                var close = await Scalar(c, tx, "SELECT min(closes_at) FROM contest_window WHERE workspace_id=@w AND invalidated_at IS NULL AND closes_at>@n", ct, ("w", a.Workspace), ("n", now));
                if (close is not DateTime date)
                    return Err(409, "NO_WINDOW", "Nenhuma janela futura.");
                next = new(date, TimeSpan.Zero);
                break;
            default:
                return Err(422, "INVALID_STEP", "Escolha um avanço permitido.");
        }

        if (next > new DateTimeOffset(2028, 1, 1, 0, 0, 0, TimeSpan.Zero))
            return Err(422, "CLOCK_LIMIT", "Limite do cenário fictício.");
        await Exec(c, tx, "UPDATE workspace SET demo_now=@n WHERE id=@w", ct, ("n", next), ("w", a.Workspace));
        await Audit(c, tx, a, "DEMO_CLOCK_ADVANCED", a.Workspace, new { from = now, to = next, step = input.Step }, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { now = next });
    }
}
