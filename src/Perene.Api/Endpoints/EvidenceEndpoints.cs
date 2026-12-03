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
    static async Task<IResult> Invite(Guid id, InviteInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "OPERATOR")
            return Err(403, "FORBIDDEN", "Somente o operador envia convites.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        var claim = (await Claims(c, tx, a.Workspace, k.Id, ct)).SingleOrDefault(x => x.Id == input.ClaimId);
        if (claim is null)
            return Err(404, "NOT_FOUND", "Beneficiário não encontrado.");
        if (await IsRevoked(c, tx, a.Workspace, id, ct))
            return Err(409, "CASE_REVOKED", "Caso revogado.");
        if (claim.State != "INVITED")
            return Err(409, "ALREADY_CLAIMED", "Reivindicação já iniciada.");
        if (input.Channel is not ("PRIMARY" or "DEMO_INBOX"))
            return Err(422, "CHANNEL_INVALID", "Escolha um canal ficticio.");
        var contact = (string?)await Scalar(c, tx, "SELECT status FROM actor_contact WHERE workspace_id=@w AND actor_id=@b AND channel=@ch", ct, ("w", a.Workspace), ("b", claim.Beneficiary), ("ch", input.Channel));
        var attempt = Guid.NewGuid();
        if (contact != "CURRENT")
        {
            await Exec(c, tx, "INSERT INTO contact_attempt(workspace_id,id,claim_id,channel,outcome,actor_id) VALUES(@w,@id,@cl,@ch,'STALE_CONTACT',@a)", ct, ("w", a.Workspace), ("id", attempt), ("cl", claim.Id), ("ch", input.Channel), ("a", a.Actor));
            await Audit(c, tx, a, "CONTACT_ATTEMPT_FAILED", attempt, new { claimId = claim.Id, channel = input.Channel, reason = "STALE_CONTACT" }, ct);
            await tx.CommitAsync(ct);
            return Results.Json(new { sent = false, channel = input.Channel, reason = "STALE_CONTACT" }, statusCode: 201);
        }
        await Exec(c, tx, "UPDATE invitation SET revoked_at=now() WHERE workspace_id=@w AND claim_id=@cl AND used_at IS NULL AND revoked_at IS NULL", ct, ("w", a.Workspace), ("cl", claim.Id));
        var invitation = Guid.NewGuid();
        await Exec(c, tx, "INSERT INTO invitation(workspace_id,id,claim_id,expires_at) VALUES(@w,@id,@cl,now()+interval '4 hours')", ct, ("w", a.Workspace), ("id", invitation), ("cl", claim.Id));
        await Exec(c, tx, "INSERT INTO contact_attempt(workspace_id,id,claim_id,invitation_id,channel,outcome,actor_id) VALUES(@w,@id,@cl,@i,@ch,'DELIVERED',@a)", ct, ("w", a.Workspace), ("id", attempt), ("cl", claim.Id), ("i", invitation), ("ch", input.Channel), ("a", a.Actor));
        await Audit(c, tx, a, "INVITATION_SENT", claim.Id, new { claimId = claim.Id, channel = input.Channel, attemptId = attempt }, ct);
        await tx.CommitAsync(ct);
        return Results.Json(new { sent = true, channel = input.Channel }, statusCode: 201);
    }

    static async Task<IResult> Claim(ClaimInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "BENEFICIARY")
            return Err(403, "FORBIDDEN", "Somente o beneficiário convidado pode reivindicar.");
        var cl = await Scalar(c, tx, "SELECT cl.id FROM invitation i JOIN claim cl ON cl.workspace_id=i.workspace_id AND cl.id=i.claim_id WHERE i.workspace_id=@w AND i.id=@i AND cl.beneficiary_id=@a AND i.expires_at>now() AND i.revoked_at IS NULL AND i.used_at IS NULL AND cl.state='INVITED' AND NOT EXISTS(SELECT 1 FROM succession_case k WHERE k.workspace_id=cl.workspace_id AND k.id=cl.case_id AND k.revoked_at IS NOT NULL)", ct, ("w", a.Workspace), ("i", input.InvitationId), ("a", a.Actor));
        if (cl is not Guid claim)
            return Err(409, "INVITATION_INVALID", "Convite indisponível ou já utilizado.");
        await Exec(c, tx, "UPDATE invitation SET used_at=now() WHERE workspace_id=@w AND id=@i", ct, ("w", a.Workspace), ("i", input.InvitationId));
        await Exec(c, tx, "UPDATE claim SET state='CLAIMED',identity_revision=identity_revision+1 WHERE workspace_id=@w AND id=@cl", ct, ("w", a.Workspace), ("cl", claim));
        await Exec(c, tx, "UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=(SELECT case_id FROM claim WHERE workspace_id=@w AND id=@cl)", ct, ("w", a.Workspace), ("cl", claim));
        await Audit(c, tx, a, "CLAIM_STARTED", claim, new { claimId = claim }, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { claimId = claim, state = "CLAIMED" });
    }

    static async Task<IResult> Submit(Guid id, EvidenceInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a))
            return Err(403, "CSRF_DENIED", "Recarregue a sessão.");
        var k = await ReadCase(c, tx, a.Workspace, ct);
        if (k is null || k.Id != id)
            return Err(404, "NOT_FOUND", "Caso não encontrado.");
        if (await IsFullySettled(c, tx, a.Workspace, id, ct))
            return Err(409, "CASE_CLOSED", "Caso encerrado.");
        if (await IsRevoked(c, tx, a.Workspace, id, ct))
            return Err(409, "CASE_REVOKED", "Caso revogado.");
        try
        {
            SuccessionRules.ValidateEvidence(input.Kind, input.FixtureId);
        }
        catch (RuleViolation e)
        {
            return Err(422, e.Code, e.Message);
        }

        if (input.Kind == "DEATH")
        {
            if (input.ClaimId is not null || a.Role is not ("OPERATOR" or "ADVISOR"))
                return Err(403, "FORBIDDEN", "A prova do evento pertence ao caso.");
        }
        else
        {
            var cl = (await Claims(c, tx, a.Workspace, id, ct)).SingleOrDefault(x => x.Id == input.ClaimId);
            if (cl is null || cl.State is "INVITED" or "SETTLED")
                return Err(403, "FORBIDDEN", "Solicitação não disponível.");
            var special = input.Kind is "REPRESENTATION" or "SUPERVISED_ACCOUNT";
            if (special)
            {
                if (a.Role != "REPRESENTATIVE" || await ActiveRepresentativeClaim(c, tx, a, ct) != cl.Id)
                    return Err(403, "FORBIDDEN", "Somente representante vigente apresenta provas de representação e conta.");
            }
            else if (!(a.Role == "BENEFICIARY" && cl.Beneficiary == a.Actor) && !(a.Role == "REPRESENTATIVE" && await ActiveRepresentativeClaim(c, tx, a, ct) == cl.Id))
                return Err(403, "FORBIDDEN", "Somente parte vinculada apresenta provas individuais.");
        }

        // The workspace lock orders submissions. Transaction-start timestamps do not: a request
        // can begin earlier and acquire the lock later. Keep each evidence stream strictly ordered.
        var ev = Guid.NewGuid();
        var context = await DocumentStore.Context(c, tx, a.Workspace, id, input.ClaimId, input.Kind, ct);
        using var issuer = await DocumentStore.SigningKey(c, tx, a.Workspace, ct);
        var document = DemoDocumentIssuer.Issue(context, ev, input.FixtureId, issuer);
        await Exec(c, tx, "INSERT INTO evidence(workspace_id,id,case_id,claim_id,kind,fixture_ref,status,submitted_by,submitted_at,document_payload,document_signature,document_digest,validation_codes,issuer_public_key) VALUES(@w,@id,@k,@cl,@kind,@f,'PENDING',@a,GREATEST(clock_timestamp(),(SELECT max(submitted_at)+interval '1 microsecond' FROM evidence WHERE workspace_id=@w AND case_id=@k AND claim_id IS NOT DISTINCT FROM @cl AND kind=@kind)),@payload,@sig,@digest,@codes,@pub)", ct, ("w", a.Workspace), ("id", ev), ("k", id), ("cl", input.ClaimId.HasValue ? (object)input.ClaimId.Value : DBNull.Value), ("kind", input.Kind), ("f", input.FixtureId), ("a", a.Actor), ("payload", document.Payload), ("sig", document.Signature), ("digest", document.Digest), ("codes", document.Errors), ("pub", document.PublicKey));
        await Invalidate(c, tx, a.Workspace, k.Id, input.ClaimId, ct);
        await Audit(c, tx, a, "EVIDENCE_SUBMITTED", ev, new { caseId = id, claimId = input.ClaimId, kind = input.Kind, fixture = input.FixtureId, document.Digest, validationCodes = document.Errors, validatorVersion = 1 }, ct);
        await tx.CommitAsync(ct);
        return Results.Json(new { id = ev, status = "PENDING", validationCodes = document.Errors, documentDigest = document.Digest }, statusCode: 201);
    }

    static async Task<IResult> Review(Guid id, ReviewInput input, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var a = await Locked(c, tx, ctx, ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessão inválida.");
        if (!Csrf(ctx, a) || a.Role != "OPERATOR")
            return Err(403, "FORBIDDEN", "Somente o operador revisa evidências.");
        if (input.Decision is not ("APPROVED" or "REJECTED"))
            return Err(422, "INVALID_DECISION", "Escolha aprovar ou rejeitar.");
        Guid k;
        Guid? cl;
        string kind, status; string? payload, signature, digest, publicKey;
        Guid submittedBy;
        await using (var cmd = Cmd(c, tx, "SELECT case_id,claim_id,kind,fixture_ref,status,submitted_by,document_payload,document_signature,document_digest,issuer_public_key FROM evidence WHERE workspace_id=@w AND id=@i", ("w", a.Workspace), ("i", id)))
        await using (var r = await cmd.ExecuteReaderAsync(ct))
        {
            if (!await r.ReadAsync(ct))
                return Err(404, "NOT_FOUND", "Evidência não encontrada.");
            k = r.GetGuid(0);
            cl = r.IsDBNull(1) ? null : r.GetGuid(1);
            kind = r.GetString(2);
            payload = r.IsDBNull(6) ? null : r.GetString(6); signature = r.IsDBNull(7) ? null : r.GetString(7); digest = r.IsDBNull(8) ? null : r.GetString(8); publicKey = r.IsDBNull(9) ? null : r.GetString(9);
            status = r.GetString(4);
            submittedBy = r.GetGuid(5);
        }

        if (await IsFullySettled(c, tx, a.Workspace, k, ct))
            return Err(409, "CASE_CLOSED", "Caso encerrado.");
        if (await IsRevoked(c, tx, a.Workspace, k, ct))
            return Err(409, "CASE_REVOKED", "Caso revogado.");
        if (cl is Guid settledClaim && (string? )await Scalar(c, tx, "SELECT state FROM claim WHERE workspace_id=@w AND id=@cl", ct, ("w", a.Workspace), ("cl", settledClaim)) == "SETTLED")
            return Err(409, "ALREADY_SETTLED", "Reivindicação liquidada.");
        if (submittedBy == a.Actor)
            return Err(403, "SELF_REVIEW_DENIED", "Quem apresenta uma evidência não pode revisá-la.");
        if (status != "PENDING")
            return Err(409, "ALREADY_REVIEWED", "Evidência já revisada.");
        if (kind is "REPRESENTATION" or "SUPERVISED_ACCOUNT")
        {
            if (cl is not Guid rc || (await Representation(c, tx, a.Workspace, rc, ct))?.Representative != submittedBy)
                return Err(409, "REPRESENTATION_STALE", "A prova pertence a vínculo anterior.");
        }

        if (input.Decision == "APPROVED")
        {
            var context = await DocumentStore.Context(c, tx, a.Workspace, k, cl, kind, ct);
            if (payload is null || signature is null || publicKey is null || digest != AuditHash.Digest(payload) ||
                DemoDocumentIssuer.Verify(payload, signature, context, publicKey, id).Length != 0)
                return Err(422, "INVALID_FIXTURE", "Documento invalido ou legado. Apresente nova evidencia.");
        }
        if (input.Reason is not null && input.Reason is not ("REVIEW_CONFIRMED" or "FIELD_MISMATCH" or "INSUFFICIENT_PROOF" or "SIGNATURE_INVALID" or "OTHER"))
            return Err(422, "INVALID_REASON", "Selecione um motivo de revisao.");
        if (input.Decision == "REJECTED" && input.Reason == "REVIEW_CONFIRMED" || input.Decision == "APPROVED" && input.Reason is not (null or "REVIEW_CONFIRMED"))
            return Err(422, "INVALID_REASON", "Motivo incompatível com a decisão.");
        var reason = input.Decision == "APPROVED" ? "REVIEW_CONFIRMED" : input.Reason ?? "REVIEW_REJECTED";
        var latest = await Scalar(c, tx, "SELECT id FROM evidence WHERE workspace_id=@w AND case_id=@k AND claim_id IS NOT DISTINCT FROM @cl AND kind=@kind ORDER BY submitted_at DESC,id DESC LIMIT 1", ct, ("w", a.Workspace), ("k", k), ("cl", cl.HasValue ? (object)cl.Value : DBNull.Value), ("kind", kind));
        if (latest is not Guid current || current != id)
            return Err(409, "EVIDENCE_SUPERSEDED", "Existe uma evidência mais recente.");
        await Exec(c, tx, "UPDATE evidence SET status=@s,reviewed_by=@a,reviewed_at=now(),review_reason=@reason WHERE workspace_id=@w AND id=@i", ct, ("s", input.Decision), ("a", a.Actor), ("w", a.Workspace), ("i", id), ("reason", reason));
        await Invalidate(c, tx, a.Workspace, k, cl, ct);
        await Audit(c, tx, a, "EVIDENCE_REVIEWED", id, new { caseId = k, claimId = cl, kind, decision = input.Decision, reason, documentDigest = digest }, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { id, status = input.Decision });
    }
}
