using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Npgsql;
using Perene.Domain;
internal static partial class SuccessionEndpoints
{
 record ActorSession(Guid Workspace,Guid Actor,string Role,string Csrf,string Scenario,Guid Position,DateTime Expires);
 record RoleInput(Guid ActorId);
 record CaseInput(Guid PositionId,long ExpectedVersion,string EventFixture);
 record InviteInput(Guid ClaimId);
 record ClaimInput(Guid InvitationId);
 record EvidenceInput(Guid? ClaimId,string Kind,string FixtureId);
 record ReviewInput(string Decision);
 record AttestInput(long ExpectedSharedRevision,string Decision);
 record CaseRow(Guid Id,Guid Instruction,long Revision,long Version);
 record ClaimRow(Guid Id,Guid Beneficiary,string State,long Units);
 public static void Map(RouteGroupBuilder api,bool development)
 {
  api.MapGet("/demo/context",async Task<IResult>(HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)=>{
   await using var c=await db.OpenConnectionAsync(ct);var a=await Session(c,null,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Inicie uma demonstração.");
   var actors=new List<object>();await using(var cmd=Cmd(c,null,"SELECT id,role,display_name FROM actor WHERE workspace_id=@w ORDER BY role,display_name",("w",a.Workspace)))await using(var r=await cmd.ExecuteReaderAsync(ct)){while(await r.ReadAsync(ct))actors.Add(new{id=r.GetGuid(0),role=r.GetString(1),name=r.GetString(2)});}
   return Results.Ok(new{actorId=a.Actor,role=a.Role,scenario=a.Scenario,positionId=a.Role is "HOLDER" or "OPERATOR" or "ADVISOR"?a.Position:(Guid?)null,csrfToken=a.Csrf,actors,simulation=true});
  });
  api.MapPost("/demo/role",async Task<IResult>(RoleInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)=>{
   await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
   if(!Csrf(ctx,a))return Err(403,"CSRF_DENIED","Recarregue a sessão.");
   var role=await Scalar(c,tx,"SELECT role FROM actor WHERE workspace_id=@w AND id=@a",ct,("w",a.Workspace),("a",input.ActorId));if(role is null)return Err(404,"NOT_FOUND","Perfil não encontrado.");
   var token=Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));var csrf=Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));var old=ctx.Request.Cookies["perene_demo"]!;
   await Exec(c,tx,"DELETE FROM demo_session WHERE token_hash=@h",ct,("h",AuditHash.Digest(old)));
   await Exec(c,tx,"INSERT INTO demo_session(token_hash,workspace_id,actor_id,csrf_token,expires_at) VALUES(@h,@w,@a,@c,@e)",ct,("h",AuditHash.Digest(token)),("w",a.Workspace),("a",input.ActorId),("c",csrf),("e",a.Expires));
   await tx.CommitAsync(ct);ctx.Response.Cookies.Append("perene_demo",token,new CookieOptions{HttpOnly=true,Secure=!development||ctx.Request.IsHttps,SameSite=SameSiteMode.Strict,Path="/",Expires=new DateTimeOffset(a.Expires,TimeSpan.Zero),IsEssential=true});return Results.Ok(new{actorId=input.ActorId,role,csrfToken=csrf});
  });
  api.MapPost("/cases",async Task<IResult>(CaseInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)=>{
   await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
   if(!Csrf(ctx,a)||a.Role is not("OPERATOR" or "ADVISOR"))return Err(403,"FORBIDDEN","Somente assessor ou operador comunica o evento.");
   if(input.PositionId!=a.Position)return Err(404,"NOT_FOUND","Posição não encontrada.");
   if(input.EventFixture!="DEATH_REPORTED")return Err(422,"EVENT_INVALID","Use o evento fictício disponível.");
   if(await ReadCase(c,tx,a.Workspace,ct) is not null)return Err(409,"CASE_EXISTS","Já existe um caso para esta posição.");
   Guid instruction;long units,version;
   await using(var cmd=Cmd(c,tx,"SELECT i.id,p.units,p.version FROM position p JOIN instruction i ON i.workspace_id=p.workspace_id AND i.position_id=p.id AND i.active WHERE p.workspace_id=@w AND p.id=@p FOR UPDATE OF p",("w",a.Workspace),("p",a.Position)))await using(var r=await cmd.ExecuteReaderAsync(ct)){if(!await r.ReadAsync(ct))return Err(422,"INSTRUCTION_REQUIRED","Publique uma instrução antes de comunicar o evento.");instruction=r.GetGuid(0);units=r.GetInt64(1);version=r.GetInt64(2);}
   if(version!=input.ExpectedVersion)return Err(409,"VERSION_CONFLICT","A instrução mudou.");
   var allocations=new List<Allocation>();await using(var cmd=Cmd(c,tx,"SELECT beneficiary_id,basis_points FROM allocation WHERE workspace_id=@w AND instruction_id=@i",("w",a.Workspace),("i",instruction)))await using(var r=await cmd.ExecuteReaderAsync(ct)){while(await r.ReadAsync(ct))allocations.Add(new(r.GetGuid(0),r.GetInt32(1)));}
   var reserved=InstructionDraft.Distribute(units,allocations);var id=Guid.NewGuid();
   await Exec(c,tx,"INSERT INTO succession_case(workspace_id,id,position_id,instruction_id,reported_by,reported_at) VALUES(@w,@id,@p,@i,@a,now())",ct,("w",a.Workspace),("id",id),("p",a.Position),("i",instruction),("a",a.Actor));
   foreach(var claim in reserved)await Exec(c,tx,"INSERT INTO claim(workspace_id,id,case_id,instruction_id,beneficiary_id,reserved_units) VALUES(@w,@id,@case,@i,@b,@u)",ct,("w",a.Workspace),("id",Guid.NewGuid()),("case",id),("i",instruction),("b",claim.BeneficiaryId),("u",claim.Units));
   await Audit(c,tx,a,"EVENT_REPORTED",id,new{positionId=a.Position,instructionId=instruction,fixture=input.EventFixture},ct);await tx.CommitAsync(ct);return Results.Json(new{id,state="REPORTED"},statusCode:201);
  });
  api.MapGet("/succession",async Task<IResult>(HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)=>{
   await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead,ct);var a=await Session(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
   var k=await ReadCase(c,tx,a.Workspace,ct);var version=await Scalar(c,tx,"SELECT version FROM position WHERE workspace_id=@w AND id=@p",ct,("w",a.Workspace),("p",a.Position));
   if(k is null)return Results.Ok(new{positionVersion=version,caseId=(Guid?)null,role=a.Role,state="NOT_REPORTED"});
   if(a.Role=="GUARDIAN"&&!await IsGuardian(c,tx,a,k,ct))return Err(404,"NOT_FOUND","Caso não encontrado.");
   var claims=await Claims(c,tx,a.Workspace,k.Id,ct);var death=await Latest(c,tx,a.Workspace,k.Id,null,"DEATH",ct);var (yes,no)=await Votes(c,tx,a.Workspace,k,ct);
   var state=await IsRevoked(c,tx,a.Workspace,k.Id,ct)?"REVOKED":claims.All(x=>x.State=="SETTLED")?"SETTLED":no>0?"ON_HOLD":claims.Any(x=>x.State=="SETTLED")?"PARTIALLY_SETTLED":death is null?"REPORTED":SuccessionRules.CaseState(death=="APPROVED",yes,no,claims.Any(x=>x.State=="VERIFIED"));
   var staff=a.Role is "OPERATOR" or "ADVISOR" or "HOLDER";
   var visible=claims.Where(x=>staff||a.Role=="BENEFICIARY"&&x.Beneficiary==a.Actor).ToArray();
   var invitations=new List<object>();if(a.Role=="BENEFICIARY"){await using var cmd=Cmd(c,tx,"SELECT i.id,i.claim_id,i.expires_at FROM invitation i JOIN claim cl ON cl.workspace_id=i.workspace_id AND cl.id=i.claim_id WHERE i.workspace_id=@w AND cl.beneficiary_id=@a AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now()",("w",a.Workspace),("a",a.Actor));await using var rr=await cmd.ExecuteReaderAsync(ct);while(await rr.ReadAsync(ct))invitations.Add(new{id=rr.GetGuid(0),claimId=rr.GetGuid(1),expiresAt=rr.GetDateTime(2)});}
   var evidence=new List<object>();await using(var cmd=Cmd(c,tx,"SELECT e.id,e.claim_id,e.kind,e.status,e.fixture_ref,e.submitted_at FROM evidence e LEFT JOIN claim cl ON cl.workspace_id=e.workspace_id AND cl.id=e.claim_id WHERE e.workspace_id=@w AND e.case_id=@k AND (@staff OR e.claim_id IS NULL OR cl.beneficiary_id=@a) ORDER BY e.submitted_at DESC,e.id DESC",("w",a.Workspace),("k",k.Id),("staff",staff),("a",a.Actor)))await using(var rr=await cmd.ExecuteReaderAsync(ct)){while(await rr.ReadAsync(ct))evidence.Add(new{id=rr.GetGuid(0),claimId=rr.IsDBNull(1)?(Guid?)null:rr.GetGuid(1),kind=rr.GetString(2),status=rr.GetString(3),fixture=rr.GetString(4),submittedAt=rr.GetDateTime(5)});}
   await tx.CommitAsync(ct);return Results.Ok(new{caseId=k.Id,positionVersion=version,version=k.Version,sharedRevision=k.Revision,state,role=a.Role,confirmations=yes,contests=no,deathApproved=death=="APPROVED",claims=visible.Select(x=>new{id=x.Id,beneficiaryId=x.Beneficiary,state=x.State,reservedUnits=staff||x.State=="VERIFIED"?(long?)x.Units:null}),invitations,evidence,simulation=true});
  });
  api.MapPost("/cases/{id:guid}/invitations",Invite);
  api.MapPost("/invitations/claim",Claim);
  api.MapPost("/cases/{id:guid}/evidence",Submit);
  api.MapPost("/evidence/{id:guid}/review",Review);
  api.MapPost("/cases/{id:guid}/attestations",Attest);
  api.MapPost("/cases/{id:guid}/opinions",IssueOpinions);
  api.MapGet("/cases/{id:guid}/opinions",ReadOpinions);
  MapSettlement(api);
  api.MapPost("/demo/reset",Reset);
 }
 static async Task<IResult> Invite(Guid id,InviteInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");if(!Csrf(ctx,a)||a.Role!="OPERATOR")return Err(403,"FORBIDDEN","Somente o operador envia convites.");
  var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||k.Id!=id)return Err(404,"NOT_FOUND","Caso não encontrado.");var claim=(await Claims(c,tx,a.Workspace,k.Id,ct)).SingleOrDefault(x=>x.Id==input.ClaimId);if(claim is null)return Err(404,"NOT_FOUND","Beneficiário não encontrado.");if(await IsRevoked(c,tx,a.Workspace,id,ct))return Err(409,"CASE_REVOKED","Caso revogado.");if(claim.State!="INVITED")return Err(409,"ALREADY_CLAIMED","Reivindicação já iniciada.");
  await Exec(c,tx,"UPDATE invitation SET revoked_at=now() WHERE workspace_id=@w AND claim_id=@cl AND used_at IS NULL AND revoked_at IS NULL",ct,("w",a.Workspace),("cl",claim.Id));var invitation=Guid.NewGuid();
  await Exec(c,tx,"INSERT INTO invitation(workspace_id,id,claim_id,expires_at) VALUES(@w,@id,@cl,now()+interval '4 hours')",ct,("w",a.Workspace),("id",invitation),("cl",claim.Id));await Audit(c,tx,a,"INVITATION_SENT",claim.Id,new{claimId=claim.Id,channel="DEMO_INBOX"},ct);await tx.CommitAsync(ct);return Results.Json(new{sent=true,channel="DEMO_INBOX"},statusCode:201);
 }
 static async Task<IResult> Claim(ClaimInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");if(!Csrf(ctx,a)||a.Role!="BENEFICIARY")return Err(403,"FORBIDDEN","Somente o beneficiário convidado pode reivindicar.");
  var cl=await Scalar(c,tx,"SELECT cl.id FROM invitation i JOIN claim cl ON cl.workspace_id=i.workspace_id AND cl.id=i.claim_id WHERE i.workspace_id=@w AND i.id=@i AND cl.beneficiary_id=@a AND i.expires_at>now() AND i.revoked_at IS NULL AND i.used_at IS NULL AND cl.state='INVITED' AND NOT EXISTS(SELECT 1 FROM succession_case k WHERE k.workspace_id=cl.workspace_id AND k.id=cl.case_id AND k.revoked_at IS NOT NULL)",ct,("w",a.Workspace),("i",input.InvitationId),("a",a.Actor));if(cl is not Guid claim)return Err(409,"INVITATION_INVALID","Convite indisponível ou já utilizado.");
  await Exec(c,tx,"UPDATE invitation SET used_at=now() WHERE workspace_id=@w AND id=@i",ct,("w",a.Workspace),("i",input.InvitationId));await Exec(c,tx,"UPDATE claim SET state='CLAIMED',identity_revision=identity_revision+1 WHERE workspace_id=@w AND id=@cl",ct,("w",a.Workspace),("cl",claim));await Exec(c,tx,"UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=(SELECT case_id FROM claim WHERE workspace_id=@w AND id=@cl)",ct,("w",a.Workspace),("cl",claim));await Audit(c,tx,a,"CLAIM_STARTED",claim,new{claimId=claim},ct);await tx.CommitAsync(ct);return Results.Ok(new{claimId=claim,state="CLAIMED"});
 }
 static async Task<IResult> Submit(Guid id,EvidenceInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");if(!Csrf(ctx,a))return Err(403,"CSRF_DENIED","Recarregue a sessão.");
  var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||k.Id!=id)return Err(404,"NOT_FOUND","Caso não encontrado.");if(await IsRevoked(c,tx,a.Workspace,id,ct))return Err(409,"CASE_REVOKED","Caso revogado.");try{SuccessionRules.ValidateEvidence(input.Kind,input.FixtureId);}catch(RuleViolation e){return Err(422,e.Code,e.Message);}
  if(input.Kind=="DEATH"){if(input.ClaimId is not null||a.Role is not("OPERATOR" or "ADVISOR"))return Err(403,"FORBIDDEN","A prova do evento pertence ao caso.");}
  else{var cl=(await Claims(c,tx,a.Workspace,id,ct)).SingleOrDefault(x=>x.Id==input.ClaimId);if(a.Role!="BENEFICIARY"||cl is null||cl.Beneficiary!=a.Actor||cl.State is "INVITED" or "SETTLED")return Err(403,"FORBIDDEN","Somente o beneficiário após reivindicação envia provas individuais.");}
  var ev=Guid.NewGuid();await Exec(c,tx,"INSERT INTO evidence(workspace_id,id,case_id,claim_id,kind,fixture_ref,status,submitted_by,submitted_at) VALUES(@w,@id,@k,@cl,@kind,@f,'PENDING',@a,now())",ct,("w",a.Workspace),("id",ev),("k",id),("cl",input.ClaimId.HasValue?(object)input.ClaimId.Value:DBNull.Value),("kind",input.Kind),("f",input.FixtureId),("a",a.Actor));
  await Invalidate(c,tx,a.Workspace,k.Id,input.ClaimId,ct);await Audit(c,tx,a,"EVIDENCE_SUBMITTED",ev,new{caseId=id,claimId=input.ClaimId,kind=input.Kind,fixture=input.FixtureId},ct);await tx.CommitAsync(ct);return Results.Json(new{id=ev,status="PENDING"},statusCode:201);
 }
 static async Task<IResult> Review(Guid id,ReviewInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");if(!Csrf(ctx,a)||a.Role!="OPERATOR")return Err(403,"FORBIDDEN","Somente o operador revisa evidências.");if(input.Decision is not("APPROVED" or "REJECTED"))return Err(422,"INVALID_DECISION","Escolha aprovar ou rejeitar.");
  Guid k;Guid? cl;string kind,fixture,status;
  await using(var cmd=Cmd(c,tx,"SELECT case_id,claim_id,kind,fixture_ref,status FROM evidence WHERE workspace_id=@w AND id=@i",("w",a.Workspace),("i",id)))await using(var r=await cmd.ExecuteReaderAsync(ct)){if(!await r.ReadAsync(ct))return Err(404,"NOT_FOUND","Evidência não encontrada.");k=r.GetGuid(0);cl=r.IsDBNull(1)?null:r.GetGuid(1);kind=r.GetString(2);fixture=r.GetString(3);status=r.GetString(4);}
  if(await IsRevoked(c,tx,a.Workspace,k,ct))return Err(409,"CASE_REVOKED","Caso revogado.");if(cl is Guid settledClaim && (string?)await Scalar(c,tx,"SELECT state FROM claim WHERE workspace_id=@w AND id=@cl",ct,("w",a.Workspace),("cl",settledClaim))=="SETTLED")return Err(409,"ALREADY_SETTLED","Reivindicação liquidada.");if(status!="PENDING")return Err(409,"ALREADY_REVIEWED","Evidência já revisada.");if(input.Decision=="APPROVED"&&fixture!="VALID_FIXTURE")return Err(422,"INVALID_FIXTURE","A evidência fictícia está incompleta.");
  var latest=await Scalar(c,tx,"SELECT id FROM evidence WHERE workspace_id=@w AND case_id=@k AND claim_id IS NOT DISTINCT FROM @cl AND kind=@kind ORDER BY submitted_at DESC,id DESC LIMIT 1",ct,("w",a.Workspace),("k",k),("cl",cl.HasValue?(object)cl.Value:DBNull.Value),("kind",kind));if(latest is not Guid current||current!=id)return Err(409,"EVIDENCE_SUPERSEDED","Existe uma evidência mais recente.");
  await Exec(c,tx,"UPDATE evidence SET status=@s,reviewed_by=@a,reviewed_at=now() WHERE workspace_id=@w AND id=@i",ct,("s",input.Decision),("a",a.Actor),("w",a.Workspace),("i",id));await Invalidate(c,tx,a.Workspace,k,cl,ct);
  await Audit(c,tx,a,"EVIDENCE_REVIEWED",id,new{caseId=k,claimId=cl,kind,decision=input.Decision},ct);await tx.CommitAsync(ct);return Results.Ok(new{id,status=input.Decision});
 }
 static async Task<IResult> Attest(Guid id,AttestInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");if(!Csrf(ctx,a)||a.Role!="GUARDIAN")return Err(403,"FORBIDDEN","Somente guardiões podem confirmar.");
  var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||k.Id!=id||!await IsGuardian(c,tx,a,k,ct))return Err(404,"NOT_FOUND","Caso não encontrado.");if(await IsRevoked(c,tx,a.Workspace,id,ct))return Err(409,"CASE_REVOKED","Caso revogado.");if(input.ExpectedSharedRevision!=k.Revision)return Err(409,"REVISION_CONFLICT","A evidência do evento mudou.");if(input.Decision is not("CONFIRM" or "CONTEST"))return Err(422,"INVALID_DECISION","Escolha confirmar ou contestar.");
  if(await Latest(c,tx,a.Workspace,id,null,"DEATH",ct)!="APPROVED")return Err(422,"DEATH_EVIDENCE_REQUIRED","A prova do evento ainda não foi aprovada.");
  if((bool)(await Scalar(c,tx,"SELECT EXISTS(SELECT 1 FROM attestation WHERE workspace_id=@w AND case_id=@k AND shared_revision=@v AND guardian_id=@a)",ct,("w",a.Workspace),("k",id),("v",k.Revision),("a",a.Actor)))!)return Err(409,"ALREADY_ATTESTED","Sua confirmação já foi registrada.");
  await Exec(c,tx,"INSERT INTO attestation(workspace_id,case_id,instruction_id,shared_revision,guardian_id,decision,created_at) VALUES(@w,@k,@i,@v,@a,@d,now())",ct,("w",a.Workspace),("k",id),("i",k.Instruction),("v",k.Revision),("a",a.Actor),("d",input.Decision));await Exec(c,tx,"UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=@k",ct,("w",a.Workspace),("k",id));await Audit(c,tx,a,"GUARDIAN_ATTESTED",id,new{revision=k.Revision,decision=input.Decision},ct);var (yes,no)=await Votes(c,tx,a.Workspace,k,ct);await tx.CommitAsync(ct);return Results.Ok(new{confirmations=yes,contests=no,quorum=yes>=2&&no==0});
 }
 static async Task Invalidate(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,Guid k,Guid? cl,CancellationToken ct){
  if(cl is null){await Exec(c,tx,"UPDATE succession_case SET shared_revision=shared_revision+1,version=version+1 WHERE workspace_id=@w AND id=@k",ct,("w",w),("k",k));return;}
  var identity=await Latest(c,tx,w,k,cl,"IDENTITY",ct);var doc=await Latest(c,tx,w,k,cl,"DOCUMENT",ct);
  await Exec(c,tx,"UPDATE claim SET identity_revision=identity_revision+1,state=@s WHERE workspace_id=@w AND id=@cl AND state NOT IN ('INVITED','SETTLED')",ct,("s",SuccessionRules.ClaimState(true,identity,doc)),("w",w),("cl",cl.Value));await Exec(c,tx,"UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=@k",ct,("w",w),("k",k));
 }
 static IResult Err(int status,string code,string message)=>Results.Json(new{code,message},statusCode:status);
 static bool Csrf(HttpContext ctx,ActorSession a)=>CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(ctx.Request.Headers["X-Perene-CSRF"].ToString()),Encoding.UTF8.GetBytes(a.Csrf));
 static NpgsqlCommand Cmd(NpgsqlConnection c,NpgsqlTransaction? t,string sql,params(string Name,object Value)[] p){var cmd=c.CreateCommand();cmd.Transaction=t;cmd.CommandText=sql;foreach(var x in p){if(x.Value is DBNull)cmd.Parameters.AddWithValue(x.Name,NpgsqlTypes.NpgsqlDbType.Uuid,x.Value);else cmd.Parameters.AddWithValue(x.Name,x.Value);}return cmd;}
 static async Task<object?> Scalar(NpgsqlConnection c,NpgsqlTransaction? t,string sql,CancellationToken ct,params(string Name,object Value)[] p){await using var cmd=Cmd(c,t,sql,p);var v=await cmd.ExecuteScalarAsync(ct);return v is DBNull?null:v;}
 static async Task Exec(NpgsqlConnection c,NpgsqlTransaction t,string sql,CancellationToken ct,params(string Name,object Value)[] p){await using var cmd=Cmd(c,t,sql,p);await cmd.ExecuteNonQueryAsync(ct);}
 static async Task<ActorSession?> Session(NpgsqlConnection c,NpgsqlTransaction? tx,HttpContext ctx,CancellationToken ct){
  if(!ctx.Request.Cookies.TryGetValue("perene_demo",out var token)||token.Length!=64)return null;
  await using var cmd=Cmd(c,tx,"SELECT s.workspace_id,s.actor_id,a.role,s.csrf_token,w.scenario,p.id,s.expires_at FROM demo_session s JOIN actor a ON a.workspace_id=s.workspace_id AND a.id=s.actor_id JOIN workspace w ON w.id=s.workspace_id JOIN position p ON p.workspace_id=w.id WHERE s.token_hash=@h AND s.expires_at>now() AND w.expires_at>now()",("h",AuditHash.Digest(token)));await using var r=await cmd.ExecuteReaderAsync(ct);return await r.ReadAsync(ct)?new(r.GetGuid(0),r.GetGuid(1),r.GetString(2),r.GetString(3),r.GetString(4),r.GetGuid(5),r.GetDateTime(6)):null;
 }
 static async Task<ActorSession?> Locked(NpgsqlConnection c,NpgsqlTransaction tx,HttpContext ctx,CancellationToken ct){var a=await Session(c,tx,ctx,ct);if(a is null)return null;if(await Scalar(c,tx,"SELECT id FROM workspace WHERE id=@w AND expires_at>now() FOR UPDATE",ct,("w",a.Workspace)) is null)return null;return await Session(c,tx,ctx,ct);}
 static async Task<CaseRow?> ReadCase(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,CancellationToken ct){await using var cmd=Cmd(c,tx,"SELECT id,instruction_id,shared_revision,version FROM succession_case WHERE workspace_id=@w",("w",w));await using var r=await cmd.ExecuteReaderAsync(ct);return await r.ReadAsync(ct)?new(r.GetGuid(0),r.GetGuid(1),r.GetInt64(2),r.GetInt64(3)):null;}
 static async Task<List<ClaimRow>> Claims(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,Guid k,CancellationToken ct){var result=new List<ClaimRow>();await using var cmd=Cmd(c,tx,"SELECT id,beneficiary_id,state,reserved_units FROM claim WHERE workspace_id=@w AND case_id=@k ORDER BY beneficiary_id",("w",w),("k",k));await using var r=await cmd.ExecuteReaderAsync(ct);while(await r.ReadAsync(ct))result.Add(new(r.GetGuid(0),r.GetGuid(1),r.GetString(2),r.GetInt64(3)));return result;}
 static async Task<bool> IsGuardian(NpgsqlConnection c,NpgsqlTransaction tx,ActorSession a,CaseRow k,CancellationToken ct)=>(bool)(await Scalar(c,tx,"SELECT EXISTS(SELECT 1 FROM guardian_member WHERE workspace_id=@w AND instruction_id=@i AND actor_id=@a)",ct,("w",a.Workspace),("i",k.Instruction),("a",a.Actor)))!;
 static async Task<string?> Latest(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,Guid k,Guid? cl,string kind,CancellationToken ct)=>(string?)await Scalar(c,tx,"SELECT status FROM evidence WHERE workspace_id=@w AND case_id=@k AND claim_id IS NOT DISTINCT FROM @cl AND kind=@kind ORDER BY submitted_at DESC,id DESC LIMIT 1",ct,("w",w),("k",k),("cl",cl.HasValue?(object)cl.Value:DBNull.Value),("kind",kind));
 static async Task<(int Yes,int No)> Votes(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,CaseRow k,CancellationToken ct){await using var cmd=Cmd(c,tx,"SELECT count(*) FILTER(WHERE decision='CONFIRM' AND shared_revision=@r),count(*) FILTER(WHERE decision='CONTEST' AND resolved_at IS NULL) FROM attestation WHERE workspace_id=@w AND case_id=@k",("w",w),("k",k.Id),("r",k.Revision));await using var r=await cmd.ExecuteReaderAsync(ct);await r.ReadAsync(ct);var yes=checked((int)r.GetInt64(0));var no=checked((int)r.GetInt64(1));await r.DisposeAsync();no+=checked((int)(long)(await Scalar(c,tx,"SELECT count(*) FROM dispute WHERE workspace_id=@w AND case_id=@k AND resolved_at IS NULL",ct,("w",w),("k",k.Id)))!);return (yes,no);}
 static async Task Audit(NpgsqlConnection c,NpgsqlTransaction tx,ActorSession a,string action,Guid resource,object payload,CancellationToken ct){
  long seq;string prev;await using(var cmd=Cmd(c,tx,"SELECT audit_seq,audit_head FROM workspace WHERE id=@w",("w",a.Workspace)))await using(var r=await cmd.ExecuteReaderAsync(ct)){if(!await r.ReadAsync(ct))throw new InvalidOperationException("Workspace missing");seq=checked(r.GetInt64(0)+1);prev=r.GetString(1);}
  var now=DateTimeOffset.UtcNow;var facts=JsonSerializer.Serialize(payload);var canonical=AuditHash.Canonical(a.Workspace,seq,prev,a.Actor,action,resource,now,AuditHash.Digest(facts));var hash=AuditHash.Digest(canonical);
  await Exec(c,tx,"INSERT INTO audit_event(workspace_id,seq,actor_id,action,resource_id,occurred_at,canonical_text,previous_hash,hash,facts_text) VALUES(@w,@s,@a,@act,@r,@at,@c,@prev,@h,@f)",ct,("w",a.Workspace),("s",seq),("a",a.Actor),("act",action),("r",resource),("at",now),("c",canonical),("prev",prev),("h",hash),("f",facts));
  await Exec(c,tx,"UPDATE workspace SET audit_seq=@s,audit_head=@h WHERE id=@w",ct,("s",seq),("h",hash),("w",a.Workspace));
 }
 record OpinionInput(long ExpectedVersion);
 static readonly JsonSerializerOptions PolicyJson=new(JsonSerializerDefaults.Web);
 static async Task<IResult> IssueOpinions(Guid id,OpinionInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role!="OPERATOR")return Err(403,"FORBIDDEN","Somente o operador emite pareceres.");
  var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||k.Id!=id)return Err(404,"NOT_FOUND","Caso não encontrado.");
  if(await IsRevoked(c,tx,a.Workspace,id,ct))return Err(409,"CASE_REVOKED","Caso revogado."); await Exec(c,tx,"SELECT public.perene_lock_policy_catalog()",ct); if(k.Version!=input.ExpectedVersion)return Err(409,"VERSION_CONFLICT","O caso mudou. Recarregue antes de avaliar.");
  var votes=await Votes(c,tx,a.Workspace,k,ct);
  if(votes.No>0)return Err(409,"CASE_CONTESTED","Uma contestação mantém o caso em revisão.");
  if(votes.Yes<2||await Latest(c,tx,a.Workspace,id,null,"DEATH",ct)!="APPROVED")return Err(422,"SHARED_EVIDENCE_REQUIRED","Confirme o evento e obtenha dois votos distintos.");
  DateOnly eventDate;await using(var cmd=Cmd(c,tx,"SELECT event_date FROM succession_case WHERE workspace_id=@w AND id=@k",("w",a.Workspace),("k",id)))await using(var rd=await cmd.ExecuteReaderAsync(ct)){await rd.ReadAsync(ct);eventDate=rd.GetFieldValue<DateOnly>(0);}
  var policyAsOf=DateOnly.FromDateTime((await Now(c,tx,a.Workspace,ct)).UtcDateTime);var configs=new List<PolicyConfig>();var raw=new List<string>();
  await using(var cmd=Cmd(c,tx,"SELECT config_json FROM policy_version WHERE effective_from<=@date ORDER BY code,version",("date",policyAsOf)))await using(var rd=await cmd.ExecuteReaderAsync(ct)){while(await rd.ReadAsync(ct)){var text=rd.GetString(0);raw.Add(text);configs.Add(JurisdictionPolicy.Parse(text));}}
  var policyDigest=AuditHash.Digest(JsonSerializer.Serialize(raw));
  var facts=new List<(Guid Claim,Guid Beneficiary,string State,long Revision,string Jurisdiction,DateOnly Birth)>();
  await using(var cmd=Cmd(c,tx,"SELECT cl.id,cl.beneficiary_id,cl.state,cl.identity_revision,b.jurisdiction,b.birth_date FROM claim cl JOIN actor b ON b.workspace_id=cl.workspace_id AND b.id=cl.beneficiary_id WHERE cl.workspace_id=@w AND cl.case_id=@k ORDER BY cl.id",("w",a.Workspace),("k",id)))await using(var rd=await cmd.ExecuteReaderAsync(ct)){while(await rd.ReadAsync(ct))facts.Add((rd.GetGuid(0),rd.GetGuid(1),rd.GetString(2),rd.GetInt64(3),rd.GetString(4),rd.GetFieldValue<DateOnly>(5)));}
  var results=new List<object>();
  foreach(var f in facts.Where(f=>f.State!="SETTLED")){
   var approved=new HashSet<string>(StringComparer.Ordinal){"DEATH"};var evidenceRefs=new List<Guid>();
   await using(var cmd=Cmd(c,tx,"SELECT DISTINCT ON(kind) id,kind,status FROM evidence WHERE workspace_id=@w AND case_id=@k AND (claim_id=@cl OR claim_id IS NULL) ORDER BY kind,submitted_at DESC,id DESC",("w",a.Workspace),("k",id),("cl",f.Claim)))await using(var rd=await cmd.ExecuteReaderAsync(ct)){while(await rd.ReadAsync(ct)){evidenceRefs.Add(rd.GetGuid(0));if(rd.GetString(2)=="APPROVED")approved.Add(rd.GetString(1));}}
   var decision=JurisdictionPolicy.Evaluate("AST",f.Jurisdiction,f.Birth,eventDate,configs,approved,f.State!="INVITED",policyAsOf);
   var snapshot=new{caseId=id,claimId=f.Claim,structure="AST",beneficiary=f.Jurisdiction,eventDate,birth=f.Birth,sharedRevision=k.Revision,identityRevision=f.Revision,approved=approved.Order(StringComparer.Ordinal).ToArray(),evidenceRefs,policyDigest};
   var digest=AuditHash.Digest(JsonSerializer.Serialize(snapshot,PolicyJson));
   var result=JsonSerializer.Serialize(new{decision,facts=snapshot,policyAsOf,policyVersions=configs.Select(p=>new{p.Code,p.Version,p.EffectiveFrom}).ToArray()},PolicyJson);
   var oid=Guid.NewGuid();
   await Exec(c,tx,"INSERT INTO opinion(workspace_id,id,case_id,claim_id,shared_revision,identity_revision,outcome,input_digest,policy_digest,result_json,created_at,created_by) VALUES(@w,@id,@k,@cl,@sr,@ir,@o,@d,@pd,@j,clock_timestamp(),@a)",ct,("w",a.Workspace),("id",oid),("k",id),("cl",f.Claim),("sr",k.Revision),("ir",f.Revision),("o",decision.Outcome),("d",digest),("pd",policyDigest),("j",result),("a",a.Actor));
   await Audit(c,tx,a,"OPINION_ISSUED",oid,new{caseId=id,claimId=f.Claim,decision,inputDigest=digest,policyDigest},ct);results.Add(new{id=oid,claimId=f.Claim,decision});
  }
  await Exec(c,tx,"UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=@k",ct,("w",a.Workspace),("k",id));await tx.CommitAsync(ct);return Results.Json(new{opinions=results},statusCode:201);
 }
 static async Task<IResult> ReadOpinions(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead,ct);var a=await Session(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(a.Role=="GUARDIAN")return Err(403,"FORBIDDEN","Pareceres individuais não são visíveis ao guardião.");
  var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||k.Id!=id)return Err(404,"NOT_FOUND","Caso não encontrado.");var votes=await Votes(c,tx,a.Workspace,k,ct);
  var policyDigest=await CurrentPolicyDigest(c,tx,a.Workspace,id,ct);var revoked=await IsRevoked(c,tx,a.Workspace,id,ct);var list=new List<object>();await using(var cmd=Cmd(c,tx,"SELECT DISTINCT ON(o.claim_id) o.id,o.claim_id,o.shared_revision,o.identity_revision,o.result_json,cl.identity_revision,cl.beneficiary_id,o.created_at,o.policy_digest FROM opinion o JOIN claim cl ON cl.workspace_id=o.workspace_id AND cl.id=o.claim_id WHERE o.workspace_id=@w AND o.case_id=@k AND (@staff OR cl.beneficiary_id=@a) ORDER BY o.claim_id,o.created_at DESC,o.id DESC",("w",a.Workspace),("k",id),("staff",a.Role is "OPERATOR" or "ADVISOR" or "HOLDER"),("a",a.Actor)))await using(var rd=await cmd.ExecuteReaderAsync(ct)){while(await rd.ReadAsync(ct)){using var doc=JsonDocument.Parse(rd.GetString(4));var root=doc.RootElement;list.Add(new{id=rd.GetGuid(0),claimId=rd.GetGuid(1),beneficiaryId=rd.GetGuid(6),current=rd.GetInt64(2)==k.Revision&&rd.GetInt64(3)==rd.GetInt64(5)&&votes.No==0&&!revoked&&rd.GetString(8)==policyDigest,decision=root.GetProperty("decision").Clone(),policyVersions=root.GetProperty("policyVersions").Clone(),createdAt=rd.GetDateTime(7)});}}
  await tx.CommitAsync(ct);return Results.Ok(new{opinions=list});
 }
}
