using System.Security.Cryptography;
using Npgsql;
using Perene.Domain;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;

public static class DocumentStore
{
    public static async Task<DocumentContext> Context(NpgsqlConnection c, NpgsqlTransaction tx, Guid workspace, Guid caseId, Guid? claim, string kind, CancellationToken ct)
    {
        const string sql = """
            SELECT a.id,a.display_name,a.birth_date,a.jurisdiction,k.event_date,r.id,r.representative_id
            FROM succession_case k JOIN position p ON p.workspace_id=k.workspace_id AND p.id=k.position_id
            LEFT JOIN claim cl ON cl.workspace_id=k.workspace_id AND cl.case_id=k.id AND cl.id=@cl
            JOIN actor a ON a.workspace_id=k.workspace_id AND a.id=CASE WHEN @cl IS NULL THEN p.holder_id ELSE cl.beneficiary_id END
            LEFT JOIN LATERAL (SELECT id,representative_id FROM representation WHERE workspace_id=k.workspace_id AND claim_id=cl.id ORDER BY version DESC LIMIT 1) r ON true
            WHERE k.workspace_id=@w AND k.id=@k
            """;
        await using var cmd = Cmd(c, tx, sql, ("w", workspace), ("k", caseId), ("cl", claim.HasValue ? (object)claim.Value : DBNull.Value));
        await using var rd = await cmd.ExecuteReaderAsync(ct);
        if (!await rd.ReadAsync(ct))
            throw new InvalidOperationException("Document context missing");
        bool special = kind is "REPRESENTATION" or "SUPERVISED_ACCOUNT";
        return new(caseId, claim, kind, rd.GetGuid(0), rd.GetString(1),
            rd.IsDBNull(2) ? null : rd.GetFieldValue<DateOnly>(2), rd.IsDBNull(3) ? null : rd.GetString(3),
            rd.GetFieldValue<DateOnly>(4), !special || rd.IsDBNull(5) ? null : rd.GetGuid(5),
            !special || rd.IsDBNull(6) ? null : rd.GetGuid(6));
    }
    public static async Task<ECDsa> SigningKey(NpgsqlConnection c, NpgsqlTransaction tx, Guid workspace, CancellationToken ct)
    {
        var stored = await Scalar(c, tx, "SELECT signing_key FROM document_issuer WHERE workspace_id=@w", ct, ("w", workspace));
        var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        try
        {
            if (stored is byte[] bytes)
                key.ImportPkcs8PrivateKey(bytes, out _);
            else
                await Exec(c, tx, "INSERT INTO document_issuer(workspace_id,signing_key,public_key) VALUES(@w,@s,@p)", ct,
                    ("w", workspace), ("s", key.ExportPkcs8PrivateKey()), ("p", Convert.ToBase64String(key.ExportSubjectPublicKeyInfo())));
            return key;
        }
        catch { key.Dispose(); throw; }
    }
}
