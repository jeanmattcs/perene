using System.Buffers.Binary;
using System.Security.Cryptography;

namespace Perene.Domain;
public static class AnchorCommitment
{
    // Fixed width preimage; not a transaction or confirmation.
    public static string Compute(ReadOnlySpan<byte> nonce, ulong sequence, ReadOnlySpan<byte> head)
    {
        if (nonce.Length != 32 || head.Length != 32 || sequence == 0)
            throw new ArgumentException("Invalid checkpoint");
        ReadOnlySpan<byte> domain = "PERENE-AUDIT-V1"u8;
        Span<byte> preimage = stackalloc byte[domain.Length + 32 + 8 + 32];
        domain.CopyTo(preimage);
        nonce.CopyTo(preimage[domain.Length..]);
        BinaryPrimitives.WriteUInt64BigEndian(preimage.Slice(domain.Length + 32, 8), sequence);
        head.CopyTo(preimage[(domain.Length + 40)..]);
        return Convert.ToHexStringLower(SHA256.HashData(preimage));
    }
}
