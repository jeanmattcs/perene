using Npgsql;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;

public sealed record EvidenceDocument(Guid Id,string? Payload,string? Signature,string? Digest,string[]? ValidationCodes,
    string Status,string? ReviewReason,bool Current,DateTime? ReviewedAt,string? Reviewer,string? PublicKey,long? ReviewSequence,
    [property:System.Text.Json.Serialization.JsonIgnore] bool IssuerMatches)
{
    public bool Simulation => true;
    [System.Text.Json.Serialization.JsonIgnore]
    public bool SourceValid => IssuerMatches && Payload is not null && Signature is not null && Digest is not null && PublicKey is not null &&
        ValidationCodes is {Length:0} && DocumentActStore.Verify(Payload,Signature,Digest,PublicKey);
}

public static class EvidenceReadStore
{
    // Same predicate for source preview, PDF download and verification. No cross-session disclosure.
    public static async Task<EvidenceDocument?> Read(NpgsqlConnection c,NpgsqlTransaction tx,ActorSession a,Guid id,CancellationToken ct)
    {
        const string sql = """
            SELECT e.document_payload,e.document_signature,e.document_digest,e.validation_codes,e.status,e.review_reason,
              NOT EXISTS(SELECT 1 FROM evidence n WHERE n.workspace_id=e.workspace_id AND n.case_id=e.case_id
                AND n.claim_id IS NOT DISTINCT FROM e.claim_id AND n.kind=e.kind AND (n.submitted_at,n.id)>(e.submitted_at,e.id)),
              e.reviewed_at, reviewer.display_name,e.issuer_public_key,di.public_key,(SELECT max(seq) FROM audit_event WHERE workspace_id=e.workspace_id AND resource_id=e.id AND action='EVIDENCE_REVIEWED')
            FROM evidence e LEFT JOIN claim cl ON cl.workspace_id=e.workspace_id AND cl.id=e.claim_id
            LEFT JOIN actor reviewer ON reviewer.workspace_id=e.workspace_id AND reviewer.id=e.reviewed_by
            LEFT JOIN document_issuer di ON di.workspace_id=e.workspace_id
            WHERE e.workspace_id=@w AND e.id=@id AND (
               @role='OPERATOR' OR (@role='ADVISOR' AND e.kind='DEATH')
               OR (@role='BENEFICIARY' AND cl.beneficiary_id=@actor AND cl.state<>'INVITED')
               OR (@role='REPRESENTATIVE' AND cl.state<>'INVITED' AND e.submitted_by=@actor AND
                 @actor=(SELECT r.representative_id FROM representation r WHERE r.workspace_id=e.workspace_id AND r.claim_id=e.claim_id ORDER BY r.version DESC LIMIT 1)))
            """;
        await using var cmd=Cmd(c,tx,sql,("w",a.Workspace),("id",id),("role",a.Role),("actor",a.Actor));
        await using var r=await cmd.ExecuteReaderAsync(ct);
        if(!await r.ReadAsync(ct))return null;
        string? S(int i)=>r.IsDBNull(i)?null:r.GetString(i);
        return new(id,S(0),S(1),S(2),r.IsDBNull(3)?null:r.GetFieldValue<string[]>(3),r.GetString(4),S(5),r.GetBoolean(6),
            r.IsDBNull(7)?null:r.GetDateTime(7),S(8),S(9),r.IsDBNull(11)?null:r.GetInt64(11),S(9)!=null&&S(9)==S(10));
    }
}
