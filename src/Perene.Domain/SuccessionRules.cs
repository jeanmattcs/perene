namespace Perene.Domain;
public static class SuccessionRules
{
    public static string ClaimState(bool claimed, string? identity, string? document) => !claimed ? "INVITED" : identity == "APPROVED" && document == "APPROVED" ? "VERIFIED" : "CLAIMED";
    public static string CaseState(bool deathApproved, int confirmations, int contests, bool anyVerified)
    {
        if (contests > 0)
            return "ON_HOLD";
        if (!deathApproved)
            return "EVIDENCE_REVIEW";
        if (confirmations < 2)
            return "GUARDIAN_REVIEW";
        return anyVerified ? "POLICY_REVIEW" : "EVIDENCE_REVIEW";
    }

    public static void ValidateEvidence(string kind, string fixture)
    {
        if (kind is not ("DEATH" or "IDENTITY" or "DOCUMENT" or "RESIDENCE" or "REPRESENTATION" or "SUPERVISED_ACCOUNT") || fixture is not ("VALID_FIXTURE" or "INCOMPLETE_FIXTURE" or "TAMPERED_FIXTURE" or "WRONG_SUBJECT_FIXTURE"))
            throw new RuleViolation("FIXTURE_INVALID", "Use uma evidência fictícia disponível.");
    }
}
