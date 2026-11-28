namespace Perene.Application;

/// <summary>Read-side access policy. Session and ownership are resolved by the server, never by the request body.</summary>
public static class ClaimVisibility
{
    public static bool IsCaseStaff(string role) => role is "HOLDER" or "OPERATOR" or "ADVISOR";
    public static bool IsFinancialStaff(string role) => role == "FINANCIAL_AUTHORIZER";

    public static bool CanReadClaim(string role, Guid actor, Guid beneficiary, Guid claim, Guid? representedClaim, string state)
        => IsCaseStaff(role)
            || (IsFinancialStaff(role) && state is "VERIFIED" or "SETTLED")
            || (role == "BENEFICIARY" && actor == beneficiary)
            || (role == "REPRESENTATIVE" && representedClaim == claim && state != "INVITED");

    public static bool CanReadOpinion(string role, Guid actor, Guid beneficiary, Guid claim, Guid? representedClaim, string state)
        => CanReadClaim(role, actor, beneficiary, claim, representedClaim, state)
            && (IsCaseStaff(role) || state != "INVITED");

    public static bool CanReadReservedUnits(string role, string state)
        => IsCaseStaff(role) || state is "VERIFIED" or "SETTLED";
}
