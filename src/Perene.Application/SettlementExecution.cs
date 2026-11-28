using Perene.Domain;

namespace Perene.Application;
public sealed record SettlementCommand(Guid Workspace, Guid Actor, Guid Case, Guid Claim, Guid Quote, Guid IdempotencyKey, string Action, long Units, Redemption Money, string ContextDigest, DateTimeOffset Now, Guid? RepresentationId = null);
public interface ISettlementWriter
{
    Task EnsureDestination(Guid workspace, Guid actor, Guid? representationId, CancellationToken ct);
    Task<bool> ApplyDelta(Guid workspace, LedgerDelta delta, CancellationToken ct);
    Task Record(SettlementCommand command, Guid order, Guid batch, IReadOnlyList<LedgerDelta> entries, CancellationToken ct);
}

public static class SettlementExecution
{
    // Authorization and transaction acquisition precede this use case.
    // Caller must roll back the entire transaction if no order is returned.
    public static async Task<Guid?> Run(SettlementCommand command, ISettlementWriter writer, CancellationToken ct)
    {
        var entries = SettlementPlan.Build(command.Action, command.Actor, command.Units, command.Money, command.RepresentationId);
        await writer.EnsureDestination(command.Workspace, command.Actor, command.RepresentationId, ct);
        foreach (var entry in entries)
            if (!await writer.ApplyDelta(command.Workspace, entry, ct))
                return null;
        var order = Guid.NewGuid();
        var batch = Guid.NewGuid();
        await writer.Record(command, order, batch, entries, ct);
        return order;
    }
}
