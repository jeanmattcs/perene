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
Console.WriteLine($"{count-failures}/{count} checks passed");return failures==0?0:1;