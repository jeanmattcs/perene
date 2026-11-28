using Npgsql;
using Perene.Infrastructure;
using static Perene.Api.HttpSupport;

internal static class AuditEndpoints
{
    public static void Map(RouteGroupBuilder api) => api.MapGet("/positions/{id:guid}/audit", Read);
    private static async Task<IResult> Read(Guid id, HttpContext context, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        await using var transaction = await connection.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var session = await SessionStore.Read(connection, transaction, context.Request.Cookies["perene_demo"], ct);
        if (session?.Role != "HOLDER")
            return Err(401, "SESSION_REQUIRED", "Inicie uma demonstração.");
        if (session.Position != id)
            return Err(404, "NOT_FOUND", "Posição não encontrada.");
        var audit = await AuditReadStore.Read(connection, transaction, session.Workspace, ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(new { audit.Verified, audit.Sequence, audit.Head, audit.Events, audit.VerificationStatus, audit.Anchor, externalAnchor = "NOT_IMPLEMENTED", externalAnchorScope = "PUBLIC_TESTNET_NOT_AVAILABLE" });
    }
}
