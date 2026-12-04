using Npgsql;
using Perene.Application;
using Perene.Domain;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;

internal static class PreflightEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/positions/{id:guid}/preflight", Read);
        api.MapGet("/demo/jurisdictions", Compare);
    }

    static async Task<IResult> Compare(NpgsqlDataSource db, CancellationToken ct)
    {
        // Fixed public fixtures only. No workspace, identity, writes, or settlement permissions.
        await using var c = await db.OpenConnectionAsync(ct);
        var configs = new List<PolicyConfig>();
        await using (var cmd = Cmd(c, null, "SELECT config_json FROM policy_version WHERE version=1 AND code IN ('AST','MER','SOL') ORDER BY code"))
        await using (var r = await cmd.ExecuteReaderAsync(ct))
            while (await r.ReadAsync(ct)) configs.Add(JurisdictionPolicy.Parse(r.GetString(0)));
        if (configs.Count != 3) return Results.StatusCode(503);
        var eventDate = new DateOnly(2026, 11, 28);
        var beforeDate = eventDate;
        var afterDate = new DateOnly(2027, 1, 1);
        var mer = configs.Single(p => p.Code == "MER");
        var hypothetical = mer with { Version = 2, EffectiveFrom = afterDate, ContestDays = 30,
            AllowedActions = ["PORTABILITY"], RuleRefs = ["MER-2.1", "MER-2.2"] };
        var comparison = configs.Append(hypothetical).ToArray();
        var approved = new HashSet<string>(StringComparer.Ordinal) { "DEATH", "IDENTITY", "DOCUMENT", "RESIDENCE" };
        var adult = new DateOnly(1990, 1, 15);
        var minor = new DateOnly(2011, 5, 12);
        PolicyDecision Eval(string country, DateOnly birth, IReadOnlyCollection<PolicyConfig> rules, DateOnly date)
            => JurisdictionPolicy.Evaluate("AST", country, birth, eventDate, rules, approved, true, date);
        return Results.Ok(new { simulation = true, authorizesSettlement = false,
            structure = "AST", beforeDate, afterDate,
            policies = configs,
            examples = new[] {
                new { name = "Clara Almeida", jurisdiction = "AST", decision = Eval("AST", adult, configs, beforeDate) },
                new { name = "Lia Duarte", jurisdiction = "MER", decision = Eval("MER", minor, configs, beforeDate) },
                new { name = "Theo Duarte", jurisdiction = "SOL", decision = Eval("SOL", adult, configs, beforeDate) }
            },
            before = Eval("MER", adult, comparison, beforeDate),
            after = Eval("MER", adult, comparison, afterDate),
            hypothetical
        });
    }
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
