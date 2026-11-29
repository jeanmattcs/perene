using Npgsql;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;

public sealed record PdfRecord(byte[] Content,string Digest);
public static class PdfRegistryStore
{
    // A unique insert followed by a new READ COMMITTED statement returns the same
    // immutable file even for concurrent first downloads. Runtime has no update/delete.
    public static async Task<PdfRecord> Register(NpgsqlConnection c,NpgsqlTransaction tx,Guid code,Guid? workspace,byte[] content,CancellationToken ct,bool evidence=false)
    {
        await Exec(c,tx,"INSERT INTO document_pdf(code,workspace_id,act_id,evidence_id,content,digest) VALUES(@id,@w,@a,@e,@bytes,@hash) ON CONFLICT(code) DO NOTHING",ct,
            ("id",code),("w",workspace is Guid w?(object)w:DBNull.Value),("a",workspace.HasValue&&!evidence?(object)code:DBNull.Value),("e",workspace.HasValue&&evidence?(object)code:DBNull.Value),("bytes",content),("hash",RegisteredPdf.Digest(content)));
        return await Find(c,tx,code,workspace,ct) ?? throw new InvalidOperationException("PDF registration missing");
    }
    public static async Task<Guid?> CodeForDigest(NpgsqlConnection c,NpgsqlTransaction tx,Guid? workspace,string digest,CancellationToken ct)
    {
        // Exact digest lookup, scoped to public sample and the active workspace.
        // The endpoint still applies the source-specific access predicate.
        return (Guid?)await Scalar(c,tx,"SELECT code FROM document_pdf WHERE digest=@hash AND (workspace_id IS NULL OR workspace_id=@w) LIMIT 1",ct,
            ("hash",digest),("w",workspace is Guid w?(object)w:DBNull.Value));
    }
    public static async Task<PdfRecord?> Find(NpgsqlConnection c,NpgsqlTransaction tx,Guid code,Guid? workspace,CancellationToken ct)
    {
        await using var cmd=Cmd(c,tx,"SELECT content,digest FROM document_pdf WHERE code=@id AND workspace_id IS NOT DISTINCT FROM @w",("id",code),("w",workspace is Guid w?(object)w:DBNull.Value));
        await using var r=await cmd.ExecuteReaderAsync(ct);
        if(!await r.ReadAsync(ct))return null;
        var bytes=r.GetFieldValue<byte[]>(0);var digest=r.GetString(1);
        if(RegisteredPdf.Digest(bytes)!=digest)throw new InvalidOperationException("PDF registry integrity failure");
        return new(bytes,digest);
    }
}
