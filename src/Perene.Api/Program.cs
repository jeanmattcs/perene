using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;
using Perene.Domain;

var builder = WebApplication.CreateBuilder(args);
SafeRequestTelemetry.Configure(builder);
var connection = builder.Configuration.GetConnectionString("Perene") ?? throw new InvalidOperationException("ConnectionStrings__Perene is required.");
builder.Services.AddSingleton(_ => NpgsqlDataSource.Create(connection));
builder.Services.Configure<RouteHandlerOptions>(o => o.ThrowOnBadRequest = false);
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 32 * 1024);
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.OnRejected = async (context, ct) =>
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retry))
            context.HttpContext.Response.Headers.RetryAfter = Math.Ceiling(retry.TotalSeconds).ToString(System.Globalization.CultureInfo.InvariantCulture);
        await context.HttpContext.Response.WriteAsJsonAsync(new { code = "RATE_LIMITED", message = "Muitas solicitações. Aguarde a renovação do limite e tente novamente." }, ct);
    };
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx => RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ => new FixedWindowRateLimiterOptions { PermitLimit = 600, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    o.AddPolicy("new-session", ctx => RateLimitPartition.GetTokenBucketLimiter(ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ => new TokenBucketRateLimiterOptions { TokenLimit = 12, TokensPerPeriod = 1, ReplenishmentPeriod = TimeSpan.FromMinutes(1), AutoReplenishment = true, QueueLimit = 0 }));
});
var trustedProxy = builder.Configuration["ReverseProxy:TrustedIp"];
if (!string.IsNullOrWhiteSpace(trustedProxy))
{
    if (!System.Net.IPAddress.TryParse(trustedProxy, out var proxyIp))
        throw new InvalidOperationException("ReverseProxy:TrustedIp must be an IP address.");
    builder.Services.Configure<Microsoft.AspNetCore.Builder.ForwardedHeadersOptions>(o =>
    {
        o.ForwardedHeaders = Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedFor | Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedProto;
        o.ForwardLimit = 1;
        o.KnownProxies.Clear();
        o.KnownIPNetworks.Clear();
        o.KnownProxies.Add(proxyIp);
    });
}

// Render terminates TLS before Kestrel. Only the explicitly configured public
// origin is authoritative; do not accept client-supplied forwarding headers.
var publicOrigin = builder.Configuration["Perene:PublicOrigin"];
Uri? publicUri = null;
if (!string.IsNullOrWhiteSpace(publicOrigin) &&
    (!Uri.TryCreate(publicOrigin, UriKind.Absolute, out publicUri) || publicUri.Scheme != "https" ||
     publicUri.PathAndQuery != "/" || publicUri.Fragment.Length != 0 || publicUri.UserInfo.Length != 0))
    throw new InvalidOperationException("Perene:PublicOrigin must be an HTTPS origin.");
var app = builder.Build();
if (publicUri is not null)
    app.Use(async (ctx, next) =>
    {
        if (string.Equals(ctx.Request.Host.Value, publicUri.Authority, StringComparison.OrdinalIgnoreCase))
            ctx.Request.Scheme = "https";
        await next();
    });
if (!string.IsNullOrWhiteSpace(trustedProxy))
    app.UseForwardedHeaders();
if (!app.Environment.IsDevelopment())
    app.UseHsts();
app.UseRouting();
app.UseSafeRequestTelemetry();
app.UseExceptionHandler(error => error.Run(async ctx =>
{
    var ex = ctx.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;
    var status = ex is BadHttpRequestException bad && bad.StatusCode is 400 or 413 or 415 ? bad.StatusCode : 500;
    SafeRequestTelemetry.ReportException(ctx, ex, status);
    ctx.Response.StatusCode = status;
    await ctx.Response.WriteAsJsonAsync(new { code = status == 500 ? "INTERNAL_ERROR" : "INVALID_REQUEST", message = status == 500 ? "Não foi possível concluir a operação." : "Requisição inválida.", requestId = ctx.TraceIdentifier });
}));
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'";
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["Referrer-Policy"] = "no-referrer";
    ctx.Response.Headers["X-Frame-Options"] = "DENY";
    if (ctx.Request.Path.StartsWithSegments("/api"))
    {
        ctx.Response.Headers.CacheControl = "no-store";
        if (!HttpMethods.IsGet(ctx.Request.Method) && !HttpMethods.IsHead(ctx.Request.Method))
        {
            var origin = ctx.Request.Headers.Origin.ToString();
            if (ctx.Request.Headers["Sec-Fetch-Site"] == "cross-site" || (origin.Length > 0 && !string.Equals(origin, $"{ctx.Request.Scheme}://{ctx.Request.Host}", StringComparison.OrdinalIgnoreCase)))
            {
                ctx.Response.StatusCode = 403;
                await ctx.Response.WriteAsJsonAsync(new { code = "ORIGIN_DENIED", message = "Origem não autorizada." });
                return;
            }
        }
    }

    await next();
});
app.UseRateLimiter();
app.UseDemoFairUse();
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapGet("/livez", () => Results.Ok(new { status = "ok" }));
app.MapGet("/healthz", async Task<IResult> (NpgsqlDataSource db, CancellationToken ct) =>
    await Perene.Infrastructure.ServiceReadiness.Check(db, ct)
        ? Results.Ok(new { status = "ok" })
        : Results.StatusCode(503));
var api = app.MapGroup("/api/v1");
RegistryEndpoints.Map(api, app.Environment.IsDevelopment());
SuccessionEndpoints.Map(api, app.Environment.IsDevelopment());
PreflightEndpoints.Map(api);
DocumentEndpoints.Map(api);
CartorioEndpoints.Map(api);
PdfVerificationEndpoints.Map(api);
app.MapFallback(async ctx =>
{
    if (ctx.Request.Path.StartsWithSegments("/api") || !HttpMethods.IsGet(ctx.Request.Method))
    {
        ctx.Response.StatusCode = 404;
        return;
    }

    var index = Path.Combine(app.Environment.WebRootPath ?? Path.Combine(app.Environment.ContentRootPath, "wwwroot"), "index.html");
    if (!File.Exists(index))
    {
        ctx.Response.StatusCode = 404;
        await ctx.Response.WriteAsync("Frontend ainda não compilado.");
        return;
    }

    ctx.Response.ContentType = "text/html; charset=utf-8";
    ctx.Response.Headers.CacheControl = "no-store";
    await ctx.Response.SendFileAsync(index);
});
app.Run();
