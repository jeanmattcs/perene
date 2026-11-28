using Npgsql;
using Perene.Infrastructure;
using static Perene.Infrastructure.Sql;
using static Perene.Api.HttpSupport;

internal static class DocumentEndpoints
{
    public static void Map(RouteGroupBuilder api) => api.MapGet("/evidence/{id:guid}/document", Read);
    private static async Task<IResult> Read(Guid id, HttpContext ctx, NpgsqlDataSource db, CancellationToken ct)
    {
        await using var c = await db.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var a = await SessionStore.Read(c, tx, ctx.Request.Cookies["perene_demo"], ct);
        if (a is null)
            return Err(401, "SESSION_REQUIRED", "Sessao invalida.");
        const string sql = """
            SELECT e.document_payload,e.document_signature,e.document_digest,e.validation_codes,e.status,e.review_reason,
              NOT EXISTS(SELECT 1 FROM evidence n WHERE n.workspace_id=e.workspace_id AND n.case_id=e.case_id
                AND n.claim_id IS NOT DISTINCT FROM e.claim_id AND n.kind=e.kind AND (n.submitted_at,n.id)>(e.submitted_at,e.id)),
              e.reviewed_at, reviewer.display_name,e.issuer_public_key
            FROM evidence e LEFT JOIN claim cl ON cl.workspace_id=e.workspace_id AND cl.id=e.claim_id
            LEFT JOIN actor reviewer ON reviewer.workspace_id=e.workspace_id AND reviewer.id=e.reviewed_by
            WHERE e.workspace_id=@w AND e.id=@id AND (
               @role='OPERATOR' OR (@role='ADVISOR' AND e.kind='DEATH')
               OR (@role='BENEFICIARY' AND cl.beneficiary_id=@actor AND cl.state<>'INVITED')
               OR (@role='REPRESENTATIVE' AND cl.state<>'INVITED' AND e.submitted_by=@actor AND
                 @actor=(SELECT r.representative_id FROM representation r WHERE r.workspace_id=e.workspace_id AND r.claim_id=e.claim_id ORDER BY r.version DESC LIMIT 1)))
            """;
        await using var cmd = Cmd(c, tx, sql, ("w", a.Workspace), ("id", id), ("role", a.Role), ("actor", a.Actor));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        if (!await r.ReadAsync(ct))
            return Err(404, "NOT_FOUND", "Documento indisponivel.");
        var result = new
        {
            id,
            payload = r.IsDBNull(0) ? null : r.GetString(0),
            signature = r.IsDBNull(1) ? null : r.GetString(1),
            digest = r.IsDBNull(2) ? null : r.GetString(2),
            validationCodes = r.IsDBNull(3) ? null : r.GetFieldValue<string[]>(3),
            status = r.GetString(4),
            reviewReason = r.IsDBNull(5) ? null : r.GetString(5),
            current = r.GetBoolean(6),
            reviewedAt = r.IsDBNull(7) ? (DateTime?)null : r.GetDateTime(7),
            reviewer = r.IsDBNull(8) ? null : r.GetString(8),
            publicKey = r.IsDBNull(9) ? null : r.GetString(9),
            simulation = true
        };
        await r.DisposeAsync();
        await tx.CommitAsync(ct);
        return Results.Ok(result);
    }
}
