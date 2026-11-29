using Npgsql;
using Perene.Infrastructure;
using static Perene.Api.HttpSupport;

internal static class DocumentEndpoints
{
    public static void Map(RouteGroupBuilder api) => api.MapGet("/evidence/{id:guid}/document", Read);
    private static async Task<IResult> Read(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)
    {
        await using var c=await db.OpenConnectionAsync(ct);
        await using var tx=await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead,ct);
        var a=await SessionStore.Read(c,tx,ctx.Request.Cookies["perene_demo"],ct);
        if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
        var document=await EvidenceReadStore.Read(c,tx,a,id,ct);
        await tx.CommitAsync(ct);
        return document is null?Err(404,"NOT_FOUND","Documento indisponível."):Results.Ok(document);
    }
}
