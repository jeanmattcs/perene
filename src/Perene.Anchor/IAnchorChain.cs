// The worker coordinates persistence and chain operations through this local-chain port.
internal sealed record AnchorProof(string TxHash, string BlockHash, long BlockNumber, bool Confirmed);
internal interface IAnchorChain
{
    string Contract { get; }

    string Publisher { get; }

    string Genesis { get; }

    Task Init();
    Task<AnchorProof?> Find(string commitment);
    Task<bool> Member(string commitment);
    Task<string> Publish(string commitment);
}
