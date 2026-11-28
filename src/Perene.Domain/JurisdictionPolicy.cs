using System.Text.Json;
using System.Text.Json.Serialization;

namespace Perene.Domain;
public sealed record PolicyConfig(string Code, int Version, DateOnly EffectiveFrom, string[] RequiredEvidence, string MinorMode, bool DirectReceiptAllowed, int ContestDays, string[] AllowedActions, string[] RuleRefs);
public sealed record PolicyDecision(string Outcome, string[] Reasons, string[] MissingEvidence, string[] AllowedActions, string RequiredDestination, int ContestDays, string[] PolicyRefs);
public static class JurisdictionPolicy
{
    static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow
    };
    static readonly HashSet<string> Kinds = ["DEATH", "IDENTITY", "DOCUMENT", "RESIDENCE", "REPRESENTATION", "SUPERVISED_ACCOUNT"];
    static readonly HashSet<string> Actions = ["PORTABILITY", "REDEMPTION"];
    public static PolicyConfig Parse(string text)
    {
        using var doc = JsonDocument.Parse(text);
        var fields = new[]
        {
            "code",
            "version",
            "effectiveFrom",
            "requiredEvidence",
            "minorMode",
            "directReceiptAllowed",
            "contestDays",
            "allowedActions",
            "ruleRefs"
        };
        if (doc.RootElement.ValueKind != JsonValueKind.Object || !fields.Order().SequenceEqual(doc.RootElement.EnumerateObject().Select(p => p.Name).Order()))
            throw new RuleViolation("POLICY_INVALID", "Configuração jurisdicional incompleta.");
        var p = JsonSerializer.Deserialize<PolicyConfig>(text, Json) ?? throw new RuleViolation("POLICY_INVALID", "Configuração inválida.");
        if (p.Code is null || p.Code.Length != 3 || p.Code.Any(c => c is < 'A' or > 'Z') || p.Version < 1 || p.ContestDays is < 0 or > 365 || p.RequiredEvidence is null || p.AllowedActions is null || p.RuleRefs is null || p.RuleRefs.Length == 0 || p.RuleRefs.Any(string.IsNullOrWhiteSpace) || p.RequiredEvidence.Distinct().Count() != p.RequiredEvidence.Length || p.RequiredEvidence.Any(e => !Kinds.Contains(e)) || p.AllowedActions.Distinct().Count() != p.AllowedActions.Length || p.AllowedActions.Any(a => !Actions.Contains(a)) || p.MinorMode is not ("representative" or "supervised" or "deny"))
            throw new RuleViolation("POLICY_INVALID", "Configuração jurisdicional inválida.");
        return p;
    }

    public static PolicyDecision Evaluate(string structure, string beneficiary, DateOnly birth, DateOnly eventDate, IReadOnlyCollection<PolicyConfig> policies, IReadOnlySet<string> approved, bool claimed, DateOnly? policyAsOf = null)
    {
        var selected = new[]
        {
            structure,
            beneficiary
        }.Distinct(StringComparer.Ordinal).Select(code => policies.Where(p => p.Code == code && p.EffectiveFrom <= (policyAsOf ?? eventDate)).OrderByDescending(p => p.EffectiveFrom).ThenByDescending(p => p.Version).FirstOrDefault()).ToArray();
        if (selected.Any(p => p is null))
            return new("REVIEW_REQUIRED", ["UNKNOWN_JURISDICTION"], [], [], "NONE", 0, selected.OfType<PolicyConfig>().Select(p => $"{p.Code}:v{p.Version}").ToArray());
        var active = selected.OfType<PolicyConfig>().ToArray();
        var refs = active.SelectMany(p => p.RuleRefs.Select(r => $"{p.Code}:v{p.Version}:{r}")).Order(StringComparer.Ordinal).ToArray();
        var days = active.Max(p => p.ContestDays);
        var required = active.SelectMany(p => p.RequiredEvidence).Concat(new[] { "DEATH", "IDENTITY", "DOCUMENT" }).ToHashSet(StringComparer.Ordinal);
        var reasons = new List<string>();
        var allowed = Actions.Where(a => active.All(p => p.AllowedActions.Contains(a))).Order(StringComparer.Ordinal).ToArray();
        if (birth > eventDate)
            return new("REVIEW_REQUIRED", ["INVALID_BIRTH_DATE"], [], [], "NONE", days, refs);
        var minor = birth.AddYears(18) > eventDate;
        var destination = "DIRECT";
        if (active.Any(p => !p.DirectReceiptAllowed) || allowed.Length == 0 || minor && active.Any(p => p.MinorMode == "deny"))
            return new("DENIED", ["DIRECT_RECEIPT_DENIED"], [], [], "NONE", days, refs);
        if (minor)
        {
            required.Add("REPRESENTATION");
            destination = "REPRESENTATIVE";
            if (active.Any(p => p.MinorMode == "supervised"))
            {
                required.Add("SUPERVISED_ACCOUNT");
                destination = "SUPERVISED";
                reasons.Add("MINOR_DIRECT_RECEIPT_DENIED");
            }
        }

        var missing = required.Where(x => !approved.Contains(x)).Order(StringComparer.Ordinal).ToArray();
        if (!claimed)
            reasons.Add("CLAIM_REQUIRED");
        if (missing.Length > 0)
            reasons.Add("EVIDENCE_REQUIRED");
        if (!claimed || missing.Length > 0)
            return new("REVIEW_REQUIRED", reasons.ToArray(), missing, [], destination, days, refs);
        reasons.Add("CONDITIONS_MET");
        return new("ELIGIBLE", reasons.ToArray(), [], allowed, destination, days, refs);
    }
}
