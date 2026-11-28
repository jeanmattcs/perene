using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;
using Perene.Domain;
var builder=WebApplication.CreateBuilder(args);
var connection=builder.Configuration.GetConnectionString("Perene")??throw new InvalidOperationException("ConnectionStrings__Perene is required.");
builder.Services.AddSingleton(_=>NpgsqlDataSource.Create(connection));
builder.Services.Configure<RouteHandlerOptions>(o=>o.ThrowOnBadRequest=false);
builder.WebHost.ConfigureKestrel(o=>o.Limits.MaxRequestBodySize=32*1024);
builder.Services.AddRateLimiter(o=>{
 o.RejectionStatusCode=429;
 o.OnRejected=async (context,ct)=>{if(context.Lease.TryGetMetadata(MetadataName.RetryAfter,out var retry))context.HttpContext.Response.Headers.RetryAfter=Math.Ceiling(retry.TotalSeconds).ToString(System.Globalization.CultureInfo.InvariantCulture);await context.HttpContext.Response.WriteAsJsonAsync(new{code="RATE_LIMITED",message="Muitas solicitações. Aguarde a renovação do limite e tente novamente."},ct);};
 o.GlobalLimiter=PartitionedRateLimiter.Create<HttpContext,string>(ctx=>RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString()??"unknown",_=>new FixedWindowRateLimiterOptions{PermitLimit=120,Window=TimeSpan.FromMinutes(1),QueueLimit=0}));
 o.AddPolicy("new-session",ctx=>RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString()??"unknown",_=>new FixedWindowRateLimiterOptions{PermitLimit=6,Window=TimeSpan.FromMinutes(10),QueueLimit=0}));
});
var app=builder.Build();
app.UseExceptionHandler(error=>error.Run(async ctx=>{var ex=ctx.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;var status=ex is BadHttpRequestException bad&&bad.StatusCode is 400 or 413 or 415?bad.StatusCode:500;ctx.Response.StatusCode=status;await ctx.Response.WriteAsJsonAsync(new{code=status==500?"INTERNAL_ERROR":"INVALID_REQUEST",message=status==500?"Não foi possível concluir a operação.":"Requisição inválida.",requestId=ctx.TraceIdentifier});}));
app.Use(async(ctx,next)=>{
 ctx.Response.Headers["X-Content-Type-Options"]="nosniff";ctx.Response.Headers["Referrer-Policy"]="no-referrer";ctx.Response.Headers["X-Frame-Options"]="DENY";
 if(ctx.Request.Path.StartsWithSegments("/api")){
  ctx.Response.Headers.CacheControl="no-store";
  if(!HttpMethods.IsGet(ctx.Request.Method)&&!HttpMethods.IsHead(ctx.Request.Method)){
   var origin=ctx.Request.Headers.Origin.ToString();
   if(ctx.Request.Headers["Sec-Fetch-Site"]=="cross-site"||(origin.Length>0&&!string.Equals(origin,$"{ctx.Request.Scheme}://{ctx.Request.Host}",StringComparison.OrdinalIgnoreCase))){ctx.Response.StatusCode=403;await ctx.Response.WriteAsJsonAsync(new{code="ORIGIN_DENIED",message="Origem não autorizada."});return;}
  }
 }
 await next();
});
app.UseRateLimiter();app.UseDefaultFiles();app.UseStaticFiles();
app.MapGet("/healthz",async(NpgsqlDataSource db,CancellationToken ct)=>{
 try{await using var cmd=db.CreateCommand("SELECT 1 FROM workspace LIMIT 1");await cmd.ExecuteScalarAsync(ct);return Results.Ok(new{status="ok"});}
 catch(NpgsqlException){return Results.StatusCode(503);}
});
var api=app.MapGroup("/api/v1");
api.MapPost("/demo/sessions",async Task<IResult>(CreateSession input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)=>{
 if(input.Scenario is not("A" or "B"))return Error(ctx,422,"SCENARIO_INVALID","Escolha uma família fictícia.");
 var workspace=Guid.NewGuid();var holder=Guid.NewGuid();var pos=Guid.NewGuid();
 var token=Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));var csrf=Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));var expires=DateTimeOffset.UtcNow.AddHours(8);
 await using var conn=await db.OpenConnectionAsync(ct);await using var tx=await conn.BeginTransactionAsync(ct);
 await Exec(conn,tx,"INSERT INTO workspace(id,scenario,expires_at) VALUES(@w,@s,@e)",ct,("w",workspace),("s",input.Scenario),("e",expires));
 var names=input.Scenario=="A"?new[]{"Helena Almeida","Clara Almeida","Miguel Almeida"}:new[]{"Rafael Duarte","Lia Duarte","Theo Duarte"};
 await InsertActor(conn,tx,workspace,holder,"HOLDER",names[0],ct);
 foreach(var name in names.Skip(1)){var jurisdiction=name.StartsWith("Clara")?"AST":name.StartsWith("Theo")?"SOL":"MER";var birth=name.StartsWith("Lia")?new DateOnly(2011,5,12):new DateOnly(1990,1,15);await Exec(conn,tx,"INSERT INTO actor(workspace_id,id,role,display_name,jurisdiction,birth_date) VALUES(@w,@a,'BENEFICIARY',@n,@j,@b)",ct,("w",workspace),("a",Guid.NewGuid()),("n",name),("j",jurisdiction),("b",birth));}
 await InsertActor(conn,tx,workspace,Guid.NewGuid(),"OPERATOR","Operador de compliance",ct);
 await InsertActor(conn,tx,workspace,Guid.NewGuid(),"ADVISOR","Assessor",ct);
 for(int i=1;i<=3;i++)await InsertActor(conn,tx,workspace,Guid.NewGuid(),"GUARDIAN",$"Pessoa de confiança {i}",ct);
 await Exec(conn,tx,"INSERT INTO position(workspace_id,id,holder_id,units,price_cents) VALUES(@w,@p,@h,@u,1000)",ct,("w",workspace),("p",pos),("h",holder),("u",input.Scenario=="A"?24000L:38000L));
 await Exec(conn,tx,"INSERT INTO demo_session(token_hash,workspace_id,actor_id,csrf_token,expires_at) VALUES(@t,@w,@a,@c,@e)",ct,("t",AuditHash.Digest(token)),("w",workspace),("a",holder),("c",csrf),("e",expires));
 await tx.CommitAsync(ct);
 ctx.Response.Cookies.Append("perene_demo",token,new CookieOptions{HttpOnly=true,Secure=!app.Environment.IsDevelopment()||ctx.Request.IsHttps,SameSite=SameSiteMode.Strict,Path="/",Expires=expires,IsEssential=true});
 return Results.Json(new{scenario=input.Scenario,positionId=pos,csrfToken=csrf},statusCode:201);
}).RequireRateLimiting("new-session");
api.MapGet("/demo/session",async Task<IResult>(HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)=>{
 await using var conn=await db.OpenConnectionAsync(ct);var session=await Session(ctx,conn,null,ct);
 return session is null?Error(ctx,401,"SESSION_REQUIRED","Inicie uma demonstração."):Results.Ok(new{session.Scenario,session.PositionId,session.CsrfToken});
});
api.MapGet("/positions/{id:guid}",async Task<IResult>(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)=>{
 await using var conn=await db.OpenConnectionAsync(ct);var s=await Session(ctx,conn,null,ct);
 if(s is null)return Error(ctx,401,"SESSION_REQUIRED","Inicie uma demonstração.");
 if(s.PositionId!=id)return Error(ctx,404,"NOT_FOUND","Posição não encontrada.");
 await using var tx=await conn.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead,ct);
 long units,price,version;string name;
 await using(var cmd=Cmd(conn,tx,"SELECT p.units,p.price_cents,p.version,a.display_name FROM position p JOIN actor a ON a.workspace_id=p.workspace_id AND a.id=p.holder_id WHERE p.workspace_id=@w AND p.id=@p AND p.holder_id=@a",("w",s.WorkspaceId),("p",id),("a",s.ActorId)))
 await using(var r=await cmd.ExecuteReaderAsync(ct)){if(!await r.ReadAsync(ct))return Error(ctx,404,"NOT_FOUND","Posição não encontrada.");units=r.GetInt64(0);price=r.GetInt64(1);version=r.GetInt64(2);name=r.GetString(3);}
 var people=new List<PersonView>();
 await using(var cmd=Cmd(conn,tx,"SELECT id,display_name,role FROM actor WHERE workspace_id=@w AND role<>'HOLDER' ORDER BY display_name",("w",s.WorkspaceId)))
 await using(var r=await cmd.ExecuteReaderAsync(ct)){while(await r.ReadAsync(ct))people.Add(new(r.GetGuid(0),r.GetString(1),r.GetString(2)));}
 var history=new List<InstructionView>();
 await using(var cmd=Cmd(conn,tx,"SELECT id,version,active,instructions,created_at FROM instruction WHERE workspace_id=@w AND position_id=@p ORDER BY version DESC LIMIT 30",("w",s.WorkspaceId),("p",id)))
 await using(var r=await cmd.ExecuteReaderAsync(ct)){while(await r.ReadAsync(ct))history.Add(new(r.GetGuid(0),r.GetInt64(1),r.GetBoolean(2),r.GetString(3),r.GetDateTime(4),[],[]));}
 foreach(var i in history){
  await using(var cmd=Cmd(conn,tx,"SELECT beneficiary_id,basis_points FROM allocation WHERE workspace_id=@w AND instruction_id=@i ORDER BY beneficiary_id",("w",s.WorkspaceId),("i",i.Id)))
  await using(var r=await cmd.ExecuteReaderAsync(ct)){while(await r.ReadAsync(ct))i.Allocations.Add(new(r.GetGuid(0),r.GetInt32(1)));}
  await using(var cmd=Cmd(conn,tx,"SELECT actor_id FROM guardian_member WHERE workspace_id=@w AND instruction_id=@i ORDER BY actor_id",("w",s.WorkspaceId),("i",i.Id)))
  await using(var r=await cmd.ExecuteReaderAsync(ct)){while(await r.ReadAsync(ct))i.GuardianIds.Add(r.GetGuid(0));}
 }
 await tx.CommitAsync(ct);return Results.Ok(new{id,name,units,priceCents=price.ToString(),valueCents=checked(units*price).ToString(),version,people,history});
});
api.MapPost("/positions/{id:guid}/instructions",async Task<IResult>(Guid id,PublishInstruction input,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)=>{
 await using var conn=await db.OpenConnectionAsync(ct);var s=await Session(ctx,conn,null,ct);
 if(s is null)return Error(ctx,401,"SESSION_REQUIRED","Inicie uma demonstração.");
 if(s.PositionId!=id)return Error(ctx,404,"NOT_FOUND","Posição não encontrada.");
 if(!SameSecret(ctx.Request.Headers["X-Perene-CSRF"].ToString(),s.CsrfToken))return Error(ctx,403,"CSRF_DENIED","Recarregue a sessão antes de continuar.");
 if(input.Allocations is null||input.GuardianIds is null||input.Text is null||input.ExpectedVersion<0)return Error(ctx,422,"INPUT_INVALID","Confira os campos da instrução.");
 await using var tx=await conn.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted,ct);
 long seq;string head;
 await using(var cmd=Cmd(conn,tx,"SELECT audit_seq,audit_head FROM workspace WHERE id=@w AND expires_at>now() FOR UPDATE",("w",s.WorkspaceId)))
 await using(var r=await cmd.ExecuteReaderAsync(ct)){if(!await r.ReadAsync(ct))return Error(ctx,401,"SESSION_REQUIRED","Sessão expirada.");seq=r.GetInt64(0);head=r.GetString(1);}
 var fresh=await Session(ctx,conn,tx,ct);
 if(fresh is null||fresh.ActorId!=s.ActorId||fresh.PositionId!=id)return Error(ctx,401,"SESSION_REQUIRED","Sessão expirada.");
 long units,version;
 await using(var cmd=Cmd(conn,tx,"SELECT units,version FROM position WHERE workspace_id=@w AND id=@p AND holder_id=@a FOR UPDATE",("w",s.WorkspaceId),("p",id),("a",s.ActorId)))
 await using(var r=await cmd.ExecuteReaderAsync(ct)){if(!await r.ReadAsync(ct))return Error(ctx,404,"NOT_FOUND","Posição não encontrada.");units=r.GetInt64(0);version=r.GetInt64(1);}
 if(input.ExpectedVersion!=version)return Error(ctx,409,"VERSION_CONFLICT","A instrução mudou. Recarregue antes de publicar.");
 var beneficiaries=new HashSet<Guid>();var guardians=new HashSet<Guid>();
 await using(var cmd=Cmd(conn,tx,"SELECT id,role FROM actor WHERE workspace_id=@w",("w",s.WorkspaceId)))
 await using(var r=await cmd.ExecuteReaderAsync(ct)){while(await r.ReadAsync(ct)){if(r.GetString(1)=="BENEFICIARY")beneficiaries.Add(r.GetGuid(0));else if(r.GetString(1)=="GUARDIAN")guardians.Add(r.GetGuid(0));}}
 await using(var activeCase=Cmd(conn,tx,"SELECT EXISTS(SELECT 1 FROM succession_case WHERE workspace_id=@w AND position_id=@p)",("w",s.WorkspaceId),("p",id)))if((bool)(await activeCase.ExecuteScalarAsync(ct))!)return Error(ctx,409,"CASE_ACTIVE","Já existe um caso sucessório. A instrução está congelada até a revisão.");
 var draft=new InstructionDraft(input.Allocations,input.GuardianIds,input.Text.Trim());
 try{draft.Validate(beneficiaries,guardians,units);}catch(RuleViolation e){return Error(ctx,422,e.Code,e.Message);}
 var instruction=Guid.NewGuid();var now=DateTimeOffset.UtcNow;var nextVersion=checked(version+1);
 await Exec(conn,tx,"UPDATE instruction SET active=false WHERE workspace_id=@w AND position_id=@p AND active",ct,("w",s.WorkspaceId),("p",id));
 await Exec(conn,tx,"INSERT INTO instruction(workspace_id,id,position_id,version,instructions,created_at) VALUES(@w,@i,@p,@v,@t,@at)",ct,("w",s.WorkspaceId),("i",instruction),("p",id),("v",nextVersion),("t",draft.Text),("at",now));
 foreach(var a in draft.Allocations)await Exec(conn,tx,"INSERT INTO allocation(workspace_id,instruction_id,beneficiary_id,basis_points) VALUES(@w,@i,@b,@bps)",ct,("w",s.WorkspaceId),("i",instruction),("b",a.BeneficiaryId),("bps",a.BasisPoints));
 foreach(var g in draft.GuardianIds)await Exec(conn,tx,"INSERT INTO guardian_member(workspace_id,instruction_id,actor_id) VALUES(@w,@i,@a)",ct,("w",s.WorkspaceId),("i",instruction),("a",g));
 await Exec(conn,tx,"UPDATE position SET version=@v WHERE workspace_id=@w AND id=@p",ct,("v",nextVersion),("w",s.WorkspaceId),("p",id));
 var facts=JsonSerializer.Serialize(new{positionId=id,instructionId=instruction,version=nextVersion,allocations=draft.Allocations.OrderBy(x=>x.BeneficiaryId),guardians=draft.GuardianIds.OrderBy(x=>x),draft.Text});
 var nextSeq=checked(seq+1);var canonical=AuditHash.Canonical(s.WorkspaceId,nextSeq,head,s.ActorId,"INSTRUCTION_PUBLISHED",instruction,now,AuditHash.Digest(facts));var hash=AuditHash.Digest(canonical);
 await Exec(conn,tx,"INSERT INTO audit_event(workspace_id,seq,actor_id,action,resource_id,occurred_at,canonical_text,previous_hash,hash,facts_text) VALUES(@w,@s,@a,'INSTRUCTION_PUBLISHED',@r,@at,@c,@prev,@h,@f)",ct,("w",s.WorkspaceId),("s",nextSeq),("a",s.ActorId),("r",instruction),("at",now),("c",canonical),("prev",head),("h",hash),("f",facts));
 await Exec(conn,tx,"UPDATE workspace SET audit_seq=@s,audit_head=@h WHERE id=@w",ct,("s",nextSeq),("h",hash),("w",s.WorkspaceId));
 await tx.CommitAsync(ct);return Results.Json(new{id=instruction,version=nextVersion,auditSequence=nextSeq,auditHash=hash},statusCode:201);
});
api.MapGet("/positions/{id:guid}/audit",async Task<IResult>(Guid id,HttpContext ctx,NpgsqlDataSource db,CancellationToken ct)=>{
 await using var conn=await db.OpenConnectionAsync(ct);var s=await Session(ctx,conn,null,ct);
 if(s is null)return Error(ctx,401,"SESSION_REQUIRED","Inicie uma demonstração.");
 if(s.PositionId!=id)return Error(ctx,404,"NOT_FOUND","Posição não encontrada.");
 var events=new List<object>();var expected=AuditHash.Genesis;long seq=0;var valid=true;
 await using var tx=await conn.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead,ct);
 await using(var cmd=Cmd(conn,tx,"SELECT seq,action,canonical_text,previous_hash,hash,facts_text,actor_id,resource_id FROM audit_event WHERE workspace_id=@w ORDER BY seq LIMIT 1001",("w",s.WorkspaceId)))
 await using(var r=await cmd.ExecuteReaderAsync(ct)){while(await r.ReadAsync(ct)){
  if(seq==1000){valid=false;break;}
  var n=r.GetInt64(0);var action=r.GetString(1);var canonical=r.GetString(2);var prev=r.GetString(3);var hash=r.GetString(4);var facts=r.GetString(5);
  using var parsed=JsonDocument.Parse(canonical);var root=parsed.RootElement;
  valid&=n==seq+1&&prev==expected&&AuditHash.Digest(canonical)==hash&&root.GetProperty("factsDigest").GetString()==AuditHash.Digest(facts)&&root.GetProperty("seq").GetInt64()==n&&root.GetProperty("previous").GetString()==prev&&root.GetProperty("action").GetString()==action&&root.GetProperty("workspace").GetString()==s.WorkspaceId.ToString("D")&&root.GetProperty("actor").GetString()==r.GetGuid(6).ToString("D")&&root.GetProperty("resource").GetString()==r.GetGuid(7).ToString("D");
  seq=n;expected=hash;events.Add(new{seq=n,action,hash,previousHash=prev});
 }}
 await using(var cmd=Cmd(conn,tx,"SELECT audit_seq,audit_head FROM workspace WHERE id=@w",("w",s.WorkspaceId)))
 await using(var r=await cmd.ExecuteReaderAsync(ct)){valid&=await r.ReadAsync(ct)&&r.GetInt64(0)==seq&&r.GetString(1)==expected;}
 await tx.CommitAsync(ct);return Results.Ok(new{verified=valid,sequence=seq,head=expected,events,externalAnchor="NOT_IMPLEMENTED"});
});
SuccessionEndpoints.Map(api,app.Environment.IsDevelopment());
app.MapFallback(async ctx=>{
 if(ctx.Request.Path.StartsWithSegments("/api")||!HttpMethods.IsGet(ctx.Request.Method)){ctx.Response.StatusCode=404;return;}
 var index=Path.Combine(app.Environment.WebRootPath??Path.Combine(app.Environment.ContentRootPath,"wwwroot"),"index.html");
 if(!File.Exists(index)){ctx.Response.StatusCode=404;await ctx.Response.WriteAsync("Frontend ainda não compilado.");return;}
 ctx.Response.ContentType="text/html; charset=utf-8";ctx.Response.Headers.CacheControl="no-store";await ctx.Response.SendFileAsync(index);
});
app.Run();
static IResult Error(HttpContext ctx,int status,string code,string message)=>Results.Json(new{code,message,requestId=ctx.TraceIdentifier},statusCode:status);
static bool SameSecret(string a,string b)=>CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a),Encoding.UTF8.GetBytes(b));
static NpgsqlCommand Cmd(NpgsqlConnection c,NpgsqlTransaction? t,string sql,params(string Name,object Value)[] p){var cmd=c.CreateCommand();cmd.Transaction=t;cmd.CommandText=sql;foreach(var x in p)cmd.Parameters.AddWithValue(x.Name,x.Value);return cmd;}
static async Task Exec(NpgsqlConnection c,NpgsqlTransaction t,string sql,CancellationToken ct,params(string Name,object Value)[] p){await using var cmd=Cmd(c,t,sql,p);await cmd.ExecuteNonQueryAsync(ct);}
static Task InsertActor(NpgsqlConnection c,NpgsqlTransaction t,Guid w,Guid id,string role,string name,CancellationToken ct)=>Exec(c,t,"INSERT INTO actor(workspace_id,id,role,display_name) VALUES(@w,@a,@r,@n)",ct,("w",w),("a",id),("r",role),("n",name));
static async Task<SessionView?> Session(HttpContext ctx,NpgsqlConnection c,NpgsqlTransaction? t,CancellationToken ct){
 if(!ctx.Request.Cookies.TryGetValue("perene_demo",out var token)||token.Length!=64)return null;
 await using var cmd=Cmd(c,t,"SELECT s.workspace_id,s.actor_id,s.csrf_token,w.scenario,p.id FROM demo_session s JOIN workspace w ON w.id=s.workspace_id JOIN actor a ON a.workspace_id=s.workspace_id AND a.id=s.actor_id JOIN position p ON p.workspace_id=s.workspace_id AND p.holder_id=s.actor_id WHERE s.token_hash=@t AND s.expires_at>now() AND w.expires_at>now() AND a.role='HOLDER'",("t",AuditHash.Digest(token)));
 await using var r=await cmd.ExecuteReaderAsync(ct);return await r.ReadAsync(ct)?new(r.GetGuid(0),r.GetGuid(1),r.GetString(2),r.GetString(3),r.GetGuid(4)):null;
}
record CreateSession(string Scenario);
record PublishInstruction(long ExpectedVersion,List<Allocation>? Allocations,List<Guid>? GuardianIds,string? Text);
record SessionView(Guid WorkspaceId,Guid ActorId,string CsrfToken,string Scenario,Guid PositionId);
record PersonView(Guid Id,string Name,string Role);
record InstructionView(Guid Id,long Version,bool Active,string Text,DateTime CreatedAt,List<Allocation> Allocations,List<Guid> GuardianIds);
