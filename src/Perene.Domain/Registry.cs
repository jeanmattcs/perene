using System.Numerics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Perene.Domain;
public sealed class RuleViolation(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}

public sealed record Allocation(Guid BeneficiaryId, int BasisPoints);
public sealed record ReservedAllocation(Guid BeneficiaryId, long Units);
public sealed record InstructionDraft(IReadOnlyList<Allocation> Allocations, IReadOnlyList<Guid> GuardianIds, string Text)
{
    public void Validate(IReadOnlySet<Guid> beneficiaries, IReadOnlySet<Guid> guardians, long units)
    {
        if (Allocations.Count is < 1 or > 20 || Allocations.Any(a => a is null || a.BasisPoints is < 1 or > 10000))
            throw new RuleViolation("ALLOCATION_INVALID", "Informe percentuais positivos.");
        if (Allocations.Select(a => a.BeneficiaryId).Distinct().Count() != Allocations.Count || Allocations.Any(a => !beneficiaries.Contains(a.BeneficiaryId)))
            throw new RuleViolation("BENEFICIARY_INVALID", "Use beneficiários distintos e autorizados.");
        if (Allocations.Sum(a => a.BasisPoints) != 10000)
            throw new RuleViolation("ALLOCATION_TOTAL", "A distribuição precisa totalizar 100%.");
        if (GuardianIds.Count != 3 || GuardianIds.Distinct().Count() != 3 || GuardianIds.Any(g => !guardians.Contains(g)))
            throw new RuleViolation("GUARDIAN_INVALID", "Selecione três pessoas de confiança distintas.");
        if (GuardianIds.Any(beneficiaries.Contains))
            throw new RuleViolation("ROLE_CONFLICT", "Uma pessoa não pode exercer os dois papéis.");
        if (Text.Length > 500)
            throw new RuleViolation("TEXT_TOO_LONG", "A instrução deve ter até 500 caracteres.");
        _ = Distribute(units, Allocations);
    }

    public static IReadOnlyList<ReservedAllocation> Distribute(long units, IReadOnlyList<Allocation> allocations)
    {
        if (units <= 0 || allocations.Count is < 1 or > 20 || allocations.Any(a => a is null || a.BasisPoints is < 1 or > 10000) || allocations.Sum(a => a.BasisPoints) != 10000 || allocations.Select(a => a.BeneficiaryId).Distinct().Count() != allocations.Count)
            throw new RuleViolation("ALLOCATION_INVALID", "Distribuição inválida.");
        var rows = allocations.Select(a =>
        {
            var p = (BigInteger)units * a.BasisPoints;
            return (a.BeneficiaryId, Units: (long)(p / 10000), Remainder: p % 10000);
        }).ToList();
        var bonus = rows.OrderByDescending(r => r.Remainder).ThenBy(r => r.BeneficiaryId.ToString("D"), StringComparer.Ordinal).Take(checked((int)(units - rows.Sum(r => r.Units)))).Select(r => r.BeneficiaryId).ToHashSet();
        var result = rows.Select(r => new ReservedAllocation(r.BeneficiaryId, checked(r.Units + (bonus.Contains(r.BeneficiaryId) ? 1 : 0)))).ToArray();
        if (result.Any(r => r.Units == 0))
            throw new RuleViolation("INSUFFICIENT_UNITS", "Não há cotas suficientes.");
        return result;
    }
}

public sealed record Redemption(long GrossCents, long FeeCents, long NetCents);
public static class Money
{
    public static Redemption Redeem(long units, long priceCents, int penaltyBps, bool beforeLockup)
    {
        if (units <= 0 || priceCents <= 0 || penaltyBps is < 0 or > 10000)
            throw new RuleViolation("MONEY_INVALID", "Dados monetários inválidos.");
        var gross = (BigInteger)units * priceCents;
        var fee = beforeLockup ? (gross * penaltyBps + 5000) / 10000 : BigInteger.Zero;
        if (gross > long.MaxValue)
            throw new RuleViolation("AMOUNT_OVERFLOW", "Valor fora do limite.");
        return new((long)gross, (long)fee, (long)(gross - fee));
    }
}

public static class AuditHash
{
    public const string Genesis = "0000000000000000000000000000000000000000000000000000000000000000";
    public static string Digest(string text) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));
    public static string Canonical(Guid workspace, long seq, string previous, Guid actor, string action, Guid resource, DateTimeOffset occurredAt, string factsDigest) => JsonSerializer.Serialize(new { version = 1, workspace = workspace.ToString("D"), seq, previous, actor = actor.ToString("D"), action, resource = resource.ToString("D"), occurredAt = occurredAt.ToUniversalTime().ToString("O", System.Globalization.CultureInfo.InvariantCulture), factsDigest });
}
