using System.Security.Cryptography;
using System.Text;

namespace Perene.Api;
internal static class HttpSupport
{
    public static IResult Error(HttpContext ctx, int status, string code, string message) => Results.Json(new { code, message, requestId = ctx.TraceIdentifier }, statusCode: status);
    public static IResult Err(int status, string code, string message) => Results.Json(new { code, message }, statusCode: status);
    public static bool SameSecret(string a, string b) => CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a), Encoding.UTF8.GetBytes(b));
}
