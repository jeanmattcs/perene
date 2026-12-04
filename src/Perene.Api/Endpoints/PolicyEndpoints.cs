using Perene.Application;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Npgsql;
using Perene.Domain;

internal static partial class SuccessionEndpoints
{
    record OpinionInput(long ExpectedVersion);
    static readonly JsonSerializerOptions PolicyJson = new(JsonSerializerDefaults.Web);
    static async Task<IResult> IssueOpinions(Guid id, OpinionInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "OPERATOR")
            return Err(403, "FORBIDDEN", "Somente o operador emite pareceres.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        if (await IsFullySettled(c, tx, a.Workspace, id, ct))
            return Err(409, "CASE_CLOSED", "Caso encerrado.");
        if (await IsRevoked(c, tx, a.Workspace, id, ct))
            return Err(409, "CASE_REVOKED", "Caso revogado.");
        await Exec(c, tx, "SELECT public.perene_lock_policy_catalog()", ct);
        if (k.Version != input.ExpectedVersion)
            return Err(409, "VERSION_CONFLICT", "O caso mudou. Recarregue antes de avaliar.");
        var votes = await Votes(c, tx, a.Workspace, k, ct);
        if (votes.No > 0)
            return Err(409, "CASE_CONTESTED", "Uma contestação mantém o caso em revisão.");
        if (votes.Yes < 2 || await Latest(c, tx, a.Workspace, id, null, "DEATH", ct) != "APPROVED")
            return Err(422, "SHARED_EVIDENCE_REQUIRED", "Confirme o evento e obtenha dois votos distintos.");
        DateOnly eventDate;
        await using (var cmd = Cmd(c, tx, "SELECT event_date FROM succession_case WHERE workspace_id=@w AND id=@k", ("w", a.Workspace), ("k", id)))
        await using (var rd = await cmd.ExecuteReaderAsync(ct))
        {
            await rd.ReadAsync(ct);
            eventDate = rd.GetFieldValue<DateOnly>(0);
        }

        var policyAsOf = DateOnly.FromDateTime((await Now(c, tx, a.Workspace, ct)).UtcDateTime);
        var configs = new List<PolicyConfig>();
        var raw = new List<string>();
        await using (var cmd = Cmd(c, tx, "SELECT config_json FROM policy_version WHERE effective_from<=@date ORDER BY code,version", ("date", policyAsOf)))
        await using (var rd = await cmd.ExecuteReaderAsync(ct))
        {
            while (await rd.ReadAsync(ct))
            {
                var text = rd.GetString(0);
                raw.Add(text);
                configs.Add(JurisdictionPolicy.Parse(text));
            }
        }

        var policyDigest = AuditHash.Digest(JsonSerializer.Serialize(raw));
        var facts = new List<(Guid Claim, Guid Beneficiary, string State, long Revision, string Jurisdiction, DateOnly Birth)>();
        await using (var cmd = Cmd(c, tx, "SELECT cl.id,cl.beneficiary_id,cl.state,cl.identity_revision,b.jurisdiction,b.birth_date FROM claim cl JOIN actor b ON b.workspace_id=cl.workspace_id AND b.id=cl.beneficiary_id WHERE cl.workspace_id=@w AND cl.case_id=@k ORDER BY cl.id", ("w", a.Workspace), ("k", id)))
        await using (var rd = await cmd.ExecuteReaderAsync(ct))
        {
            while (await rd.ReadAsync(ct))
                facts.Add((rd.GetGuid(0), rd.GetGuid(1), rd.GetString(2), rd.GetInt64(3), rd.GetString(4), rd.GetFieldValue<DateOnly>(5)));
        }

        var results = new List<object>();
        foreach (var f in facts.Where(f => f.State != "SETTLED"))
        {
            var approved = new HashSet<string>(StringComparer.Ordinal)
            {
                "DEATH"
            };
            var evidenceRefs = new List<Guid>();
            var evidenceAtDecision = new List<object>();
            var representation = await Representation(c, tx, a.Workspace, f.Claim, ct);
            await using (var cmd = Cmd(c, tx, "SELECT DISTINCT ON(e.kind) e.id,e.kind,CASE WHEN e.status='APPROVED' AND (e.submitted_by=e.reviewed_by OR e.issuer_public_key IS NULL OR cardinality(e.validation_codes)<>0) THEN 'PENDING' ELSE e.status END,e.submitted_by,e.document_digest,e.review_reason,r.seq,r.hash FROM evidence e LEFT JOIN LATERAL (SELECT seq,hash FROM audit_event WHERE workspace_id=e.workspace_id AND resource_id=e.id AND action='EVIDENCE_REVIEWED' ORDER BY seq DESC LIMIT 1) r ON true WHERE e.workspace_id=@w AND e.case_id=@k AND (e.claim_id=@cl OR e.claim_id IS NULL) ORDER BY e.kind,e.submitted_at DESC,e.id DESC", ("w", a.Workspace), ("k", id), ("cl", f.Claim)))
            await using (var rd = await cmd.ExecuteReaderAsync(ct))
            {
                while (await rd.ReadAsync(ct))
                {
                    evidenceRefs.Add(rd.GetGuid(0));
                    var kind = rd.GetString(1);
                    var accepted = rd.GetString(2) == "APPROVED" && (!(kind is "REPRESENTATION" or "SUPERVISED_ACCOUNT") || representation?.Representative == rd.GetGuid(3));
                    if (accepted) approved.Add(kind);
                    evidenceAtDecision.Add(new { id = rd.GetGuid(0), kind, status = rd.GetString(2), usedAsApproved = accepted,
                        digest = rd.IsDBNull(4) ? null : rd.GetString(4), reviewReason = rd.IsDBNull(5) ? null : rd.GetString(5),
                        reviewSequence = rd.IsDBNull(6) ? (long?)null : rd.GetInt64(6), reviewHash = rd.IsDBNull(7) ? null : rd.GetString(7) });
                }
            }

            var decision = JurisdictionPolicy.Evaluate("AST", f.Jurisdiction, f.Birth, eventDate, configs, approved, f.State != "INVITED", policyAsOf);
            var snapshot = new
            {
                caseId = id,
                claimId = f.Claim,
                structure = "AST",
                beneficiary = f.Jurisdiction,
                eventDate,
                birth = f.Birth,
                sharedRevision = k.Revision,
                identityRevision = f.Revision,
                approved = approved.Order(StringComparer.Ordinal).ToArray(),
                evidenceRefs,
                policyDigest,
                representationId = representation?.Representative is null ? (Guid? )null : representation.Id
            };
            var digest = AuditHash.Digest(JsonSerializer.Serialize(snapshot, PolicyJson));
            var result = JsonSerializer.Serialize(new { decision, facts = snapshot, policyAsOf, policyVersions = configs.Select(p => new { p.Code, p.Version, p.EffectiveFrom }).ToArray() }, PolicyJson);
            var oid = Guid.NewGuid();
            await Exec(c, tx, "INSERT INTO opinion(workspace_id,id,case_id,claim_id,shared_revision,identity_revision,outcome,input_digest,policy_digest,result_json,created_at,created_by) VALUES(@w,@id,@k,@cl,@sr,@ir,@o,@d,@pd,@j,clock_timestamp(),@a)", ct, ("w", a.Workspace), ("id", oid), ("k", id), ("cl", f.Claim), ("sr", k.Revision), ("ir", f.Revision), ("o", decision.Outcome), ("d", digest), ("pd", policyDigest), ("j", result), ("a", a.Actor));
            await DocumentActStore.Record(c, tx, a.Workspace, a.Actor, "OPINION_ISSUED", oid, f.Claim, new { caseId = id, claimId = f.Claim, decision, inputDigest = digest, policyDigest, basis = new { instructionId = k.Instruction, structure = "AST", jurisdiction = f.Jurisdiction, policyAsOf, confirmations = votes.Yes, evidence = evidenceAtDecision } }, ct);
            results.Add(new { id = oid, claimId = f.Claim, decision });
        }

        await Exec(c, tx, "UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=@k", ct, ("w", a.Workspace), ("k", id));
        await tx.CommitAsync(ct);
        return Results.Json(new { opinions = results }, statusCode: 201);
    }

