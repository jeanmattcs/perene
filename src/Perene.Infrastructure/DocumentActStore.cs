using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Npgsql;
using Perene.Domain;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;

public static class DocumentActStore
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    // Record the business event and its signed representation atomically, under the existing workspace lock.
    public static async Task<AuditStore.AppendResult> Record(NpgsqlConnection c, NpgsqlTransaction tx, Guid w,
        Guid actor, string kind, Guid resource, Guid? claim, object facts, CancellationToken ct)
    {
        var audit = await AuditStore.Append(c, tx, w, actor, kind, resource, facts, ct);
        var id = Guid.NewGuid();
        string canonical, canonicalFacts;
        string name;
        await using (var cmd = Cmd(c, tx, "SELECT e.canonical_text,a.display_name,e.facts_text FROM audit_event e JOIN actor a ON a.workspace_id=e.workspace_id AND a.id=e.actor_id WHERE e.workspace_id=@w AND e.seq=@s", ("w", w), ("s", audit.Sequence)))
        await using (var r = await cmd.ExecuteReaderAsync(ct))
        {
            if (!await r.ReadAsync(ct))
                throw new InvalidOperationException("Audit event missing");
            canonical = r.GetString(0);
            name = r.GetString(1);
            canonicalFacts = r.GetString(2);
        }
        var people = new Dictionary<Guid, string>();
        if (kind == "INSTRUCTION_PUBLISHED")
        {
            await using var cmd = Cmd(c, tx, "SELECT a.id,a.display_name FROM actor a WHERE a.workspace_id=@w AND (EXISTS(SELECT 1 FROM allocation l WHERE l.workspace_id=a.workspace_id AND l.instruction_id=@i AND l.beneficiary_id=a.id) OR EXISTS(SELECT 1 FROM guardian_member g WHERE g.workspace_id=a.workspace_id AND g.instruction_id=@i AND g.actor_id=a.id)) ORDER BY a.id", ("w", w), ("i", resource));
            await using var r = await cmd.ExecuteReaderAsync(ct);
            while (await r.ReadAsync(ct))
                people.Add(r.GetGuid(0), r.GetString(1));
        }
        var subject = claim is Guid clId ? (string?)await Scalar(c, tx, "SELECT a.display_name FROM claim cl JOIN actor a ON a.workspace_id=cl.workspace_id AND a.id=cl.beneficiary_id WHERE cl.workspace_id=@w AND cl.id=@cl", ct, ("w", w), ("cl", clId)) : null;
        var payload = JsonSerializer.Serialize(new
        {
            version = 1,
            simulation = true,
            issuer = DocumentRules.Issuer,
            id,
            kind,
            resourceId = resource,
            actor,
            actorName = name,
            subject,
            people,
            auditSequence = audit.Sequence,
            auditHash = audit.Hash,
            auditCanonical = canonical,
            auditFacts = canonicalFacts,
            facts = JsonSerializer.Deserialize<JsonElement>(canonicalFacts)
        }, Json);
        using var key = await DocumentStore.SigningKey(c, tx, w, ct);
        var signature = Convert.ToBase64String(key.SignData(Encoding.UTF8.GetBytes(payload), HashAlgorithmName.SHA256));
        await Exec(c, tx, "INSERT INTO document_act(workspace_id,id,kind,resource_id,audit_seq,claim_id,payload,signature,digest,public_key) VALUES(@w,@id,@kind,@r,@s,@cl,@p,@sig,@digest,@pub)", ct,
            ("w", w), ("id", id), ("kind", kind), ("r", resource), ("s", audit.Sequence), ("cl", claim is Guid cl ? (object)cl : DBNull.Value),
            ("p", payload), ("sig", signature), ("digest", AuditHash.Digest(payload)), ("pub", Convert.ToBase64String(key.ExportSubjectPublicKeyInfo())));
        return audit;
    }

    public static bool Verify(string payload, string signature, string digest, string publicKey)
    {
        try
        {
            using var key = ECDsa.Create();
            key.ImportSubjectPublicKeyInfo(Convert.FromBase64String(publicKey), out _);
            return AuditHash.Digest(payload) == digest && key.VerifyData(Encoding.UTF8.GetBytes(payload), Convert.FromBase64String(signature), HashAlgorithmName.SHA256);
        }
        catch (Exception e) when (e is CryptographicException or FormatException) { return false; }
    }
}
