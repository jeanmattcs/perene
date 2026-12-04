using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;
using System.Security.Cryptography;
using System.Text.Json;
using Npgsql;
using Perene.Domain;

internal static class RegistryEndpoints
{
    public static void Map(RouteGroupBuilder api, bool development)
    {
        api.MapPost("/demo/sessions", async Task<IResult> (CreateSession input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct) =>
        {
            if (input.Scenario is not ("A" or "B"))
                return Error(ctx, 422, "SCENARIO_INVALID", "Escolha uma família fictícia.");
            var workspace = Guid.NewGuid();
            var holder = Guid.NewGuid();
            var pos = Guid.NewGuid();
            var token = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
            var csrf = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
            var expires = DateTimeOffset.UtcNow.AddHours(8);
            await using var conn = await db.OpenConnectionAsync(ct);
            await using var tx = await conn.BeginTransactionAsync(ct);
            await Exec(conn, tx, "INSERT INTO workspace(id,scenario,expires_at) VALUES(@w,@s,@e)", ct, ("w", workspace), ("s", input.Scenario), ("e", expires));
            var names = input.Scenario == "A" ? new[]
            {
                "Helena Almeida",
                "Clara Almeida",
                "Miguel Almeida"
            }

            : new[]
            {
                "Rafael Duarte",
                "Lia Duarte",
                "Theo Duarte"
            };
            await Exec(conn, tx, "INSERT INTO actor(workspace_id,id,role,display_name,jurisdiction) VALUES(@w,@a,'HOLDER',@n,@j)", ct, ("w", workspace), ("a", holder), ("n", names[0]), ("j", input.Scenario == "A" ? "AST" : "MER"));
            foreach (var name in names.Skip(1))
            {
                var jurisdiction = name.StartsWith("Clara") ? "AST" : name.StartsWith("Theo") ? "SOL" : "MER";
                var birth = name.StartsWith("Lia") ? new DateOnly(2011, 5, 12) : new DateOnly(1990, 1, 15);
                await Exec(conn, tx, "INSERT INTO actor(workspace_id,id,role,display_name,jurisdiction,birth_date) VALUES(@w,@a,'BENEFICIARY',@n,@j,@b)", ct, ("w", workspace), ("a", Guid.NewGuid()), ("n", name), ("j", jurisdiction), ("b", birth));
            }

            await Exec(conn, tx, "INSERT INTO actor_contact(workspace_id,actor_id,channel,status) SELECT workspace_id,id,'PRIMARY',CASE WHEN display_name LIKE 'Miguel %' OR display_name LIKE 'Theo %' THEN 'STALE' ELSE 'CURRENT' END FROM actor WHERE workspace_id=@w AND role='BENEFICIARY'", ct, ("w", workspace));
            await Exec(conn, tx, "INSERT INTO actor_contact(workspace_id,actor_id,channel,status) SELECT workspace_id,id,'DEMO_INBOX','CURRENT' FROM actor WHERE workspace_id=@w AND role='BENEFICIARY'", ct, ("w", workspace));
            await InsertActor(conn, tx, workspace, Guid.NewGuid(), "OPERATOR", "Operador de compliance", ct);
            await InsertActor(conn, tx, workspace, Guid.NewGuid(), "ADVISOR", "Assessor", ct);
            await InsertActor(conn, tx, workspace, Guid.NewGuid(), "FINANCIAL_AUTHORIZER", "Autorizador financeiro", ct);
            // Synthetic characters; no real contacts or identities are used.
            var guardianNames = input.Scenario == "A"
                ? new[] { "Roberto Almeida", "Mariana Costa", "Ricardo Ferreira" }
                : new[] { "Beatriz Duarte", "André Martins", "Sofia Ribeiro" };
            foreach (var guardianName in guardianNames)
                await InsertActor(conn, tx, workspace, Guid.NewGuid(), "GUARDIAN", guardianName, ct);
            await Exec(conn, tx, "INSERT INTO position(workspace_id,id,holder_id,units,price_cents) VALUES(@w,@p,@h,@u,1000)", ct, ("w", workspace), ("p", pos), ("h", holder), ("u", input.Scenario == "A" ? 24000L : 38000L));
            await LedgerStore.Seed(conn, tx, workspace, input.Scenario == "A" ? 24000L : 38000L, 1000, ct);
            await Exec(conn, tx, "INSERT INTO demo_session(token_hash,workspace_id,actor_id,csrf_token,expires_at) VALUES(@t,@w,@a,@c,@e)", ct, ("t", AuditHash.Digest(token)), ("w", workspace), ("a", holder), ("c", csrf), ("e", expires));
            await tx.CommitAsync(ct);
            ctx.Response.Cookies.Append("perene_demo", token, new CookieOptions { HttpOnly = true, Secure = !development || ctx.Request.IsHttps, SameSite = SameSiteMode.Strict, Path = "/", Expires = expires, IsEssential = true });
            return Results.Json(new { scenario = input.Scenario, positionId = pos, csrfToken = csrf }, statusCode: 201);
        }).RequireRateLimiting("new-session");
        api.MapGet("/demo/session", async Task<IResult> (HttpContext ctx, NpgsqlDataSource db, CancellationToken ct) =>
        {
            await using var conn = await db.OpenConnectionAsync(ct);
            var session = await HolderSession(ctx, conn, null, ct);
            return session is null ? Error(ctx, 401, "SESSION_REQUIRED", "Inicie uma demonstração.") : Results.Ok(new { session.Scenario, positionId = session.Position, csrfToken = session.Csrf });
        });
        api.MapGet("/positions/{id:guid}", async Task<IResult> (Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct) =>
        {
            await using var conn = await db.OpenConnectionAsync(ct);
            await using var tx = await conn.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
            var s = await HolderSession(ctx, conn, tx, ct);
            if (s is null)
                return Error(ctx, 401, "SESSION_REQUIRED", "Inicie uma demonstração.");
            if (s.Position != id)
                return Error(ctx, 404, "NOT_FOUND", "Posição não encontrada.");
            long units, price, version;
            string name;
            string? holderJurisdiction;
            await using (var cmd = Cmd(conn, tx, "SELECT p.units,p.price_cents,p.version,a.display_name,a.jurisdiction FROM position p JOIN actor a ON a.workspace_id=p.workspace_id AND a.id=p.holder_id WHERE p.workspace_id=@w AND p.id=@p AND p.holder_id=@a", ("w", s.Workspace), ("p", id), ("a", s.Actor)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                if (!await r.ReadAsync(ct))
                    return Error(ctx, 404, "NOT_FOUND", "Posição não encontrada.");
                units = r.GetInt64(0);
                price = r.GetInt64(1);
                version = r.GetInt64(2);
                name = r.GetString(3);
                holderJurisdiction = r.IsDBNull(4) ? null : r.GetString(4);
            }

            var people = new List<PersonView>();
            await using (var cmd = Cmd(conn, tx, "SELECT id,display_name,role,jurisdiction FROM actor WHERE workspace_id=@w AND role<>'HOLDER' ORDER BY display_name", ("w", s.Workspace)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                while (await r.ReadAsync(ct))
                    people.Add(new(r.GetGuid(0), r.GetString(1), r.GetString(2), r.IsDBNull(3) ? null : r.GetString(3)));
            }

            var history = new List<InstructionView>();
            await using (var cmd = Cmd(conn, tx, "SELECT id,version,active,instructions,created_at FROM instruction WHERE workspace_id=@w AND position_id=@p ORDER BY version DESC LIMIT 30", ("w", s.Workspace), ("p", id)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                while (await r.ReadAsync(ct))
                    history.Add(new(r.GetGuid(0), r.GetInt64(1), r.GetBoolean(2), r.GetString(3), r.GetDateTime(4), [], []));
            }

            var indexed = history.ToDictionary(x => x.Id);
            var ids = indexed.Keys.ToArray();
            await using (var cmd = Cmd(conn, tx, "SELECT instruction_id,beneficiary_id,basis_points FROM allocation WHERE workspace_id=@w AND instruction_id=ANY(@ids) ORDER BY instruction_id,beneficiary_id", ("w", s.Workspace), ("ids", ids)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                while (await r.ReadAsync(ct))
                    indexed[r.GetGuid(0)].Allocations.Add(new(r.GetGuid(1), r.GetInt32(2)));
            }

            await using (var cmd = Cmd(conn, tx, "SELECT instruction_id,actor_id FROM guardian_member WHERE workspace_id=@w AND instruction_id=ANY(@ids) ORDER BY instruction_id,actor_id", ("w", s.Workspace), ("ids", ids)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                while (await r.ReadAsync(ct))
                    indexed[r.GetGuid(0)].GuardianIds.Add(r.GetGuid(1));
            }

            await tx.CommitAsync(ct);
            return Results.Ok(new { id, name, holderJurisdiction, structureJurisdiction = "AST", units, priceCents = price.ToString(), valueCents = checked(units * price).ToString(), version, people, history });
        });
        api.MapPost("/positions/{id:guid}/instructions", async Task<IResult> (Guid id, PublishInstruction input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct) =>
        {
            await using var conn = await db.OpenConnectionAsync(ct);
            var s = await HolderSession(ctx, conn, null, ct);
            if (s is null)
                return Error(ctx, 401, "SESSION_REQUIRED", "Inicie uma demonstração.");
            if (s.Position != id)
                return Error(ctx, 404, "NOT_FOUND", "Posição não encontrada.");
            if (!SameSecret(ctx.Request.Headers["X-Perene-CSRF"].ToString(), s.Csrf))
                return Error(ctx, 403, "CSRF_DENIED", "Recarregue a sessão antes de continuar.");
            if (input.Allocations is null || input.GuardianIds is null || input.Text is null || input.ExpectedVersion < 0)
                return Error(ctx, 422, "INPUT_INVALID", "Confira os campos da instrução.");
            await using var tx = await conn.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted, ct);
            var fresh = await HolderSession(ctx, conn, tx, ct, true);
            if (fresh is null || fresh.Actor != s.Actor || fresh.Position != id)
                return Error(ctx, 401, "SESSION_REQUIRED", "Sessão expirada.");
            long units, version;
            await using (var cmd = Cmd(conn, tx, "SELECT units,version FROM position WHERE workspace_id=@w AND id=@p AND holder_id=@a FOR UPDATE", ("w", s.Workspace), ("p", id), ("a", s.Actor)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                if (!await r.ReadAsync(ct))
                    return Error(ctx, 404, "NOT_FOUND", "Posição não encontrada.");
                units = r.GetInt64(0);
                version = r.GetInt64(1);
            }

            if (input.ExpectedVersion != version)
                return Error(ctx, 409, "VERSION_CONFLICT", "A instrução mudou. Recarregue antes de publicar.");
            var beneficiaries = new HashSet<Guid>();
            var guardians = new HashSet<Guid>();
            await using (var cmd = Cmd(conn, tx, "SELECT id,role FROM actor WHERE workspace_id=@w", ("w", s.Workspace)))
            await using (var r = await cmd.ExecuteReaderAsync(ct))
            {
                while (await r.ReadAsync(ct))
                {
                    if (r.GetString(1) == "BENEFICIARY")
                        beneficiaries.Add(r.GetGuid(0));
                    else if (r.GetString(1) == "GUARDIAN")
                        guardians.Add(r.GetGuid(0));
                }
            }

            await using (var activeCase = Cmd(conn, tx, "SELECT EXISTS(SELECT 1 FROM succession_case WHERE workspace_id=@w AND position_id=@p)", ("w", s.Workspace), ("p", id)))
                if ((bool)(await activeCase.ExecuteScalarAsync(ct))!)
                    return Error(ctx, 409, "CASE_ACTIVE", "Já existe um caso sucessório. A instrução está congelada até a revisão.");
            var draft = new InstructionDraft(input.Allocations, input.GuardianIds, input.Text.Trim());
            try
            {
                draft.Validate(beneficiaries, guardians, units);
            }
            catch (RuleViolation e)
            {
                return Error(ctx, 422, e.Code, e.Message);
            }

            var instruction = Guid.NewGuid();
            var now = DateTimeOffset.UtcNow;
            var nextVersion = checked(version + 1);
            await Exec(conn, tx, "UPDATE instruction SET active=false WHERE workspace_id=@w AND position_id=@p AND active", ct, ("w", s.Workspace), ("p", id));
            await Exec(conn, tx, "INSERT INTO instruction(workspace_id,id,position_id,version,instructions,created_at) VALUES(@w,@i,@p,@v,@t,@at)", ct, ("w", s.Workspace), ("i", instruction), ("p", id), ("v", nextVersion), ("t", draft.Text), ("at", now));
            foreach (var a in draft.Allocations)
                await Exec(conn, tx, "INSERT INTO allocation(workspace_id,instruction_id,beneficiary_id,basis_points) VALUES(@w,@i,@b,@bps)", ct, ("w", s.Workspace), ("i", instruction), ("b", a.BeneficiaryId), ("bps", a.BasisPoints));
            foreach (var g in draft.GuardianIds)
                await Exec(conn, tx, "INSERT INTO guardian_member(workspace_id,instruction_id,actor_id) VALUES(@w,@i,@a)", ct, ("w", s.Workspace), ("i", instruction), ("a", g));
            await Exec(conn, tx, "UPDATE position SET version=@v WHERE workspace_id=@w AND id=@p", ct, ("v", nextVersion), ("w", s.Workspace), ("p", id));
            var audit = await DocumentActStore.Record(conn, tx, s.Workspace, s.Actor, "INSTRUCTION_PUBLISHED", instruction, null, new { positionId = id, instructionId = instruction, version = nextVersion, allocations = draft.Allocations.OrderBy(x => x.BeneficiaryId), guardians = draft.GuardianIds.OrderBy(x => x), draft.Text }, ct);
            await tx.CommitAsync(ct);
            return Results.Json(new { id = instruction, version = nextVersion, auditSequence = audit.Sequence, auditHash = audit.Hash }, statusCode: 201);
        });
        AuditEndpoints.Map(api);
    }

    static Task InsertActor(NpgsqlConnection c, NpgsqlTransaction t, Guid w, Guid id, string role, string name, CancellationToken ct) => Exec(c, t, "INSERT INTO actor(workspace_id,id,role,display_name) VALUES(@w,@a,@r,@n)", ct, ("w", w), ("a", id), ("r", role), ("n", name));
    static async Task<ActorSession?> HolderSession(HttpContext ctx, NpgsqlConnection c, NpgsqlTransaction? tx, CancellationToken ct, bool locked = false)
    {
        var a = locked ? await SessionStore.Lock(c, tx!, ctx.Request.Cookies["perene_demo"], ct) : await SessionStore.Read(c, tx, ctx.Request.Cookies["perene_demo"], ct);
        return a?.Role == "HOLDER" ? a : null;
    }

    record CreateSession(string Scenario);
    record PublishInstruction(long ExpectedVersion, List<Allocation>? Allocations, List<Guid>? GuardianIds, string? Text);
    record PersonView(Guid Id, string Name, string Role, string? Jurisdiction);
    record InstructionView(Guid Id, long Version, bool Active, string Text, DateTime CreatedAt, List<Allocation> Allocations, List<Guid> GuardianIds);
}
