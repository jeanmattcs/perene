using System.Security.Cryptography;
using System.Text.Json;
namespace Perene.Domain;
public sealed record AuditProofEvent(long Sequence,string CanonicalText,string FactsText,string PreviousHash,string Hash);
public sealed record PrefixVerification(bool Valid,string Reason,long VerifiedThrough);
public static class AuditPrefixVerifier
{
 // This verifies a prefix relative to an externally supplied commitment; it does not query a chain.
 public static PrefixVerification Verify(Guid workspace,IEnumerable<AuditProofEvent> events,ulong expectedSequence,ReadOnlySpan<byte> nonce,string expectedCommitment)
 {
  if(expectedSequence==0||expectedSequence>long.MaxValue||nonce.Length!=32||!IsHash(expectedCommitment))return new(false,"INVALID_CHECKPOINT",0);
  long seq=0;var head=AuditHash.Genesis;
  foreach(var item in events)
  {
   if((ulong)seq==expectedSequence)break;
   if(item.Sequence!=seq+1||item.PreviousHash!=head||!IsHash(item.Hash)||AuditHash.Digest(item.CanonicalText)!=item.Hash)return new(false,"CHAIN_DIVERGED",seq);
   try{
    using var json=JsonDocument.Parse(item.CanonicalText);
    var root=json.RootElement;
    if(root.GetProperty("version").GetInt32()!=1||root.GetProperty("workspace").GetString()!=workspace.ToString("D")||root.GetProperty("seq").GetInt64()!=item.Sequence||root.GetProperty("previous").GetString()!=head||root.GetProperty("factsDigest").GetString()!=AuditHash.Digest(item.FactsText))return new(false,"FACTS_DIVERGED",seq);
    var canonical=AuditHash.Canonical(workspace,item.Sequence,head,root.GetProperty("actor").GetGuid(),root.GetProperty("action").GetString()!,root.GetProperty("resource").GetGuid(),root.GetProperty("occurredAt").GetDateTimeOffset(),root.GetProperty("factsDigest").GetString()!);
    if(canonical!=item.CanonicalText)return new(false,"CANONICAL_DIVERGED",seq);
   }catch(Exception e) when(e is JsonException or InvalidOperationException or KeyNotFoundException or FormatException or ArgumentException){return new(false,"INVALID_EVENT",seq);}
   seq=item.Sequence;head=item.Hash;
  }
  if((ulong)seq!=expectedSequence)return new(false,"PREFIX_INCOMPLETE",seq);
  var computed=AnchorCommitment.Compute(nonce,expectedSequence,Convert.FromHexString(head));
  var matches=CryptographicOperations.FixedTimeEquals(Convert.FromHexString(computed),Convert.FromHexString(expectedCommitment));
  return matches?new(true,"MATCHES_REFERENCE",seq):new(false,"COMMITMENT_DIVERGED",seq);
 }
 static bool IsHash(string? s)=>s is {Length:64}&&s.All(x=>x is >= '0' and <= '9' or >= 'a' and <= 'f');
}
