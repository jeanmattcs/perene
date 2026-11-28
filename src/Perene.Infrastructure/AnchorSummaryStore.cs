using Npgsql;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;
public sealed record AnchorSummary(long Sequence, string Network, string RecordedStatus, DateTime CreatedAt);
public static class AnchorSummaryStore
{
    public static async Task<AnchorSummary?> Read(NpgsqlConnection connection, NpgsqlTransaction transaction, Guid workspace, CancellationToken ct)
    {
        await using var command = Cmd(connection, transaction, "SELECT seq,network,status,created_at FROM audit_anchor_summary WHERE workspace_id=@w ORDER BY seq DESC,created_at DESC LIMIT 1", ("w", workspace));
        await using var reader = await command.ExecuteReaderAsync(ct);
        return await reader.ReadAsync(ct) ? new(reader.GetInt64(0), reader.GetString(1), reader.GetString(2), reader.GetDateTime(3)) : null;
    }
}
