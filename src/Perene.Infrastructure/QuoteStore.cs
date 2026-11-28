using Npgsql;
using Perene.Application;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;

/// <summary>Persistence of immutable quotes. Authorization and the caller's transaction remain outside the store.</summary>
public static class QuoteStore
{
    public static async Task<QuoteSnapshot?> Read(NpgsqlConnection c, NpgsqlTransaction tx, Guid workspace, Guid claim, Guid quote, CancellationToken ct)
    {
        const string sql = """
            SELECT approval_id,units,price_cents,gross_cents,fee_cents,net_cents,
                   expires_at,price_version,terms_code,terms_version
            FROM quote WHERE workspace_id=@w AND id=@q AND claim_id=@cl
              AND authorization_protocol=1 AND ordinal IS NOT NULL
            """;
        await using var command = Cmd(c, tx, sql, ("w", workspace), ("q", quote), ("cl", claim));
        await using var reader = await command.ExecuteReaderAsync(ct);
        return !await reader.ReadAsync(ct) ? null : new(reader.GetGuid(0), reader.GetInt64(1),
            reader.GetInt64(2), reader.GetInt64(3), reader.GetInt64(4), reader.GetInt64(5),
            new(reader.GetDateTime(6), TimeSpan.Zero), reader.IsDBNull(7) ? null : reader.GetInt64(7),
            reader.IsDBNull(8) ? null : reader.GetString(8), reader.IsDBNull(9) ? null : reader.GetInt32(9));
    }

    public static async Task<Guid?> Latest(NpgsqlConnection c, NpgsqlTransaction tx, Guid workspace, Guid claim, CancellationToken ct) =>
        (Guid?)await Scalar(c, tx,
            "SELECT id FROM quote WHERE workspace_id=@w AND claim_id=@cl AND authorization_protocol=1 AND ordinal IS NOT NULL ORDER BY ordinal DESC LIMIT 1",
            ct, ("w", workspace), ("cl", claim));
}
