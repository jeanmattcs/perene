using System.Data;
using Npgsql;
using Perene.Domain;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;
public sealed record AuditEventView(long Seq, string Action, string Hash, string PreviousHash, DateTime OccurredAt, string ActorName, string ActorRole);
public sealed record AuditReadModel(bool Verified, long Sequence, string Head, IReadOnlyList<AuditEventView> Events, string VerificationStatus, AnchorSummary? Anchor);
/// <summary>Reads an authorized workspace snapshot. Caller supplies the session's workspace and transaction.</summary>
public static class AuditReadStore
{
    private const int EventLimit = 1000;
    public static async Task<AuditReadModel> Read(NpgsqlConnection connection, NpgsqlTransaction transaction, Guid workspace, CancellationToken ct)
    {
        var events = new List<AuditEventView>();
        var expected = AuditHash.Genesis;
        long sequence = 0;
        var valid = true;
        var limited = false;
        const string sql = """
            SELECT e.seq,e.action,e.canonical_text,e.previous_hash,e.hash,e.facts_text,
                   e.actor_id,e.resource_id,e.occurred_at,a.display_name,a.role
            FROM audit_event e
            JOIN actor a ON a.workspace_id=e.workspace_id AND a.id=e.actor_id
            WHERE e.workspace_id=@w ORDER BY e.seq LIMIT @limit
            """;
        await using (var command = Cmd(connection, transaction, sql, ("w", workspace), ("limit", EventLimit + 1)))
        await using (var reader = await command.ExecuteReaderAsync(ct))
        {
            while (await reader.ReadAsync(ct))
            {
                if (events.Count == EventLimit)
                {
                    limited = true;
                    valid = false;
                    break;
                }

                var n = reader.GetInt64(0);
                var action = reader.GetString(1);
                var previous = reader.GetString(3);
                var hash = reader.GetString(4);
                var occurred = reader.GetDateTime(8);
                var item = new AuditProofEvent(n, reader.GetString(2), reader.GetString(5), previous, hash);
                var metadata = new AuditEventMetadata(reader.GetGuid(6), action, reader.GetGuid(7), new DateTimeOffset(occurred, TimeSpan.Zero));
                valid &= AuditPrefixVerifier.ValidateEvent(workspace, sequence + 1, expected, item, metadata)is null;
                sequence = n;
                expected = hash;
                events.Add(new(n, action, hash, previous, occurred, reader.GetString(9), reader.GetString(10)));
            }
        }

        await using (var command = Cmd(connection, transaction, "SELECT audit_seq,audit_head FROM workspace WHERE id=@w", ("w", workspace)))
        await using (var reader = await command.ExecuteReaderAsync(ct))
        {
            valid &= await reader.ReadAsync(ct) && reader.GetInt64(0) == sequence && reader.GetString(1) == expected;
        }

        var anchor = await AnchorSummaryStore.Read(connection, transaction, workspace, ct);
        return new(valid, sequence, expected, events, limited ? "LIMIT_EXCEEDED" : valid ? "CONSISTENT_LOCAL" : "DIVERGENT", anchor);
    }
}
