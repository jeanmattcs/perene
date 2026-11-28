namespace Perene.Domain;

public sealed record DocumentContext(Guid CaseId, Guid? ClaimId, string Kind, Guid SubjectId, string Name,
    DateOnly? Birth, string? Jurisdiction, DateOnly EventDate, Guid? RepresentationId, Guid? RepresentativeId);
public sealed record DocumentContent(int Version, string Issuer, Guid Registration, Guid CaseId, Guid? ClaimId,
    string Kind, Guid SubjectId, string? Name, DateOnly? Birth, string? Jurisdiction, DateOnly? EventDate,
    Guid? RepresentationId, Guid? RepresentativeId, string? Destination);
public static class DocumentRules
{
    public const string Issuer = "PERENE-DEMO-ISSUER-V1";
    public static string[] Validate(DocumentContent d, DocumentContext c)
    {
        var errors = new List<string>();
        if (d.Version != 1 || d.Issuer != Issuer)
            errors.Add("ISSUER_INVALID");
        if (d.Registration == Guid.Empty || string.IsNullOrWhiteSpace(d.Name))
            errors.Add("REQUIRED_FIELD_MISSING");
        if (d.CaseId != c.CaseId || d.ClaimId != c.ClaimId || d.Kind != c.Kind)
            errors.Add("CASE_OR_KIND_MISMATCH");
        if (d.SubjectId != c.SubjectId || d.Name != c.Name)
            errors.Add("SUBJECT_MISMATCH");
        if (c.Kind == "DEATH" && d.EventDate != c.EventDate)
            errors.Add("EVENT_DATE_MISMATCH");
        if (c.Kind is "IDENTITY" or "DOCUMENT" or "RESIDENCE" && (d.Birth is null || d.Birth != c.Birth))
            errors.Add("BIRTH_DATE_MISMATCH");
        if (c.Kind == "RESIDENCE" && (string.IsNullOrEmpty(d.Jurisdiction) || d.Jurisdiction != c.Jurisdiction))
            errors.Add("JURISDICTION_MISMATCH");
        if (c.Kind is "REPRESENTATION" or "SUPERVISED_ACCOUNT")
        {
            if (c.RepresentationId is null || c.RepresentativeId is null || d.RepresentationId != c.RepresentationId ||
                d.RepresentativeId != c.RepresentativeId)
                errors.Add("REPRESENTATION_MISMATCH");
            if (c.Kind == "SUPERVISED_ACCOUNT" && d.Destination != "SUPERVISED:" + c.RepresentationId?.ToString("D"))
                errors.Add("DESTINATION_MISMATCH");
        }
        return errors.ToArray();
    }
}
