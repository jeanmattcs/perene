using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Perene.Domain;

namespace Perene.Infrastructure;

// Simulated issuer, isolated per demo workspace; not a real-world trust authority.
public static class DemoDocumentIssuer
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    public sealed record SignedDocument(string Payload, string Signature, string Digest, string[] Errors, string PublicKey);
    public static SignedDocument Issue(DocumentContext c, Guid registration, string fixture, ECDsa key)
    {
        var d = new DocumentContent(1, DocumentRules.Issuer, registration, c.CaseId, c.ClaimId,
            c.Kind, c.SubjectId, c.Name, c.Birth, c.Jurisdiction, c.Kind == "DEATH" ? c.EventDate : null,
            c.RepresentationId, c.RepresentativeId,
            c.Kind == "SUPERVISED_ACCOUNT" ? "SUPERVISED:" + c.RepresentationId?.ToString("D") : null);
        if (fixture == "INCOMPLETE_FIXTURE")
            d = d with
            {
                Name = null
            };
        if (fixture == "WRONG_SUBJECT_FIXTURE")
            d = d with
            {
                SubjectId = Guid.Empty,
                Name = "Pessoa ficticia diferente"
            };
        var payload = JsonSerializer.Serialize(d, Json);
        // Signing key is supplied by the workspace issuer store.
        var signature = Convert.ToBase64String(key.SignData(Encoding.UTF8.GetBytes(payload), HashAlgorithmName.SHA256));
        if (fixture == "TAMPERED_FIXTURE")
            payload = JsonSerializer.Serialize(d with
            {
                Registration = Guid.Empty
            }, Json);
        var publicKey = Convert.ToBase64String(key.ExportSubjectPublicKeyInfo());
        return new(payload, signature, AuditHash.Digest(payload), Verify(payload, signature, c, publicKey, registration), publicKey);
    }

    public static string[] Verify(string payload, string signature, DocumentContext context, string publicKey, Guid registration)
    {
        try
        {
            using var key = ECDsa.Create();
            key.ImportSubjectPublicKeyInfo(Convert.FromBase64String(publicKey), out _);
            var errors = new List<string>();
            if (!key.VerifyData(Encoding.UTF8.GetBytes(payload), Convert.FromBase64String(signature), HashAlgorithmName.SHA256))
                errors.Add("SIGNATURE_INVALID");
            var d = JsonSerializer.Deserialize<DocumentContent>(payload, Json);
            if (d is null)
                return ["DOCUMENT_INVALID"];
            if (d.Registration != registration)
                errors.Add("REGISTRATION_MISMATCH");
            errors.AddRange(DocumentRules.Validate(d, context));
            return errors.ToArray();
        }
        catch (Exception e) when (e is JsonException or FormatException or CryptographicException)
        {
            return ["DOCUMENT_INVALID"];
        }
    }
}
