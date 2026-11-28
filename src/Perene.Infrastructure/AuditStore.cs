using System.Text.Json;
using Npgsql;
using Perene.Domain;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;
public static class AuditStore
{
    public sealed record AppendResult(long Sequence, string Hash);
    // Caller must hold the workspace lock within the same transaction.
    public static async Task<AppendResult> Append(NpgsqlConnection c, NpgsqlTransaction tx, Guid workspace, Guid actor, string action, Guid resource, object payload, CancellationToken ct)
    {
        long seq;
        string prev;
        await using (var cmd = Cmd(c, tx, "SELECT audit_seq,audit_head FROM workspace WHERE id=@w", ("w", workspace)))
        await using (var r = await cmd.ExecuteReaderAsync(ct))
        {
            if (!await r.ReadAsync(ct))
                throw new InvalidOperationException("Workspace missing");
            seq = checked(r.GetInt64(0) + 1);
            prev = r.GetString(1);
        }

        var now = DateTimeOffset.UtcNow;
        var facts = JsonSerializer.Serialize(payload);
        var canonical = AuditHash.Canonical(workspace, seq, prev, actor, action, resource, now, AuditHash.Digest(facts));
        var hash = AuditHash.Digest(canonical);
        await Exec(c, tx, "INSERT INTO audit_event(workspace_id,seq,actor_id,action,resource_id,occurred_at,canonical_text,previous_hash,hash,facts_text) VALUES(@w,@s,@a,@act,@r,@at,@c,@prev,@h,@f)", ct, ("w", workspace), ("s", seq), ("a", actor), ("act", action), ("r", resource), ("at", now), ("c", canonical), ("prev", prev), ("h", hash), ("f", facts));
        await Exec(c, tx, "UPDATE workspace SET audit_seq=@s,audit_head=@h WHERE id=@w", ct, ("s", seq), ("h", hash), ("w", workspace));
        return new(seq, hash);
    }
}
