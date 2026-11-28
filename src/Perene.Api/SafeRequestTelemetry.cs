using System.Diagnostics;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Logging;

internal static class SafeRequestTelemetry
{
    private const string Category = "Perene.RequestTelemetry";

    public static void Configure(WebApplicationBuilder builder)
    {
        // Framework request/exception logs can include raw URLs and SQL errors.
        // Apply this allowlist after configuration binding.
        builder.Services.PostConfigure<LoggerFilterOptions>(options =>
        {
            options.Rules.Clear();
            options.MinLevel = LogLevel.None;
            options.Rules.Add(new LoggerFilterRule(null, Category, LogLevel.Information, null));
            options.Rules.Add(new LoggerFilterRule(null, "Microsoft.Hosting.Lifetime", LogLevel.Information, null));
        });
    }

    public static void UseSafeRequestTelemetry(this WebApplication app)
    {
        var logger = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger(Category);
        app.Use(async (ctx, next) =>
        {
            var start = Stopwatch.GetTimestamp();
            var route = (ctx.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText ?? "unmatched";
            var method = ctx.Request.Method switch
            {
                "GET" => "GET", "HEAD" => "HEAD", "POST" => "POST",
                "PUT" => "PUT", "PATCH" => "PATCH", "DELETE" => "DELETE",
                "OPTIONS" => "OPTIONS", _ => "OTHER"
            };
            try
            {
                await next();
            }
            finally
            {
                logger.LogInformation("Request {Method} {Route} status={Status} durationMs={DurationMs} requestId={RequestId}",
                    method, route, ctx.Response.StatusCode, Math.Round(Stopwatch.GetElapsedTime(start).TotalMilliseconds, 2), ctx.TraceIdentifier);
            }
        });
    }

    public static void ReportException(HttpContext ctx, Exception? exception, int status)
    {
        // Never pass exception.Message, Data, stack trace or the object to sinks.
        var logger = ctx.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger(Category);
        logger.Log(status >= 500 ? LogLevel.Error : LogLevel.Warning,
            "Handled request exception status={Status} type={ExceptionType} requestId={RequestId}",
            status, exception?.GetType().Name ?? "Unknown", ctx.TraceIdentifier);
    }
}
