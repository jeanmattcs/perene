namespace Perene.Domain;
public sealed record FinancialTerms(string Code, int Version, int LockDays, int PenaltyBps, DateOnly AcquiredOn)
{
    public Redemption Calculate(string action, long units, long price, DateOnly now) => action switch
    {
        "PORTABILITY" => new(0, 0, 0),
        "REDEMPTION" => Money.Redeem(units, price, PenaltyBps, now < AcquiredOn.AddDays(LockDays)),
        _ => throw new RuleViolation("ACTION_INVALID", "Saída inválida.")};
}
