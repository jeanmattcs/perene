using Npgsql;
using Perene.Domain;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;
public sealed record ActorSession(Guid Workspace, Guid Actor, string Role, string Csrf, string Scenario, Guid Position, DateTime Expires);
public static class SessionStore
{
    public static bool IsValidToken(string? token) => token is { Length: 64 } && token.All(c => c is >= 'a' and <= 'f' or >= '0' and <= '9');

    public static async Task<ActorSession?> Read(NpgsqlConnection c, NpgsqlTransaction? tx, string? token, CancellationToken ct)
    {
        if (!IsValidToken(token))
            return null;
        await using var cmd = Cmd(c, tx, "SELECT s.workspace_id,s.actor_id,a.role,s.csrf_token,w.scenario,p.id,s.expires_at FROM demo_session s JOIN actor a ON a.workspace_id=s.workspace_id AND a.id=s.actor_id JOIN workspace w ON w.id=s.workspace_id JOIN position p ON p.workspace_id=w.id WHERE s.token_hash=@h AND s.expires_at>clock_timestamp() AND w.expires_at>clock_timestamp()", ("h", AuditHash.Digest(token!)));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        return await r.ReadAsync(ct) ? new(r.GetGuid(0), r.GetGuid(1), r.GetString(2), r.GetString(3), r.GetString(4), r.GetGuid(5), r.GetDateTime(6)) : null;
    }

    // Every mutation serializes on its workspace and rechecks session after waiting.
    public static async Task<ActorSession?> Lock(NpgsqlConnection c, NpgsqlTransaction tx, string? token, CancellationToken ct)
    {
        var a = await Read(c, tx, token, ct);
        if (a is null || await Scalar(c, tx, "SELECT id FROM workspace WHERE id=@w AND expires_at>clock_timestamp() FOR UPDATE", ct, ("w", a.Workspace))is null)
            return null;
        return await Read(c, tx, token, ct);
    }
}
