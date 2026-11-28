using Npgsql;
using Perene.Infrastructure;
using static Perene.Api.HttpSupport;

internal static class CartorioEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/acts", List);
        api.MapGet("/acts/{id:guid}", Read);
        api.MapGet("/verification/demo", Demo);
    }

    private static async Task<IResult> List(HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var a = await SessionStore.Read(c, tx, ctx.Request.Cookies["perene_demo"], ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessao invalida.");
        var acts = await CartorioReadStore.Acts(c, tx, a, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new
        {
            acts,
            simulation = true
        });
    }

    private static async Task<IResult> Read(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var a = await SessionStore.Read(c, tx, ctx.Request.Cookies["perene_demo"], ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessao invalida.");
        var act = await CartorioReadStore.Act(c, tx, a, id, ct);
        await tx.CommitAsync(ct);
        return act is null ? Err(404, "NOT_FOUND", "Ato indisponivel.") : Results.Ok(act);
    }
    private static IResult Demo()
    {
        using var key = System.Security.Cryptography.ECDsa.Create(System.Security.Cryptography.ECCurve.NamedCurves.nistP256);
        var context = new Perene.Domain.DocumentContext(Guid.Empty, null, "DEATH", Guid.Empty, "Pessoa demonstrativa", null, null, new DateOnly(2026, 11, 28), null, null);
        var sample = DemoDocumentIssuer.Issue(context, Guid.Parse("00000000-0000-0000-0000-000000000001"), "VALID_FIXTURE", key);
        return Results.Ok(new
        {
            sample.Payload,
            sample.Signature,
            sample.Digest,
            sample.PublicKey,
            tamperedPayload = sample.Payload.Replace("Pessoa demonstrativa", "Pessoa alterada"),
            simulation = true,
            scope = "PUBLIC_SYNTHETIC_SAMPLE_NOT_REGISTRY"
        });
    }
}