    static async Task<IResult> ReadOpinions(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var a = await Session(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (a.Role == "GUARDIAN")
            return Err(403, "FORBIDDEN", "Pareceres individuais não são visíveis ao guardião.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        var votes = await Votes(c, tx, a.Workspace, k, ct);
        var representativeClaim = await ActiveRepresentativeClaim(c, tx, a, ct);
        if (a.Role == "REPRESENTATIVE" && representativeClaim is null)
            return Err(404, "NOT_FOUND", "Vínculo indisponível.");
        var policyDigest = await CurrentPolicyDigest(c, tx, a.Workspace, id, ct);
        var revoked = await IsRevoked(c, tx, a.Workspace, id, ct);
        var list = new List<object>();
        await using (var cmd = Cmd(c, tx, "SELECT DISTINCT ON(o.claim_id) o.id,o.claim_id,o.shared_revision,o.identity_revision,o.result_json,cl.identity_revision,cl.beneficiary_id,o.created_at,o.policy_digest,cl.state FROM opinion o JOIN claim cl ON cl.workspace_id=o.workspace_id AND cl.id=o.claim_id WHERE o.workspace_id=@w AND o.case_id=@k AND (@staff OR cl.beneficiary_id=@a OR cl.id=@rep) ORDER BY o.claim_id,o.created_at DESC,o.id DESC", ("w", a.Workspace), ("k", id), ("staff", a.Role is "OPERATOR" or "ADVISOR" or "HOLDER" or "FINANCIAL_AUTHORIZER"), ("a", a.Actor), ("rep", representativeClaim is Guid rc ? (object)rc : DBNull.Value)))
        await using (var rd = await cmd.ExecuteReaderAsync(ct))
        {
            while (await rd.ReadAsync(ct))
            {
                if (!ClaimVisibility.CanReadOpinion(a.Role, a.Actor, rd.GetGuid(6), rd.GetGuid(1), representativeClaim, rd.GetString(9))) continue;
                using var doc = JsonDocument.Parse(rd.GetString(4));
                var root = doc.RootElement;
                list.Add(new { id = rd.GetGuid(0), claimId = rd.GetGuid(1), beneficiaryId = rd.GetGuid(6), current = rd.GetInt64(2) == k.Revision && rd.GetInt64(3) == rd.GetInt64(5) && votes.No == 0 && !revoked && rd.GetString(8) == policyDigest, decision = root.GetProperty("decision").Clone(), structure = root.GetProperty("facts").GetProperty("structure").GetString(), jurisdiction = root.GetProperty("facts").GetProperty("beneficiary").GetString(), policyAsOf = root.GetProperty("policyAsOf").GetString(), policyVersions = root.GetProperty("policyVersions").Clone(), createdAt = rd.GetDateTime(7) });
            }
        }

        await tx.CommitAsync(ct);
        return Results.Ok(new { opinions = list });
    }
}
