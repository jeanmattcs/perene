using System.Threading.RateLimiting;
using Npgsql;
using Perene.Domain;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;

internal static class DemoFairUse
{
    // Aggregate IP limiter runs first. This additional budget is based on a valid workspace,
    // not an untrusted cookie string. Actor rotation cannot renew the workspace budget.
    public static void UseDemoFairUse(this WebApplication app)
    {
        var limiter = PartitionedRateLimiter.Create<string, string>(key => RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions { PermitLimit = key.StartsWith("workspace:", StringComparison.Ordinal) ? 150 : 120, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
        app.Lifetime.ApplicationStopped.Register(limiter.Dispose);
        app.Use(async (ctx, next) =>
        {
            if (!ctx.Request.Path.StartsWithSegments("/api/v1") || ctx.Request.Path.Equals("/api/v1/demo/sessions", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPost(ctx.Request.Method))
            {
                await next();
                return;
            }

            var token = ctx.Request.Cookies["perene_demo"];
            Guid? workspace = null;
            if (token is { Length: 64 } && token.All(c => c is >= 'a' and <= 'f' or >= '0' and <= '9'))
            {
                try
                {
                    var source = ctx.RequestServices.GetRequiredService<NpgsqlDataSource>();
                    await using var c = await source.OpenConnectionAsync(ctx.RequestAborted);
                    workspace = (Guid? )await Scalar(c, null, "SELECT s.workspace_id FROM demo_session s JOIN workspace w ON w.id=s.workspace_id WHERE token_hash=@h AND s.expires_at>clock_timestamp() AND w.expires_at>clock_timestamp()", ctx.RequestAborted, ("h", AuditHash.Digest(token)));
                }
                catch (NpgsqlException)
                {
                    ctx.Response.StatusCode = 503;
                    await ctx.Response.WriteAsJsonAsync(new { code = "SERVICE_UNAVAILABLE", message = "Não foi possível consultar a sessão." }, ctx.RequestAborted);
                    return;
                }
            }

            var key = workspace is Guid w ? "workspace:" + w.ToString("D") : "anonymous:" + (ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown");
            using var lease = limiter.AttemptAcquire(key);
            if (lease.IsAcquired)
            {
                await next();
                return;
            }

            ctx.Response.StatusCode = 429;
            if (lease.TryGetMetadata(MetadataName.RetryAfter, out var retry))
                ctx.Response.Headers.RetryAfter = Math.Ceiling(retry.TotalSeconds).ToString(System.Globalization.CultureInfo.InvariantCulture);
            await ctx.Response.WriteAsJsonAsync(new { code = "RATE_LIMITED", message = "Muitas solicitações nesta demonstração. Aguarde a renovação do limite." }, ctx.RequestAborted);
        });
    }
}
