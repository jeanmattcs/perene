using System.Security.Cryptography;
using System.Text.Json;

namespace Perene.Domain;
public sealed record AuditProofEvent(long Sequence, string CanonicalText, string FactsText, string PreviousHash, string Hash);
public sealed record AuditEventMetadata(Guid Actor, string Action, Guid Resource, DateTimeOffset OccurredAt);
public sealed record PrefixVerification(bool Valid, string Reason, long VerifiedThrough);
public sealed record ChainVerification(bool Valid, string Reason, long VerifiedThrough, string Head);
/// <summary>Shared verification rules for the database projection and an externally anchored prefix.</summary>
public static class AuditPrefixVerifier
{
    public static string? ValidateEvent(Guid workspace, long sequence, string head, AuditProofEvent item, AuditEventMetadata? metadata = null)
    {
        if (item.Sequence != sequence || item.PreviousHash != head || !IsHash(item.Hash) || AuditHash.Digest(item.CanonicalText) != item.Hash)
            return "CHAIN_DIVERGED";
        try
        {
            using var json = JsonDocument.Parse(item.CanonicalText);
            var root = json.RootElement;
            if (root.GetProperty("version").GetInt32() != 1 || root.GetProperty("workspace").GetString() != workspace.ToString("D") || root.GetProperty("seq").GetInt64() != item.Sequence || root.GetProperty("previous").GetString() != head || root.GetProperty("factsDigest").GetString() != AuditHash.Digest(item.FactsText))
                return "FACTS_DIVERGED";
            var actor = root.GetProperty("actor").GetGuid();
            var action = root.GetProperty("action").GetString();
            var resource = root.GetProperty("resource").GetGuid();
            var occurredAt = root.GetProperty("occurredAt").GetDateTimeOffset();
            if (action is null)
                return "INVALID_EVENT";
            if (metadata is not null && (metadata.Actor != actor || metadata.Action != action || metadata.Resource != resource || Math.Abs(metadata.OccurredAt.UtcTicks - occurredAt.UtcTicks) > 9))
                return "COLUMN_DIVERGED";
            var canonical = AuditHash.Canonical(workspace, sequence, head, actor, action, resource, occurredAt, AuditHash.Digest(item.FactsText));
            return canonical == item.CanonicalText ? null : "CANONICAL_DIVERGED";
        }
        catch (Exception e)when (e is JsonException or InvalidOperationException or KeyNotFoundException or FormatException or ArgumentException)
        {
            return "INVALID_EVENT";
        }
    }

    public static ChainVerification VerifyChain(Guid workspace, IEnumerable<AuditProofEvent> events, long expectedSequence)
    {
        if (expectedSequence < 0)
            return new(false, "INVALID_CHECKPOINT", 0, AuditHash.Genesis);
        long seq = 0;
        var head = AuditHash.Genesis;
        foreach (var item in events)
        {
            if (seq == expectedSequence)
                break;
            var error = ValidateEvent(workspace, seq + 1, head, item);
            if (error is not null)
                return new(false, error, seq, head);
            seq = item.Sequence;
            head = item.Hash;
        }

        return seq == expectedSequence ? new(true, "CONSISTENT_PREFIX", seq, head) : new(false, "PREFIX_INCOMPLETE", seq, head);
    }

    // This verifies a prefix relative to an externally supplied commitment; it does not query a chain.
    public static PrefixVerification Verify(Guid workspace, IEnumerable<AuditProofEvent> events, ulong expectedSequence, ReadOnlySpan<byte> nonce, string expectedCommitment)
    {
        if (expectedSequence == 0 || expectedSequence > long.MaxValue || nonce.Length != 32 || !IsHash(expectedCommitment))
            return new(false, "INVALID_CHECKPOINT", 0);
        var chain = VerifyChain(workspace, events, (long)expectedSequence);
        if (!chain.Valid)
            return new(false, chain.Reason, chain.VerifiedThrough);
        var computed = AnchorCommitment.Compute(nonce, expectedSequence, Convert.FromHexString(chain.Head));
        var matches = CryptographicOperations.FixedTimeEquals(Convert.FromHexString(computed), Convert.FromHexString(expectedCommitment));
        return matches ? new(true, "MATCHES_REFERENCE", chain.VerifiedThrough) : new(false, "COMMITMENT_DIVERGED", chain.VerifiedThrough);
    }

    private static bool IsHash(string? s) => s is { Length: 64 } && s.All(x => x is >= '0' and <= '9' or >= 'a' and <= 'f');
}
