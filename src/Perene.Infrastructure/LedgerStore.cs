using Npgsql;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;
public static class LedgerStore
{
    public static Task AddAccount(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, string code, string asset, long opening, CancellationToken ct) => Exec(c, tx, "INSERT INTO account(workspace_id,code,asset,opening_balance,balance) VALUES(@w,@c,@a,@b,@b) ON CONFLICT DO NOTHING", ct, ("w", w), ("c", code), ("a", asset), ("b", opening));
    public static async Task Seed(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, long units, long price, CancellationToken ct)
    {
        await AddAccount(c, tx, w, "HOLDER", "UNITS", units, ct);
        await AddAccount(c, tx, w, "RESERVE", "USD_CENTS", checked(units * price), ct);
        await AddAccount(c, tx, w, "REDEEMED", "UNITS", 0, ct);
        await AddAccount(c, tx, w, "FEES", "USD_CENTS", 0, ct);
    }
}
