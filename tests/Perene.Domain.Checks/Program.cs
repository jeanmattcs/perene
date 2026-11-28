using Perene.Application;
using Perene.Domain;
int count=0,failures=0;
void Assert(bool v){if(!v)throw new Exception("Assertion failed");}
void Check(string n,Action f){count++;try{f();Console.WriteLine("PASS "+n);}catch(Exception e){failures++;Console.WriteLine("FAIL "+n+": "+e.Message);}}
void Reject(string code,Action f){try{f();throw new Exception("Expected rejection");}catch(RuleViolation e){Assert(e.Code==code);}}
var a=Guid.Parse("00000000-0000-0000-0000-000000000001");var b=Guid.Parse("00000000-0000-0000-0000-000000000002");var g=Enumerable.Range(1,3).Select(_=>Guid.NewGuid()).ToArray();
var ben=new HashSet<Guid>{a,b};var guardians=g.ToHashSet();
InstructionDraft Draft(int x,int y)=>new([new(a,x),new(b,y)],g,"fixture");
Check("T01 60/40",()=>{Draft(6000,4000).Validate(ben,guardians,24000);var r=InstructionDraft.Distribute(24000,Draft(6000,4000).Allocations);Assert(r[0].Units==14400&&r[1].Units==9600);});
Check("T02 invalid total",()=>Reject("ALLOCATION_TOTAL",()=>Draft(6000,3900).Validate(ben,guardians,24000)));
Check("T02 duplicated beneficiary",()=>Reject("BENEFICIARY_INVALID",()=>new InstructionDraft([new(a,5000),new(a,5000)],g,"").Validate(ben,guardians,24000)));
Check("distinct guardians",()=>Reject("GUARDIAN_INVALID",()=>new InstructionDraft(Draft(6000,4000).Allocations,[g[0],g[0],g[1]],"").Validate(ben,guardians,24000)));
Check("largest remainder",()=>Assert(InstructionDraft.Distribute(3,[new(b,5000),new(a,5000)]).Single(r=>r.BeneficiaryId==a).Units==2));
Check("zero allocation rejected",()=>Reject("INSUFFICIENT_UNITS",()=>InstructionDraft.Distribute(1,Draft(6000,4000).Allocations)));
Check("T20 early redemption",()=>{var r=Money.Redeem(9600,1000,500,true);Assert(r.GrossCents==9600000&&r.FeeCents==480000&&r.NetCents==9120000);});
Check("T21 no penalty",()=>Assert(Money.Redeem(9600,1000,500,false).FeeCents==0));
Check("half up",()=>Assert(Money.Redeem(1,10,500,true).FeeCents==1));
Check("overflow",()=>Reject("AMOUNT_OVERFLOW",()=>Money.Redeem(long.MaxValue,2,0,false)));
Check("seeded conservation",()=>{var random=new Random(1701);for(int i=0;i<1000;i++){int x=random.Next(1,10000);long n=random.Next(10000,100000);Assert(InstructionDraft.Distribute(n,Draft(x,10000-x).Allocations).Sum(r=>r.Units)==n);}});
Check("T25 hash vector and tamper",()=>{Assert(AuditHash.Digest("abc")=="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");var s=AuditHash.Canonical(a,1,AuditHash.Genesis,b,"PUBLISHED",a,DateTimeOffset.UnixEpoch,AuditHash.Digest("original"));Assert(AuditHash.Digest(s)!=AuditHash.Digest(s.Replace("PUBLISHED","REVOKED")));});
Check("claim requires both reviewed proofs",()=>{Assert(SuccessionRules.ClaimState(true,"APPROVED","PENDING")=="CLAIMED");Assert(SuccessionRules.ClaimState(true,"APPROVED","APPROVED")=="VERIFIED");});
Check("quorum does not bypass evidence or contest",()=>{Assert(SuccessionRules.CaseState(false,2,0,true)=="EVIDENCE_REVIEW");Assert(SuccessionRules.CaseState(true,1,0,true)=="GUARDIAN_REVIEW");Assert(SuccessionRules.CaseState(true,2,1,true)=="ON_HOLD");Assert(SuccessionRules.CaseState(true,2,0,true)=="POLICY_REVIEW");});
var ast=new PolicyConfig("AST",1,new DateOnly(2026,1,1),["DEATH","IDENTITY","DOCUMENT"],"representative",true,7,["PORTABILITY","REDEMPTION"],["AST-1"]);
var mer=new PolicyConfig("MER",1,new DateOnly(2026,1,1),["DEATH","IDENTITY","DOCUMENT","RESIDENCE"],"supervised",true,15,["PORTABILITY","REDEMPTION"],["MER-1"]);
var date=new DateOnly(2026,11,28);var adult=new DateOnly(1990,1,15);var minor=new DateOnly(2011,5,12);var approved=new HashSet<string>{"DEATH","IDENTITY","DOCUMENT"};
Check("AST adult seven days",()=>{var d=JurisdictionPolicy.Evaluate("AST","AST",adult,date,[ast,mer],approved,true);Assert(d.Outcome=="ELIGIBLE"&&d.ContestDays==7&&d.AllowedActions.Length==2);});
Check("MER residence and longer window",()=>{var d=JurisdictionPolicy.Evaluate("AST","MER",adult,date,[ast,mer],approved,true);Assert(d.Outcome=="REVIEW_REQUIRED"&&d.ContestDays==15&&d.MissingEvidence.Contains("RESIDENCE")&&d.AllowedActions.Length==0);});
Check("minor cannot receive directly",()=>{var d=JurisdictionPolicy.Evaluate("AST","MER",minor,date,[ast,mer],approved,true);Assert(d.RequiredDestination=="SUPERVISED"&&d.Reasons.Contains("MINOR_DIRECT_RECEIPT_DENIED")&&d.MissingEvidence.Contains("REPRESENTATION"));});
Check("unknown jurisdiction fail closed",()=>Assert(JurisdictionPolicy.Evaluate("AST","SOL",adult,date,[ast,mer],approved,true).Outcome=="REVIEW_REQUIRED"));
Check("unclaimed case not eligible",()=>Assert(JurisdictionPolicy.Evaluate("AST","AST",adult,date,[ast,mer],approved,false).Outcome=="REVIEW_REQUIRED"));
Check("new configured jurisdiction denial",()=>{var sol=new PolicyConfig("SOL",1,new DateOnly(2026,1,1),["RESIDENCE"],"deny",false,30,[],["SOL-1"]);Assert(JurisdictionPolicy.Evaluate("AST","SOL",adult,date,[ast,mer,sol],approved,true).Outcome=="DENIED");});
Check("versioned terms exact maturity",()=>{var terms=new FinancialTerms("DEMO",1,180,500,new DateOnly(2026,8,30));Assert(terms.Calculate("REDEMPTION",9600,1000,new DateOnly(2027,2,25)).FeeCents==480000);Assert(terms.Calculate("REDEMPTION",9600,1000,new DateOnly(2027,2,26)).FeeCents==0);});
Check("ledger plan separates assets",()=>{var entries=SettlementPlan.Build("REDEMPTION",Guid.NewGuid(),9600,new Redemption(9600000,480000,9120000));Assert(entries.Count==5&&entries.GroupBy(e=>e.Asset).All(g=>g.Sum(e=>e.Delta)==0));});
Check("case progress and terminal precedence",()=>{Assert(CaseProgress.Project(false,2,0,"APPROVED",2,0,true,true,false)=="CONTEST_WINDOW");Assert(CaseProgress.Project(false,2,0,"APPROVED",2,0,true,true,true)=="READY");Assert(CaseProgress.Project(false,2,2,"APPROVED",2,0,true,true,true)=="SETTLED");Assert(CaseProgress.Project(false,2,1,"APPROVED",2,1,true,true,true)=="ON_HOLD");});
Check("AN01 independent commitment vector",()=>{var nonce=Enumerable.Range(0,32).Select(x=>(byte)x).ToArray();var head=Enumerable.Repeat((byte)0xab,32).ToArray();var h=AnchorCommitment.Compute(nonce,42,head);Assert(h=="7ea06d71599d1b2adfe81c73e680f098806d367285a668e751d586c3ac06fc50");Assert(h!=AnchorCommitment.Compute(nonce,43,head));head[0]^=1;Assert(h!=AnchorCommitment.Compute(nonce,42,head));});
Check("T40 preflight is not a settlement decision",()=>{var people=new PlannedBeneficiary[]{new(a,"Clara","AST",adult,6000),new(b,"Miguel","MER",adult,4000)};var result=Preflight.Evaluate(true,people,3,"AST",date,[ast,mer]);Assert(result.Any(x=>x.Code=="RESIDENCE_FUTURE")&&result.All(x=>!x.Message.Contains("autorizado")));});
Check("T41 preflight restrictions and no plan",()=>{var people=new PlannedBeneficiary[]{new(a,"Lia","MER",minor,5000),new(b,"Theo","SOL",adult,5000)};var result=Preflight.Evaluate(true,people,3,"AST",date,[ast,mer]);Assert(result.Any(x=>x.Code=="REPRESENTATION_REQUIRED")&&result.Any(x=>x.Code=="JURISDICTION_UNKNOWN"));Assert(Preflight.Evaluate(false,[],0,"AST",date,[ast,mer]).Single().Code=="PLAN_REQUIRED");});
Check("AN05 local prefix detects rewritten chain and ignores later unanchored events",()=>{var nonce=Enumerable.Range(0,32).Select(x=>(byte)x).ToArray();AuditProofEvent E(long n,string prev,string facts){var canonical=AuditHash.Canonical(a,n,prev,b,"PUBLISHED",a,DateTimeOffset.UnixEpoch,AuditHash.Digest(facts));return new(n,canonical,facts,prev,AuditHash.Digest(canonical));}var first=E(1,AuditHash.Genesis,"original");var second=E(2,first.Hash,"second");var commitment=AnchorCommitment.Compute(nonce,2,Convert.FromHexString(second.Hash));Assert(AuditPrefixVerifier.Verify(a,[first,second,E(3,second.Hash,"later")],2,nonce,commitment).Valid);Assert(!AuditPrefixVerifier.Verify(a,[first],2,nonce,commitment).Valid);var replaced=E(1,AuditHash.Genesis,"rewritten");var replaced2=E(2,replaced.Hash,"second");Assert(AuditPrefixVerifier.Verify(a,[replaced,replaced2],2,nonce,commitment).Reason=="COMMITMENT_DIVERGED");Assert(!AuditPrefixVerifier.Verify(b,[first,second],2,nonce,commitment).Valid);});
Check("T16-T18 supervised policy requires representation and account",()=>{var all=new HashSet<string>{"DEATH","IDENTITY","DOCUMENT","RESIDENCE","REPRESENTATION","SUPERVISED_ACCOUNT"};var d=JurisdictionPolicy.Evaluate("AST","MER",minor,date,[ast,mer],all,true);Assert(d.Outcome=="ELIGIBLE"&&d.RequiredDestination=="SUPERVISED"&&d.AllowedActions.Length==2);all.Remove("SUPERVISED_ACCOUNT");d=JurisdictionPolicy.Evaluate("AST","MER",minor,date,[ast,mer],all,true);Assert(d.Outcome=="REVIEW_REQUIRED"&&d.MissingEvidence.Contains("SUPERVISED_ACCOUNT")&&d.AllowedActions.Length==0);});
Check("H08 supervised ledger never credits representative personal account",()=>{var link=Guid.NewGuid();var dest="SUPERVISED:"+link.ToString("D");var keep=SettlementPlan.Build("PORTABILITY",a,19000,new Redemption(0,0,0),link);Assert(keep.Count==2&&keep.Any(x=>x.Code==dest&&x.Asset=="UNITS"&&x.Delta==19000));var redeem=SettlementPlan.Build("REDEMPTION",a,19000,new Redemption(19000000,950000,18050000),link);Assert(redeem.Count==5&&redeem.Any(x=>x.Code==dest&&x.Asset=="USD_CENTS"&&x.Delta==18050000));Assert(!redeem.Any(x=>x.Code.StartsWith("BENEFICIARY:"))&&redeem.GroupBy(e=>e.Asset).All(g=>g.Sum(e=>e.Delta)==0));});
Check("audit shared validator checks metadata and malformed JSON",()=>{var facts="{}";var at=DateTimeOffset.UnixEpoch;var canonical=AuditHash.Canonical(a,1,AuditHash.Genesis,b,"PUBLISHED",a,at,AuditHash.Digest(facts));var e=new AuditProofEvent(1,canonical,facts,AuditHash.Genesis,AuditHash.Digest(canonical));Assert(AuditPrefixVerifier.ValidateEvent(a,1,AuditHash.Genesis,e,new(b,"PUBLISHED",a,at)) is null);Assert(AuditPrefixVerifier.ValidateEvent(a,1,AuditHash.Genesis,e,new(b,"PUBLISHED",a,at.AddSeconds(1)))=="COLUMN_DIVERGED");Assert(AuditPrefixVerifier.ValidateEvent(a,1,AuditHash.Genesis,e,new(a,"PUBLISHED",a,at))=="COLUMN_DIVERGED");var malformed=e with {CanonicalText="not-json",Hash=AuditHash.Digest("not-json")};Assert(AuditPrefixVerifier.ValidateEvent(a,1,AuditHash.Genesis,malformed)=="INVALID_EVENT");Assert(!AuditPrefixVerifier.VerifyChain(a,[e],2).Valid);});
Check("quote binding rejects changed context, version, money and exact expiry", () =>
{
    var now = DateTimeOffset.UnixEpoch;
    var expectation = new QuoteExpectation(a, 10, 1000, 2, "DEMO", 1, new Redemption(10000,500,9500), now);
    var quote = new QuoteSnapshot(a, 10, 1000, 10000, 500, 9500, now.AddMinutes(5), 2, "DEMO", 1);
    Assert(QuoteIntegrity.Matches(quote, expectation));
    foreach (var changed in new[] { quote with { Approval=b }, quote with { Units=9 }, quote with { Price=1001 },
        quote with { PriceVersion=1 }, quote with { PriceVersion=null }, quote with { TermsCode="OTHER" },
        quote with { TermsVersion=2 }, quote with { Expiry=now }, quote with { Gross=10001 },
        quote with { Fee=501 }, quote with { Net=9499 } })
        Assert(!QuoteIntegrity.Matches(changed, expectation));
});
Check("read-side claim visibility is fail-closed for nonowners and unverified finance", () =>
{
    Assert(ClaimVisibility.CanReadClaim("BENEFICIARY",a,a,b,null,"INVITED"));
    Assert(!ClaimVisibility.CanReadOpinion("BENEFICIARY",a,a,b,null,"INVITED"));
    Assert(!ClaimVisibility.CanReadClaim("BENEFICIARY",b,a,b,null,"VERIFIED"));
    Assert(!ClaimVisibility.CanReadClaim("FINANCIAL_AUTHORIZER",b,a,b,null,"CLAIMED"));
    Assert(ClaimVisibility.CanReadClaim("FINANCIAL_AUTHORIZER",b,a,b,null,"VERIFIED"));
    Assert(!ClaimVisibility.CanReadClaim("GUARDIAN",b,a,b,null,"VERIFIED"));
    Assert(!ClaimVisibility.CanReadClaim("REPRESENTATIVE",a,b,b,null,"VERIFIED"));
    Assert(ClaimVisibility.CanReadClaim("REPRESENTATIVE",a,b,b,b,"VERIFIED"));
    Assert(!ClaimVisibility.CanReadReservedUnits("BENEFICIARY","CLAIMED"));
    Assert(ClaimVisibility.CanReadReservedUnits("HOLDER","INVITED"));
});
Check("document exact contextual identity and tampered fields", () =>
{
    var c = new DocumentContext(a,b,"IDENTITY",b,"Clara",adult,"AST",date,null,null);
    var d = new DocumentContent(1,DocumentRules.Issuer,Guid.NewGuid(),a,b,"IDENTITY",b,"Clara",adult,"AST",null,null,null,null);
    Assert(DocumentRules.Validate(d,c).Length==0);
    Assert(DocumentRules.Validate(d with { Name=null },c).Contains("REQUIRED_FIELD_MISSING"));
    Assert(DocumentRules.Validate(d with { SubjectId=a },c).Contains("SUBJECT_MISMATCH"));
    Assert(DocumentRules.Validate(d with { Birth=minor },c).Contains("BIRTH_DATE_MISMATCH"));
    Assert(DocumentRules.Validate(d with { CaseId=b },c).Contains("CASE_OR_KIND_MISMATCH"));
});
Check("document death and residence contextual checks", () =>
{
    var c = new DocumentContext(a,null,"DEATH",a,"Helena",null,null,date,null,null);
    var d = new DocumentContent(1,DocumentRules.Issuer,Guid.NewGuid(),a,null,"DEATH",a,"Helena",null,null,date,null,null,null);
    Assert(DocumentRules.Validate(d,c).Length==0);
    Assert(DocumentRules.Validate(d with { EventDate=date.AddDays(-1) },c).Contains("EVENT_DATE_MISMATCH"));
    var r=c with { Kind="RESIDENCE",ClaimId=b,SubjectId=b,Name="Clara",Birth=adult,Jurisdiction="AST" };
    var rd=d with { Kind="RESIDENCE",ClaimId=b,SubjectId=b,Name="Clara",Birth=adult,Jurisdiction="MER",EventDate=null };
    Assert(DocumentRules.Validate(rd,r).Contains("JURISDICTION_MISMATCH"));
});
Check("document supervision binds current representative and destination", () =>
{
    var link=Guid.NewGuid();var rep=Guid.NewGuid();
    var c=new DocumentContext(a,b,"SUPERVISED_ACCOUNT",b,"Lia",minor,"MER",date,link,rep);
    var d=new DocumentContent(1,DocumentRules.Issuer,Guid.NewGuid(),a,b,"SUPERVISED_ACCOUNT",b,"Lia",minor,"MER",null,link,rep,"SUPERVISED:"+link.ToString("D"));
    Assert(DocumentRules.Validate(d,c).Length==0);
    Assert(DocumentRules.Validate(d with { RepresentativeId=a },c).Contains("REPRESENTATION_MISMATCH"));
    Assert(DocumentRules.Validate(d with { Destination="DIRECT" },c).Contains("DESTINATION_MISMATCH"));
});
Check("dossier is guidance, terminal and contest precedence", () =>
{
    var items=DossierProjection.Pending("OPERATOR","ON_HOLD",true,2,["VERIFIED"],[new("IDENTITY","PENDING",true)],false);
    Assert(items.Count==1&&items[0].Code=="CONTEST");
    Assert(DossierProjection.Pending("OPERATOR","SETTLED",true,2,["SETTLED"],[],false).Count==0);
    Assert(!DossierProjection.Pending("OPERATOR","EVIDENCE_REVIEW",false,0,[],[new("IDENTITY","PENDING",false)],false).Any(x=>x.Code=="REVIEW"));
    Assert(DossierProjection.Pending("BENEFICIARY","EVIDENCE_REVIEW",false,0,["CLAIMED"],[],false).Single().Code=="DOCUMENTS");
});
Console.WriteLine($"{count-failures}/{count} checks passed");return failures==0?0:1;