using Perene.Domain;

namespace Perene.Application;
public static class CaseProgress
{
    public static string Project(bool revoked, int total, int settled, string? death, int confirmations, int contests, bool anyVerified, bool anyWindow, bool anyReady)
    {
        if (revoked)
            return "REVOKED";
        if (total > 0 && settled == total)
            return "SETTLED";
        if (contests > 0)
            return "ON_HOLD";
        if (settled > 0)
            return "PARTIALLY_SETTLED";
        if (death is null)
            return "REPORTED";
        var baseState = SuccessionRules.CaseState(death == "APPROVED", confirmations, contests, anyVerified);
        return baseState == "POLICY_REVIEW" ? (anyReady ? "READY" : anyWindow ? "CONTEST_WINDOW" : baseState) : baseState;
    }
}
