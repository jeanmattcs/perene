using Perene.Domain;

namespace Perene.Application;
public sealed record LedgerDelta(string Code, string Asset, long Delta);
public static class SettlementPlan
{
    public static IReadOnlyList<LedgerDelta> Build(string action, Guid beneficiary, long units, Redemption money, Guid? representationId = null)
    {
        if (units <= 0 || money.GrossCents < 0 || money.FeeCents < 0 || money.NetCents < 0 || checked(money.FeeCents + money.NetCents) != money.GrossCents)
            throw new RuleViolation("LEDGER_INVALID", "Valores de liquidação inválidos.");
        var dest = representationId is Guid rep ? "SUPERVISED:" + rep.ToString("D") : "BENEFICIARY:" + beneficiary.ToString("D");
        if (action == "PORTABILITY" && money.GrossCents != 0 || action == "REDEMPTION" && money.GrossCents <= 0 || action is not ("PORTABILITY" or "REDEMPTION"))
            throw new RuleViolation("LEDGER_INVALID", "Saída incompatível com valores.");
        var entries = new List<LedgerDelta>
        {
            new("HOLDER", "UNITS", -units),
            new(action == "PORTABILITY" ? dest : "REDEEMED", "UNITS", units)
        };
        if (action == "REDEMPTION")
        {
            entries.Add(new("RESERVE", "USD_CENTS", -money.GrossCents));
            if (money.NetCents > 0)
                entries.Add(new(dest, "USD_CENTS", money.NetCents));
            if (money.FeeCents > 0)
                entries.Add(new("FEES", "USD_CENTS", money.FeeCents));
        }

        if (entries.GroupBy(e => e.Asset).Any(g => g.Sum(e => e.Delta) != 0))
            throw new InvalidOperationException("Unbalanced batch");
        return entries.OrderBy(e => e.Asset, StringComparer.Ordinal).ThenBy(e => e.Code, StringComparer.Ordinal).ToArray();
    }
}
