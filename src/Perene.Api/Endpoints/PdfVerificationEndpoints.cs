using Npgsql;
using Perene.Infrastructure;
using static Perene.Api.HttpSupport;

internal static class PdfVerificationEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/verification/sample/{variant}",Sample);
        api.MapGet("/acts/{id:guid}/pdf",Download);
        api.MapGet("/evidence/{id:guid}/pdf",DownloadEvidence);
        api.MapPost("/verification/pdf",Verify);
    }
    private static async Task<IResult> Sample(string variant,NpgsqlDataSource db,CancellationToken ct)
    {
        if(variant is not ("original" or "altered"))return Err(404,"NOT_FOUND","Exemplo indisponível.");
        await using var c=await db.OpenConnectionAsync(ct);
        await using var tx=await c.BeginTransactionAsync(ct);
        var record=await PdfRegistryStore.Find(c,tx,RegisteredPdf.SampleCode,null,ct) ?? await PdfRegistryStore.Register(c,tx,RegisteredPdf.SampleCode,null,RegisteredPdf.Sample(),ct);
        await tx.CommitAsync(ct);
        var content=variant=="original"?record.Content:RegisteredPdf.Sample(true);
        return Results.File(content,"application/pdf",$"perene-{variant}-{RegisteredPdf.SampleCode:D}.pdf");
    }
    private static async Task<IResult> Download(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)
    {
        await using var c=await db.OpenConnectionAsync(ct);
        await using var tx=await c.BeginTransactionAsync(ct);
        var a=await SessionStore.Read(c,tx,ctx.Request.Cookies["perene_demo"],ct);
        if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
        var act=await CartorioReadStore.Act(c,tx,a,id,ct);
        if(act is null)return Err(404,"NOT_FOUND","Documento indisponível.");
        if(!act.Verified||!act.AuditMatches)return Err(409,"DOCUMENT_INVALID","O ato não passou na verificação de integridade.");
        var record=await PdfRegistryStore.Find(c,tx,id,a.Workspace,ct) ?? await PdfRegistryStore.Register(c,tx,id,a.Workspace,RegisteredPdf.FromAct(act),ct);
        await tx.CommitAsync(ct);
        return Results.File(record.Content,"application/pdf",$"perene-{id:D}.pdf");
    }
    private static async Task<IResult> DownloadEvidence(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)
    {
        await using var c=await db.OpenConnectionAsync(ct);
        await using var tx=await c.BeginTransactionAsync(ct);
        var a=await SessionStore.Read(c,tx,ctx.Request.Cookies["perene_demo"],ct);
        if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
        var evidence=await EvidenceReadStore.Read(c,tx,a,id,ct);
        if(evidence?.Payload is null || evidence.PublicKey is null)return Err(404,"NOT_FOUND","Documento indisponível.");
        var record=await PdfRegistryStore.Find(c,tx,id,a.Workspace,ct) ?? await PdfRegistryStore.Register(c,tx,id,a.Workspace,RegisteredPdf.FromEvidence(evidence),ct,evidence:true);
        await tx.CommitAsync(ct);
        return Results.File(record.Content,"application/pdf",$"perene-{id:D}.pdf");
    }
    public sealed record VerificationRequest(Guid? Code,string? Digest);
    private static async Task<IResult> Verify(VerificationRequest input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)
    {
        if(input.Code==Guid.Empty || input.Digest is not {Length:64} hash || hash.Any(ch=>!(ch is >= '0' and <= '9' or >= 'a' and <= 'f')))
            return Err(400,"INVALID_REQUEST","Informe um código e uma impressão digital válidos.");
        await using var c=await db.OpenConnectionAsync(ct);
        await using var tx=await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead,ct);
        Guid? workspace=null;ActDetail? act=null;EvidenceDocument? evidence=null;
        var a=await SessionStore.Read(c,tx,ctx.Request.Cookies["perene_demo"],ct);
        var code=input.Code ?? await PdfRegistryStore.CodeForDigest(c,tx,a?.Workspace,hash,ct);
        if(code is null)return Unknown();
        if(code.Value!=RegisteredPdf.SampleCode)
        {
            if(a is null)return Unknown();
            act=await CartorioReadStore.Act(c,tx,a,code.Value,ct);
            if(act is null)
            {
                evidence=await EvidenceReadStore.Read(c,tx,a,code.Value,ct);
                if(evidence?.Payload is null || evidence.PublicKey is null)return Unknown();
            }
            else if(!act.Verified||!act.AuditMatches)return Results.Ok(new{status="REGISTRY_UNAVAILABLE",simulation=true});
            workspace=a.Workspace;
        }
        var record=await PdfRegistryStore.Find(c,tx,code.Value,workspace,ct);
        await tx.CommitAsync(ct);
        if(record is null)return Unknown();
        if(!SameSecret(record.Digest,hash))return Results.Ok(new{status="DIFFERENT",simulation=true});
        if(evidence is not null)
        {
            var evidenceStatus=!evidence.SourceValid?"SOURCE_INVALID":!evidence.Current?"SUPERSEDED":evidence.Status switch {"REJECTED"=>"REJECTED","PENDING"=>"PENDING_REVIEW","APPROVED"=>"EVIDENCE_APPROVED",_=>"REGISTRY_UNAVAILABLE"};
            return Results.Ok(new{status=evidenceStatus,simulation=true});
        }
        var state=act?.Summary.State??"PUBLIC_SAMPLE";
        var status=state switch {"SUPERSEDED"=>"SUPERSEDED","REVOKED"=>"REVOKED","HISTORICAL_OPINION"=>"HISTORICAL",_=>"MATCH"};
        return Results.Ok(new{status,state,simulation=true});
    }
    private static IResult Unknown()=>Results.Ok(new{status="UNKNOWN",simulation=true});
}
