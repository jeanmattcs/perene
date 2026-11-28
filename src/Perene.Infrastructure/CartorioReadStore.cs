using System.Text.Json;
using Npgsql;
using Perene.Domain;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;

public sealed record ActSummary(Guid Id, string Kind, Guid ResourceId, Guid? ClaimId, long AuditSequence, string State, DateTime At);
public sealed record ActDetail(ActSummary Summary, string Payload, string Signature, string Digest, string PublicKey, bool Verified, bool AuditMatches);
public sealed record ContactAttemptView(Guid ClaimId, string Channel, string Outcome, DateTime At);
public static class CartorioReadStore
{
    // A single permission predicate is shared by list and detail. No public session payload.
    private const string ActQuery = """
        SELECT d.id,d.kind,d.resource_id,d.claim_id,d.audit_seq,
          CASE WHEN d.kind='INSTRUCTION_PUBLISHED' THEN CASE WHEN i.active THEN 'CURRENT' ELSE 'SUPERSEDED' END
               WHEN d.kind='EVENT_REPORTED' THEN CASE WHEN k.revoked_at IS NULL THEN 'RECORDED' ELSE 'REVOKED' END
               WHEN d.kind='SETTLEMENT_EXECUTED' THEN 'COMPLETED'
               ELSE 'HISTORICAL_OPINION' END,
          e.occurred_at,d.payload,d.signature,d.digest,d.public_key,e.hash,e.canonical_text,e.facts_text,
          di.public_key
        FROM document_act d JOIN audit_event e ON e.workspace_id=d.workspace_id AND e.seq=d.audit_seq
        JOIN document_issuer di ON di.workspace_id=d.workspace_id
        LEFT JOIN instruction i ON i.workspace_id=d.workspace_id AND i.id=d.resource_id AND d.kind='INSTRUCTION_PUBLISHED'
        LEFT JOIN succession_case k ON k.workspace_id=d.workspace_id AND k.id=d.resource_id AND d.kind='EVENT_REPORTED'
        LEFT JOIN claim cl ON cl.workspace_id=d.workspace_id AND cl.id=d.claim_id
        WHERE d.workspace_id=@w AND (@id IS NULL OR d.id=@id) AND (
          @role IN ('HOLDER','OPERATOR','ADVISOR') OR
          (@role='BENEFICIARY' AND cl.beneficiary_id=@actor AND cl.state<>'INVITED') OR
          (@role='REPRESENTATIVE' AND cl.state<>'INVITED' AND
             @actor=(SELECT r.representative_id FROM representation r WHERE r.workspace_id=d.workspace_id AND r.claim_id=d.claim_id ORDER BY r.version DESC LIMIT 1)))
        ORDER BY d.audit_seq DESC LIMIT 100
        """;

    public static async Task<IReadOnlyList<ActSummary>> Acts(NpgsqlConnection c, NpgsqlTransaction tx, ActorSession a, CancellationToken ct)
    {
        var rows = new List<ActSummary>();
        await using var cmd = Cmd(c, tx, ActQuery, ("w", a.Workspace), ("id", DBNull.Value), ("role", a.Role), ("actor", a.Actor));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
            rows.Add(Summary(r));
        return rows;
    }

    public static async Task<ActDetail?> Act(NpgsqlConnection c, NpgsqlTransaction tx, ActorSession a, Guid id, CancellationToken ct)
    {
        await using var cmd = Cmd(c, tx, ActQuery, ("w", a.Workspace), ("id", id), ("role", a.Role), ("actor", a.Actor));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        if (!await r.ReadAsync(ct))
            return null;
        var payload = r.GetString(7);
        var signature = r.GetString(8);
        var digest = r.GetString(9);
        var pub = r.GetString(10);
        bool verified = pub == r.GetString(14) && DocumentActStore.Verify(payload, signature, digest, pub);
        bool matches = false;
        try
        {
            using var doc = JsonDocument.Parse(payload);
            using var auditDoc = JsonDocument.Parse(r.GetString(12));
            var root = doc.RootElement;
            matches = root.GetProperty("auditHash").GetString() == r.GetString(11)
                && root.GetProperty("auditCanonical").GetString() == r.GetString(12)
                && root.GetProperty("auditFacts").GetString() == r.GetString(13)
                && AuditHash.Digest(r.GetString(12)) == r.GetString(11)
                && AuditHash.Digest(r.GetString(13)) == auditDoc.RootElement.GetProperty("factsDigest").GetString();
        }
        catch (Exception e) when (e is JsonException or KeyNotFoundException or InvalidOperationException) { }
        return new(Summary(r), payload, signature, digest, pub, verified, matches);
    }

    public static async Task<IReadOnlyList<ContactAttemptView>> Contacts(NpgsqlConnection c, NpgsqlTransaction tx, ActorSession a, CancellationToken ct)
    {
        var rows = new List<ContactAttemptView>();
        if (a.Role is not ("HOLDER" or "OPERATOR" or "ADVISOR"))
            return rows;
        await using var cmd = Cmd(c, tx, "SELECT claim_id,channel,outcome,attempted_at FROM contact_attempt WHERE workspace_id=@w ORDER BY attempted_at DESC,id DESC LIMIT 100", ("w", a.Workspace));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
            rows.Add(new(r.GetGuid(0), r.GetString(1), r.GetString(2), r.GetDateTime(3)));
        return rows;
    }

    private static ActSummary Summary(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetString(1), r.GetGuid(2), r.IsDBNull(3) ? null : r.GetGuid(3), r.GetInt64(4), r.GetString(5), r.GetDateTime(6));
}
