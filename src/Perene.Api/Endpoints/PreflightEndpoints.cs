using Npgsql;
using Perene.Application;
using Perene.Domain;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;

internal static class PreflightEndpoints
{
    public static void Map(RouteGroupBuilder api) => api.MapGet("/positions/{id:guid}/preflight", Read);
    static async Task<IResult> Read(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var a = await SessionStore.Read(c, tx, ctx.Request.Cookies["perene_demo"], ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (a.Role is not ("HOLDER" or "ADVISOR"))
            return Err(403, "FORBIDDEN", "Revisão preventiva reservada ao titular e assessor.");
        if (a.Position != id)
            return Err(404, "NOT_FOUND", "Posição não encontrada.");
        var date = DateOnly.FromDateTime((DateTime)(await Scalar(c, tx, "SELECT demo_now FROM workspace WHERE id=@w", ct, ("w", a.Workspace)))!);
        var plan = await Scalar(c, tx, "SELECT id FROM instruction WHERE workspace_id=@w AND position_id=@p AND active", ct, ("w", a.Workspace), ("p", id));
        var configs = new List<PolicyConfig>();
        await using (var cmd = Cmd(c, tx, "SELECT config_json FROM policy_version WHERE effective_from<=@date ORDER BY code,version", ("date", date)))
        await using (var r = await cmd.ExecuteReaderAsync(ct))
        {
            while (await r.ReadAsync(ct))
                configs.Add(JurisdictionPolicy.Parse(r.GetString(0)));
        }

        var people = new List<PlannedBeneficiary>();
        int guardians = 0;
        if (plan is Guid instruction)
        {
            await using (var cmd = Cmd(c, tx, "SELECT a.id,a.display_name,a.jurisdiction,a.birth_date,l.basis_points FROM allocation l JOIN actor a ON a.workspace_id=l.workspace_id AND a.id=l.beneficiary_id WHERE l.workspace_id=@w AND l.instruction_id=@i ORDER BY a.id", ("w", a.Workspace), ("i", instruction)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                while (await r.ReadAsync(ct))
                    people.Add(new(r.GetGuid(0), r.GetString(1), r.GetString(2), r.GetFieldValue<DateOnly>(3), r.GetInt32(4)));
            }

            guardians = checked((int)(long)(await Scalar(c, tx, "SELECT count(*) FROM guardian_member WHERE workspace_id=@w AND instruction_id=@i", ct, ("w", a.Workspace), ("i", instruction)))!);
        }

        var items = Preflight.Evaluate(plan is Guid, people, guardians, "AST", date, configs).ToList();
        if (plan is Guid)
        {
            await using var cmd = Cmd(c, tx, "SELECT a.id,a.display_name FROM allocation l JOIN actor a ON a.workspace_id=l.workspace_id AND a.id=l.beneficiary_id LEFT JOIN actor_contact co ON co.workspace_id=a.workspace_id AND co.actor_id=a.id AND co.channel='PRIMARY' WHERE l.workspace_id=@w AND l.instruction_id=@i AND co.status IS DISTINCT FROM 'CURRENT'", ("w", a.Workspace), ("i", plan));
            await using var r = await cmd.ExecuteReaderAsync(ct);
            while (await r.ReadAsync(ct)) items.Add(new("CONTACT_STALE","ATTENTION",r.GetString(1)+": contato principal desatualizado.","Confirme o canal alternativo ficticio.",[],r.GetGuid(0)));
        }
        await tx.CommitAsync(ct);
        return Results.Ok(new { referenceDate = date, simulation = true, authorizesSettlement = false, items });
    }
}
