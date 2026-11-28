using Npgsql;
using Perene.Domain;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;
public sealed record FinancialSnapshot(Guid PositionId, long Units, long Price, long PriceVersion, FinancialTerms Terms);
public static class FinancialStore
{
    public static async Task<FinancialSnapshot> Read(NpgsqlConnection c, NpgsqlTransaction tx, Guid w, Guid p, CancellationToken ct, bool lockPosition = true)
    {
        await using var cmd = Cmd(c, tx, "SELECT p.units,p.price_cents,v.version,t.code,t.version,t.lock_days,t.penalty_bps,p.acquired_on FROM position p JOIN product_terms t ON t.code=p.terms_code AND t.version=p.terms_version JOIN LATERAL (SELECT version,price_cents FROM price_version WHERE workspace_id=p.workspace_id AND position_id=p.id ORDER BY version DESC LIMIT 1) v ON v.price_cents=p.price_cents WHERE p.workspace_id=@w AND p.id=@p" + (lockPosition ? " FOR UPDATE OF p" : ""), ("w", w), ("p", p));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        if (!await r.ReadAsync(ct))
            throw new InvalidOperationException("Financial snapshot unavailable");
        return new(p, r.GetInt64(0), r.GetInt64(1), r.GetInt64(2), new(r.GetString(3), r.GetInt32(4), r.GetInt32(5), r.GetInt32(6), r.GetFieldValue<DateOnly>(7)));
    }
}
