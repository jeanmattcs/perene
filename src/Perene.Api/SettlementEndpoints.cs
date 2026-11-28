using System.Text.Json;
using Npgsql;
using Perene.Domain;
internal static partial class SuccessionEndpoints
{
 record WindowInput(Guid ClaimId,Guid OpinionId);
 record ChoiceInput(string Action);
 record ExecuteInput(Guid QuoteId,Guid IdempotencyKey);
 record ClockInput(string Step);
 record DisputeInput(string Reason);
 record ResolutionInput(string Fixture);
 record ValidContext(CaseRow Case,ClaimRow Claim,Guid OpinionId,string Digest,PolicyDecision Decision);
 record WindowRow(Guid Id,Guid OpinionId,string Digest,DateTimeOffset Closes);
 record ApprovalRow(Guid Id,Guid WindowId,string Action,string Digest,DateTimeOffset? Expires);
 static void MapSettlement(RouteGroupBuilder api){
  api.MapGet("/cases/{id:guid}/settlement",SettlementView);
  api.MapPost("/cases/{id:guid}/windows",OpenWindow);
  api.MapPost("/claims/{id:guid}/choice",Choose);
  api.MapPost("/claims/{id:guid}/approve",Approve);
  api.MapPost("/claims/{id:guid}/quotes",Quote);
  api.MapPost("/claims/{id:guid}/execute",Execute);
  api.MapPost("/cases/{id:guid}/disputes",Dispute);
  api.MapPost("/cases/{id:guid}/resolve",Resolve);
  api.MapPost("/cases/{id:guid}/revoke",Revoke);
  api.MapPost("/demo/clock",Advance);
 }
 static async Task<bool> IsRevoked(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,Guid k,CancellationToken ct)=>(bool)(await Scalar(c,tx,"SELECT EXISTS(SELECT 1 FROM succession_case WHERE workspace_id=@w AND id=@k AND revoked_at IS NOT NULL)",ct,("w",w),("k",k)))!;
 static async Task<string> CurrentPolicyDigest(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,Guid k,CancellationToken ct){
  var asOf=DateOnly.FromDateTime((await Now(c,tx,w,ct)).UtcDateTime);var raw=new List<string>();await using var cmd=Cmd(c,tx,"SELECT config_json FROM policy_version WHERE effective_from<=@date ORDER BY code,version",("date",asOf));await using var rd=await cmd.ExecuteReaderAsync(ct);while(await rd.ReadAsync(ct))raw.Add(rd.GetString(0));return AuditHash.Digest(JsonSerializer.Serialize(raw));
 }
 static async Task<DateTimeOffset> Now(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,CancellationToken ct)=>new((DateTime)(await Scalar(c,tx,"SELECT demo_now FROM workspace WHERE id=@w",ct,("w",w)))!,TimeSpan.Zero);
 static async Task<ValidContext?> Valid(NpgsqlConnection c,NpgsqlTransaction tx,ActorSession a,Guid claimId,CancellationToken ct){
  var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||await IsRevoked(c,tx,a.Workspace,k.Id,ct))return null;
  var cl=(await Claims(c,tx,a.Workspace,k.Id,ct)).SingleOrDefault(x=>x.Id==claimId);if(cl is null||cl.State!="VERIFIED")return null;
  var (yes,no)=await Votes(c,tx,a.Workspace,k,ct);if(yes<2||no!=0||await Latest(c,tx,a.Workspace,k.Id,null,"DEATH",ct)!="APPROVED")return null;
  await Exec(c,tx,"SELECT public.perene_lock_policy_catalog()",ct);
  var pd=await CurrentPolicyDigest(c,tx,a.Workspace,k.Id,ct);
  await using var cmd=Cmd(c,tx,"SELECT o.id,o.input_digest,o.policy_digest,o.shared_revision,o.identity_revision,cl.identity_revision,o.result_json FROM opinion o JOIN claim cl ON cl.workspace_id=o.workspace_id AND cl.id=o.claim_id WHERE o.workspace_id=@w AND o.claim_id=@cl ORDER BY o.created_at DESC,o.id DESC LIMIT 1",("w",a.Workspace),("cl",claimId));
  await using var rd=await cmd.ExecuteReaderAsync(ct);if(!await rd.ReadAsync(ct)||rd.GetString(2)!=pd||rd.GetInt64(3)!=k.Revision||rd.GetInt64(4)!=rd.GetInt64(5))return null;
  using var doc=JsonDocument.Parse(rd.GetString(6));var d=doc.RootElement.GetProperty("decision").Deserialize<PolicyDecision>(PolicyJson)!;
  if(d.Outcome!="ELIGIBLE"||d.RequiredDestination!="DIRECT"||d.AllowedActions.Length==0)return null;return new(k,cl,rd.GetGuid(0),rd.GetString(1),d);
 }
 static async Task<WindowRow?> Window(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,ValidContext v,CancellationToken ct){
  await using var cmd=Cmd(c,tx,"SELECT id,opinion_id,context_digest,closes_at FROM contest_window WHERE workspace_id=@w AND claim_id=@cl AND invalidated_at IS NULL",("w",w),("cl",v.Claim.Id));await using var rd=await cmd.ExecuteReaderAsync(ct);if(!await rd.ReadAsync(ct)||rd.GetString(2)!=v.Digest)return null;return new(rd.GetGuid(0),rd.GetGuid(1),rd.GetString(2),new(rd.GetDateTime(3),TimeSpan.Zero));
 }
 static async Task<ApprovalRow?> Approval(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,ValidContext v,WindowRow win,CancellationToken ct){
  await using var cmd=Cmd(c,tx,"SELECT id,window_id,action,context_digest,expires_at FROM approval WHERE workspace_id=@w AND claim_id=@cl AND revoked_at IS NULL",("w",w),("cl",v.Claim.Id));await using var rd=await cmd.ExecuteReaderAsync(ct);if(!await rd.ReadAsync(ct)||rd.GetGuid(1)!=win.Id||rd.GetString(3)!=v.Digest)return null;return new(rd.GetGuid(0),rd.GetGuid(1),rd.GetString(2),rd.GetString(3),rd.IsDBNull(4)?null:new DateTimeOffset(rd.GetDateTime(4),TimeSpan.Zero));
 }
 static async Task<IResult> OpenWindow(Guid id,WindowInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role!="OPERATOR")return Err(403,"FORBIDDEN","Somente o operador inicia a janela.");
  var v=await Valid(c,tx,a,input.ClaimId,ct);if(v is null||v.Case.Id!=id||v.OpinionId!=input.OpinionId)return Err(409,"CONTEXT_INVALID","Parecer não elegível ou desatualizado.");
  if(await Window(c,tx,a.Workspace,v,ct) is not null)return Err(409,"WINDOW_EXISTS","Já existe uma janela vigente.");
  var now=await Now(c,tx,a.Workspace,ct);var closes=now.AddDays(v.Decision.ContestDays);var wid=Guid.NewGuid();
  await Exec(c,tx,"UPDATE contest_window SET invalidated_at=now() WHERE workspace_id=@w AND claim_id=@cl AND invalidated_at IS NULL",ct,("w",a.Workspace),("cl",input.ClaimId));
  await Exec(c,tx,"UPDATE approval SET revoked_at=now() WHERE workspace_id=@w AND claim_id=@cl AND revoked_at IS NULL",ct,("w",a.Workspace),("cl",input.ClaimId));
  await Exec(c,tx,"INSERT INTO contest_window(workspace_id,id,claim_id,opinion_id,context_digest,opened_at,closes_at) VALUES(@w,@id,@cl,@o,@d,@n,@close)",ct,("w",a.Workspace),("id",wid),("cl",input.ClaimId),("o",input.OpinionId),("d",v.Digest),("n",now),("close",closes));
  await Audit(c,tx,a,"WINDOW_OPENED",wid,new{claimId=input.ClaimId,closesAt=closes,context=v.Digest},ct);await tx.CommitAsync(ct);return Results.Json(new{id=wid,closesAt=closes},statusCode:201);
 }
 static async Task<IResult> Choose(Guid id,ChoiceInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role!="BENEFICIARY")return Err(403,"FORBIDDEN","Somente o beneficiário escolhe a saída.");
  var v=await Valid(c,tx,a,id,ct);if(v is null||v.Claim.Beneficiary!=a.Actor||!v.Decision.AllowedActions.Contains(input.Action))return Err(409,"CONTEXT_INVALID","Saída indisponível.");
  var win=await Window(c,tx,a.Workspace,v,ct);if(win is null)return Err(409,"WINDOW_REQUIRED","Janela necessária.");
  var now=await Now(c,tx,a.Workspace,ct);var aid=Guid.NewGuid();
  await Exec(c,tx,"UPDATE approval SET revoked_at=now() WHERE workspace_id=@w AND claim_id=@cl AND revoked_at IS NULL",ct,("w",a.Workspace),("cl",id));
  await Exec(c,tx,"INSERT INTO approval(workspace_id,id,claim_id,window_id,action,destination,context_digest,chosen_at) VALUES(@w,@a,@cl,@win,@act,'DIRECT',@d,@n)",ct,("w",a.Workspace),("a",aid),("cl",id),("win",win.Id),("act",input.Action),("d",v.Digest),("n",now));
  await Audit(c,tx,a,"ACTION_CHOSEN",aid,new{claimId=id,action=input.Action,context=v.Digest},ct);await tx.CommitAsync(ct);return Results.Json(new{id=aid,action=input.Action},statusCode:201);
 }
 static async Task<IResult> Approve(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role!="OPERATOR")return Err(403,"FORBIDDEN","Somente o operador aprova.");
  var v=await Valid(c,tx,a,id,ct);if(v is null)return Err(409,"CONTEXT_INVALID","Parecer não vigente.");var win=await Window(c,tx,a.Workspace,v,ct);if(win is null)return Err(409,"WINDOW_REQUIRED","Janela necessária.");
  var now=await Now(c,tx,a.Workspace,ct);if(now<win.Closes)return Err(409,"WINDOW_OPEN","Prazo de contestação ainda aberto.");
  var ap=await Approval(c,tx,a.Workspace,v,win,ct);if(ap is null)return Err(409,"CHOICE_REQUIRED","Beneficiário precisa escolher.");
  if(ap.Expires is not null&&ap.Expires>now)return Err(409,"ALREADY_APPROVED","Aprovação já vigente.");
  await Exec(c,tx,"UPDATE approval SET approved_at=@n,approved_by=@a,expires_at=@e WHERE workspace_id=@w AND id=@id",ct,("n",now),("a",a.Actor),("e",now.AddDays(7)),("w",a.Workspace),("id",ap.Id));
  await Audit(c,tx,a,"ACTION_APPROVED",ap.Id,new{claimId=id,action=ap.Action,context=v.Digest},ct);await tx.CommitAsync(ct);return Results.Ok(new{id=ap.Id,expiresAt=now.AddDays(7)});
 }
 static async Task<IResult> Quote(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role!="BENEFICIARY")return Err(403,"FORBIDDEN","Somente o beneficiário solicita cotação.");
  var v=await Valid(c,tx,a,id,ct);if(v is null||v.Claim.Beneficiary!=a.Actor)return Err(409,"CONTEXT_INVALID","Contexto indisponível.");
  var win=await Window(c,tx,a.Workspace,v,ct);if(win is null)return Err(409,"WINDOW_REQUIRED","Janela necessária.");
  var now=await Now(c,tx,a.Workspace,ct);var ap=await Approval(c,tx,a.Workspace,v,win,ct);
  if(now<win.Closes||ap?.Expires is null||ap.Expires<=now)return Err(409,"APPROVAL_REQUIRED","Aprovação vigente necessária.");
  var price=(long)(await Scalar(c,tx,"SELECT price_cents FROM position WHERE workspace_id=@w AND id=@p",ct,("w",a.Workspace),("p",a.Position)))!;
  var money=ap.Action=="REDEMPTION"?Money.Redeem(v.Claim.Units,price,500,now.UtcDateTime.Date<new DateTime(2026,11,28).AddDays(90)):new Redemption(0,0,0);
  var qid=Guid.NewGuid();var expiry=now.AddMinutes(5);
  await Exec(c,tx,"INSERT INTO quote(workspace_id,id,claim_id,approval_id,units,price_cents,gross_cents,fee_cents,net_cents,expires_at,created_at) VALUES(@w,@id,@cl,@a,@u,@p,@g,@f,@net,@e,@n)",ct,("w",a.Workspace),("id",qid),("cl",id),("a",ap.Id),("u",v.Claim.Units),("p",price),("g",money.GrossCents),("f",money.FeeCents),("net",money.NetCents),("e",expiry),("n",now));
  await Audit(c,tx,a,"QUOTE_CREATED",qid,new{claimId=id,action=ap.Action,units=v.Claim.Units,money,expiresAt=expiry},ct);await tx.CommitAsync(ct);
  return Results.Json(new{id=qid,action=ap.Action,units=v.Claim.Units,grossCents=money.GrossCents,feeCents=money.FeeCents,netCents=money.NetCents,expiresAt=expiry},statusCode:201);
 }
 record QuoteRow(Guid Approval,long Units,long Price,long Gross,long Fee,long Net,DateTimeOffset Expiry);
 static async Task<IResult> Execute(Guid id,ExecuteInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role!="BENEFICIARY")return Err(403,"FORBIDDEN","Somente o beneficiário confirma sua saída.");
  if(input.IdempotencyKey==Guid.Empty||input.QuoteId==Guid.Empty)return Err(422,"INVALID_KEY","Identificador obrigatório.");
  var owner=await Scalar(c,tx,"SELECT beneficiary_id FROM claim WHERE workspace_id=@w AND id=@cl",ct,("w",a.Workspace),("cl",id));if(owner is not Guid beneficiary||beneficiary!=a.Actor)return Err(404,"NOT_FOUND","Reivindicação não encontrada.");
  await using(var cmd=Cmd(c,tx,"SELECT id,claim_id,quote_id,action FROM settlement_order WHERE workspace_id=@w AND actor_id=@a AND idempotency_key=@key",("w",a.Workspace),("a",a.Actor),("key",input.IdempotencyKey)))await using(var rd=await cmd.ExecuteReaderAsync(ct)){if(await rd.ReadAsync(ct)){if(rd.GetGuid(1)!=id||rd.GetGuid(2)!=input.QuoteId)return Err(409,"IDEMPOTENCY_CONFLICT","Chave utilizada para outra solicitação.");return Results.Ok(new{id=rd.GetGuid(0),action=rd.GetString(3),replayed=true});}}
  if(await Scalar(c,tx,"SELECT id FROM settlement_order WHERE workspace_id=@w AND claim_id=@cl",ct,("w",a.Workspace),("cl",id)) is not null)return Err(409,"ALREADY_SETTLED","Reivindicação já liquidada.");
  var v=await Valid(c,tx,a,id,ct);if(v is null)return Err(409,"CONTEXT_INVALID","Parecer não vigente.");
  var win=await Window(c,tx,a.Workspace,v,ct);if(win is null)return Err(409,"WINDOW_REQUIRED","Janela necessária.");
  var now=await Now(c,tx,a.Workspace,ct);var ap=await Approval(c,tx,a.Workspace,v,win,ct);
  if(now<win.Closes||ap?.Expires is null||ap.Expires<=now||!v.Decision.AllowedActions.Contains(ap.Action))return Err(409,"APPROVAL_REQUIRED","Aprovação vigente necessária.");
  QuoteRow quote;
  await using(var cmd=Cmd(c,tx,"SELECT approval_id,units,price_cents,gross_cents,fee_cents,net_cents,expires_at FROM quote WHERE workspace_id=@w AND id=@q AND claim_id=@cl",("w",a.Workspace),("q",input.QuoteId),("cl",id)))await using(var rd=await cmd.ExecuteReaderAsync(ct)){if(!await rd.ReadAsync(ct))return Err(404,"QUOTE_NOT_FOUND","Cotação não encontrada.");quote=new(rd.GetGuid(0),rd.GetInt64(1),rd.GetInt64(2),rd.GetInt64(3),rd.GetInt64(4),rd.GetInt64(5),new(rd.GetDateTime(6),TimeSpan.Zero));}
  long units,price;await using(var cmd=Cmd(c,tx,"SELECT units,price_cents FROM position WHERE workspace_id=@w AND id=@p FOR UPDATE",("w",a.Workspace),("p",a.Position)))await using(var rd=await cmd.ExecuteReaderAsync(ct)){await rd.ReadAsync(ct);units=rd.GetInt64(0);price=rd.GetInt64(1);}
  var money=ap.Action=="REDEMPTION"?Money.Redeem(v.Claim.Units,price,500,now.UtcDateTime.Date<new DateTime(2026,11,28).AddDays(90)):new Redemption(0,0,0);
  if(quote.Approval!=ap.Id||quote.Expiry<=now||quote.Units!=v.Claim.Units||quote.Price!=price||quote.Gross!=money.GrossCents||quote.Fee!=money.FeeCents||quote.Net!=money.NetCents)return Err(409,"QUOTE_STALE","Cotação expirada ou alterada. Solicite outra.");
  var initialCash=checked(units*price);
  await AddAccount(c,tx,a.Workspace,"HOLDER","UNITS",units,ct);await AddAccount(c,tx,a.Workspace,"RESERVE","USD_CENTS",initialCash,ct);await AddAccount(c,tx,a.Workspace,"REDEEMED","UNITS",0,ct);await AddAccount(c,tx,a.Workspace,"FEES","USD_CENTS",0,ct);
  var dest="BENEFICIARY:"+a.Actor.ToString("D");await AddAccount(c,tx,a.Workspace,dest,"UNITS",0,ct);await AddAccount(c,tx,a.Workspace,dest,"USD_CENTS",0,ct);
  var order=Guid.NewGuid();var batch=Guid.NewGuid();
  var entries=new List<(string Code,string Asset,long Delta)>{("HOLDER","UNITS",-quote.Units),(ap.Action=="PORTABILITY"?dest:"REDEEMED","UNITS",quote.Units)};
  if(ap.Action=="REDEMPTION"){entries.Add(("RESERVE","USD_CENTS",-quote.Gross));if(quote.Net>0)entries.Add((dest,"USD_CENTS",quote.Net));if(quote.Fee>0)entries.Add(("FEES","USD_CENTS",quote.Fee));}
  if(entries.GroupBy(e=>e.Asset).Any(g=>g.Sum(e=>e.Delta)!=0))throw new InvalidOperationException("Unbalanced batch");
  foreach(var e in entries.OrderBy(e=>e.Asset).ThenBy(e=>e.Code)){var balance=await Scalar(c,tx,"UPDATE account SET balance=balance+@d WHERE workspace_id=@w AND code=@c AND asset=@asset AND balance+@d>=0 RETURNING balance",ct,("w",a.Workspace),("c",e.Code),("asset",e.Asset),("d",e.Delta));if(balance is null)return Err(409,"INSUFFICIENT_BALANCE","Reserva insuficiente.");}
  await Exec(c,tx,"INSERT INTO settlement_order(workspace_id,id,claim_id,quote_id,actor_id,idempotency_key,action,executed_at) VALUES(@w,@id,@cl,@q,@a,@key,@act,@n)",ct,("w",a.Workspace),("id",order),("cl",id),("q",input.QuoteId),("a",a.Actor),("key",input.IdempotencyKey),("act",ap.Action),("n",now));
  await Exec(c,tx,"INSERT INTO ledger_batch(workspace_id,id,order_id) VALUES(@w,@b,@o)",ct,("w",a.Workspace),("b",batch),("o",order));
  foreach(var e in entries)await Exec(c,tx,"INSERT INTO ledger_entry(workspace_id,batch_id,code,asset,delta) VALUES(@w,@b,@c,@a,@d)",ct,("w",a.Workspace),("b",batch),("c",e.Code),("a",e.Asset),("d",e.Delta));
  await Exec(c,tx,"UPDATE claim SET state='SETTLED' WHERE workspace_id=@w AND id=@cl",ct,("w",a.Workspace),("cl",id));
  await Exec(c,tx,"UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=@k",ct,("w",a.Workspace),("k",v.Case.Id));
  await Audit(c,tx,a,"SETTLEMENT_EXECUTED",order,new{claimId=id,quoteId=input.QuoteId,action=ap.Action,units=quote.Units,quote.Gross,quote.Fee,quote.Net,batch,context=v.Digest},ct);await tx.CommitAsync(ct);
  return Results.Json(new{id=order,action=ap.Action,replayed=false},statusCode:201);
 }
 static Task AddAccount(NpgsqlConnection c,NpgsqlTransaction tx,Guid w,string code,string asset,long opening,CancellationToken ct)=>Exec(c,tx,"INSERT INTO account(workspace_id,code,asset,opening_balance,balance) VALUES(@w,@c,@a,@b,@b) ON CONFLICT DO NOTHING",ct,("w",w),("c",code),("a",asset),("b",opening));
 static async Task<IResult> Dispute(Guid id,DisputeInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role is not("HOLDER" or "BENEFICIARY" or "GUARDIAN"))return Err(403,"FORBIDDEN","Parte interessada necessária.");
  var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||k.Id!=id||a.Role=="GUARDIAN"&&!await IsGuardian(c,tx,a,k,ct))return Err(404,"NOT_FOUND","Caso não encontrado.");
  var claims=await Claims(c,tx,a.Workspace,id,ct);if(a.Role=="BENEFICIARY"&&!claims.Any(x=>x.Beneficiary==a.Actor&&x.State!="INVITED"))return Err(403,"FORBIDDEN","Reivindicação necessária.");
  if(await IsRevoked(c,tx,a.Workspace,id,ct)||claims.All(x=>x.State=="SETTLED"))return Err(409,"CASE_CLOSED","Caso encerrado.");
  if(input.Reason is not("INCONSISTENT_EVIDENCE" or "BENEFICIARY_CONFLICT"))return Err(422,"REASON_REQUIRED","Selecione um motivo fictício.");
  if((bool)(await Scalar(c,tx,"SELECT EXISTS(SELECT 1 FROM dispute WHERE workspace_id=@w AND case_id=@k AND opened_by=@a AND resolved_at IS NULL)",ct,("w",a.Workspace),("k",id),("a",a.Actor)))!)return Err(409,"ALREADY_DISPUTED","Contestação já aberta.");
  var did=Guid.NewGuid();await Exec(c,tx,"INSERT INTO dispute(workspace_id,id,case_id,opened_by,reason,opened_at) VALUES(@w,@id,@k,@a,@r,now())",ct,("w",a.Workspace),("id",did),("k",id),("a",a.Actor),("r",input.Reason));
  await Invalidate(c,tx,a.Workspace,id,null,ct);await Audit(c,tx,a,"DISPUTE_OPENED",did,new{caseId=id,reason=input.Reason},ct);await tx.CommitAsync(ct);return Results.Json(new{id=did},statusCode:201);
 }
 static async Task<IResult> Resolve(Guid id,ResolutionInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role!="OPERATOR")return Err(403,"FORBIDDEN","Somente o operador resolve contestações.");
  var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||k.Id!=id)return Err(404,"NOT_FOUND","Caso não encontrado.");if(await IsRevoked(c,tx,a.Workspace,id,ct))return Err(409,"CASE_REVOKED","Caso revogado.");
  if(input.Fixture!="VALID_RESOLUTION_FIXTURE")return Err(422,"RESOLUTION_EVIDENCE_REQUIRED","Prova de resolução fictícia necessária.");
  var votes=await Votes(c,tx,a.Workspace,k,ct);if(votes.No==0)return Err(409,"NO_DISPUTE","Nenhuma contestação aberta.");
  await Exec(c,tx,"UPDATE dispute SET resolved_at=now(),resolved_by=@a,resolution=@f WHERE workspace_id=@w AND case_id=@k AND resolved_at IS NULL",ct,("w",a.Workspace),("k",id),("a",a.Actor),("f",input.Fixture));
  await Exec(c,tx,"UPDATE attestation SET resolved_at=now() WHERE workspace_id=@w AND case_id=@k AND decision='CONTEST' AND resolved_at IS NULL",ct,("w",a.Workspace),("k",id));
  await Invalidate(c,tx,a.Workspace,id,null,ct);await Audit(c,tx,a,"DISPUTES_RESOLVED",id,new{fixture=input.Fixture,resolvedBy=a.Actor},ct);await tx.CommitAsync(ct);return Results.Ok(new{resolved=true,requiresNewQuorum=true});
 }
 static async Task<IResult> Revoke(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role!="HOLDER")return Err(403,"FORBIDDEN","Somente titular revoga instrução.");
  var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||k.Id!=id)return Err(404,"NOT_FOUND","Caso não encontrado.");
  if(await IsRevoked(c,tx,a.Workspace,id,ct)||(await Claims(c,tx,a.Workspace,id,ct)).All(x=>x.State=="SETTLED"))return Err(409,"CASE_CLOSED","Caso encerrado.");
  await Exec(c,tx,"UPDATE succession_case SET revoked_at=now(),version=version+1,shared_revision=shared_revision+1 WHERE workspace_id=@w AND id=@k",ct,("w",a.Workspace),("k",id));
  await Exec(c,tx,"UPDATE instruction SET active=false WHERE workspace_id=@w AND id=@i",ct,("w",a.Workspace),("i",k.Instruction));
  await Exec(c,tx,"UPDATE position SET version=version+1 WHERE workspace_id=@w AND id=@p",ct,("w",a.Workspace),("p",a.Position));
  await Audit(c,tx,a,"INSTRUCTION_REVOKED",id,new{instructionId=k.Instruction,settledPreserved=true},ct);await tx.CommitAsync(ct);return Results.Ok(new{revoked=true});
 }
 static async Task<IResult> Advance(ClockInput input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a)||a.Role!="OPERATOR")return Err(403,"FORBIDDEN","Somente operador controla relógio fictício.");
  var now=await Now(c,tx,a.Workspace,ct);DateTimeOffset next;
  switch(input.Step){
   case "DAY":next=now.AddDays(1);break;
   case "FIVE_MINUTES":next=now.AddMinutes(5);break;
   case "NEXT_WINDOW":var close=await Scalar(c,tx,"SELECT min(closes_at) FROM contest_window WHERE workspace_id=@w AND invalidated_at IS NULL AND closes_at>@n",ct,("w",a.Workspace),("n",now));if(close is not DateTime date)return Err(409,"NO_WINDOW","Nenhuma janela futura.");next=new(date,TimeSpan.Zero);break;
   default:return Err(422,"INVALID_STEP","Escolha um avanço permitido.");
  }
  if(next>new DateTimeOffset(2028,1,1,0,0,0,TimeSpan.Zero))return Err(422,"CLOCK_LIMIT","Limite do cenário fictício.");
  await Exec(c,tx,"UPDATE workspace SET demo_now=@n WHERE id=@w",ct,("n",next),("w",a.Workspace));await Audit(c,tx,a,"DEMO_CLOCK_ADVANCED",a.Workspace,new{from=now,to=next,step=input.Step},ct);await tx.CommitAsync(ct);return Results.Ok(new{now=next});
 }
 static async Task<IResult> SettlementView(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead,ct);var a=await Session(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");var k=await ReadCase(c,tx,a.Workspace,ct);if(k is null||k.Id!=id)return Err(404,"NOT_FOUND","Caso não encontrado.");
  if(a.Role=="GUARDIAN"&&!await IsGuardian(c,tx,a,k,ct))return Err(404,"NOT_FOUND","Caso não encontrado.");
  var staff=a.Role is "HOLDER" or "OPERATOR" or "ADVISOR";var now=await Now(c,tx,a.Workspace,ct);var revoked=await IsRevoked(c,tx,a.Workspace,id,ct);var votes=await Votes(c,tx,a.Workspace,k,ct);var pd=await CurrentPolicyDigest(c,tx,a.Workspace,id,ct);var rows=new List<object>();
  await using(var cmd=Cmd(c,tx,"SELECT cl.id,cl.beneficiary_id,cl.state,w.closes_at,ap.action,ap.expires_at,so.id,so.action,q.units,q.gross_cents,q.fee_cents,q.net_cents FROM claim cl LEFT JOIN LATERAL (SELECT input_digest,policy_digest,shared_revision,identity_revision,outcome FROM opinion WHERE workspace_id=cl.workspace_id AND claim_id=cl.id ORDER BY created_at DESC,id DESC LIMIT 1) o ON true LEFT JOIN contest_window w ON w.workspace_id=cl.workspace_id AND w.claim_id=cl.id AND w.invalidated_at IS NULL AND w.context_digest=o.input_digest AND o.policy_digest=@pd AND o.shared_revision=@sr AND o.identity_revision=cl.identity_revision AND o.outcome='ELIGIBLE' AND @unblocked LEFT JOIN approval ap ON ap.workspace_id=cl.workspace_id AND ap.claim_id=cl.id AND ap.window_id=w.id AND ap.context_digest=w.context_digest AND ap.revoked_at IS NULL LEFT JOIN settlement_order so ON so.workspace_id=cl.workspace_id AND so.claim_id=cl.id LEFT JOIN quote q ON q.workspace_id=so.workspace_id AND q.id=so.quote_id WHERE cl.workspace_id=@w AND cl.case_id=@k AND (@staff OR (cl.beneficiary_id=@a AND cl.state<>'INVITED')) ORDER BY cl.id",("w",a.Workspace),("k",id),("staff",staff),("a",a.Actor),("pd",pd),("sr",k.Revision),("unblocked",!revoked&&votes.No==0)))await using(var rd=await cmd.ExecuteReaderAsync(ct)){while(await rd.ReadAsync(ct)){rows.Add(new{claimId=rd.GetGuid(0),beneficiaryId=rd.GetGuid(1),state=rd.GetString(2),closesAt=rd.IsDBNull(3)?(DateTime?)null:rd.GetDateTime(3),choice=rd.IsDBNull(4)?null:rd.GetString(4),approvalExpires=rd.IsDBNull(5)?(DateTime?)null:rd.GetDateTime(5),receipt=rd.IsDBNull(6)?null:new{id=rd.GetGuid(6),action=rd.GetString(7),units=rd.GetInt64(8),grossCents=rd.GetInt64(9),feeCents=rd.GetInt64(10),netCents=rd.GetInt64(11)}});}}
  var balances=new List<object>();
  await using(var cmd=Cmd(c,tx,"SELECT code,asset,balance FROM account WHERE workspace_id=@w AND (@staff OR code=@dest) ORDER BY code,asset",("w",a.Workspace),("staff",staff),("dest","BENEFICIARY:"+a.Actor.ToString("D"))))await using(var rd=await cmd.ExecuteReaderAsync(ct)){while(await rd.ReadAsync(ct))balances.Add(new{account=rd.GetString(0),asset=rd.GetString(1),balance=rd.GetInt64(2)});}
  await tx.CommitAsync(ct);return Results.Ok(new{now,revoked,contests=votes.No,claims=rows,balances,simulation=true});
 }
 static async Task<IResult> Reset(HttpContext ctx,NpgsqlDataSource db,CancellationToken ct){
  await using var c=await db.OpenConnectionAsync(ct);await using var tx=await c.BeginTransactionAsync(ct);var a=await Locked(c,tx,ctx,ct);if(a is null)return Err(401,"SESSION_REQUIRED","Sessão inválida.");
  if(!Csrf(ctx,a))return Err(403,"CSRF_DENIED","Recarregue a sessão.");
  await Audit(c,tx,a,"DEMO_RESET",a.Workspace,new{simulation=true},ct);
  await Exec(c,tx,"DELETE FROM demo_session WHERE workspace_id=@w",ct,("w",a.Workspace));
  await Exec(c,tx,"UPDATE workspace SET expires_at=clock_timestamp() WHERE id=@w",ct,("w",a.Workspace));
  await tx.CommitAsync(ct);ctx.Response.Cookies.Delete("perene_demo",new CookieOptions{Path="/",HttpOnly=true,SameSite=SameSiteMode.Strict,Secure=ctx.Request.IsHttps});return Results.Ok(new{reset=true});
 }
}
