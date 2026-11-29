using Npgsql;
using Perene.Application;
using static Perene.Infrastructure.Sql;

namespace Perene.Infrastructure;
public sealed class SettlementWriter(NpgsqlConnection c, NpgsqlTransaction tx) : ISettlementWriter
{
    public async Task EnsureDestination(Guid w, Guid actor, Guid? representationId, CancellationToken ct)
    {
        var dest = representationId is Guid rep ? "SUPERVISED:" + rep.ToString("D") : "BENEFICIARY:" + actor.ToString("D");
        await LedgerStore.AddAccount(c, tx, w, dest, "UNITS", 0, ct);
        await LedgerStore.AddAccount(c, tx, w, dest, "USD_CENTS", 0, ct);
    }

    public async Task<bool> ApplyDelta(Guid w, LedgerDelta e, CancellationToken ct) => await Scalar(c, tx, "UPDATE account SET balance=balance+@d WHERE workspace_id=@w AND code=@c AND asset=@asset AND balance+@d>=0 RETURNING balance", ct, ("w", w), ("c", e.Code), ("asset", e.Asset), ("d", e.Delta))is not null;
    public async Task Record(SettlementCommand v, Guid order, Guid batch, IReadOnlyList<LedgerDelta> entries, CancellationToken ct)
    {
        await Exec(c, tx, "INSERT INTO settlement_order(workspace_id,id,claim_id,quote_id,actor_id,idempotency_key,action,executed_at) VALUES(@w,@id,@cl,@q,@a,@key,@act,@n)", ct, ("w", v.Workspace), ("id", order), ("cl", v.Claim), ("q", v.Quote), ("a", v.Actor), ("key", v.IdempotencyKey), ("act", v.Action), ("n", v.Now));
        await Exec(c, tx, "INSERT INTO ledger_batch(workspace_id,id,order_id) VALUES(@w,@b,@o)", ct, ("w", v.Workspace), ("b", batch), ("o", order));
        foreach (var e in entries)
            await Exec(c, tx, "INSERT INTO ledger_entry(workspace_id,batch_id,code,asset,delta) VALUES(@w,@b,@c,@a,@d)", ct, ("w", v.Workspace), ("b", batch), ("c", e.Code), ("a", e.Asset), ("d", e.Delta));
        await Exec(c, tx, "UPDATE claim SET state='SETTLED' WHERE workspace_id=@w AND id=@cl", ct, ("w", v.Workspace), ("cl", v.Claim));
        await Exec(c, tx, "UPDATE succession_case SET version=version+1 WHERE workspace_id=@w AND id=@k", ct, ("w", v.Workspace), ("k", v.Case));
        // Capture the exact review chain used by this executed quote, not current mutable state.
        object authorization;
        await using (var cmd = Cmd(c,tx,"SELECT cw.opinion_id,cw.closes_at,ap.id,ap.approved_at,qa.authorized_at,reviewer.display_name,authorizer.display_name FROM quote q JOIN approval ap ON ap.workspace_id=q.workspace_id AND ap.id=q.approval_id JOIN contest_window cw ON cw.workspace_id=ap.workspace_id AND cw.id=ap.window_id JOIN quote_authorization qa ON qa.workspace_id=q.workspace_id AND qa.quote_id=q.id JOIN actor reviewer ON reviewer.workspace_id=ap.workspace_id AND reviewer.id=ap.approved_by JOIN actor authorizer ON authorizer.workspace_id=qa.workspace_id AND authorizer.id=qa.actor_id WHERE q.workspace_id=@w AND q.id=@q",("w",v.Workspace),("q",v.Quote)))
        await using (var r = await cmd.ExecuteReaderAsync(ct))
        {
            if (!await r.ReadAsync(ct)) throw new InvalidOperationException("Executed quote authorization missing");
            authorization = new { opinionId=r.GetGuid(0), contestClosedAt=r.GetDateTime(1), approvalId=r.GetGuid(2),
                institutionalApprovedAt=r.GetDateTime(3), financialAuthorizedAt=r.GetDateTime(4), institutionalReviewer=r.GetString(5), financialAuthorizer=r.GetString(6) };
        }
        await DocumentActStore.Record(c, tx, v.Workspace, v.Actor, "SETTLEMENT_EXECUTED", order, v.Claim, new { claimId = v.Claim, quoteId = v.Quote, action = v.Action, units = v.Units, Gross = v.Money.GrossCents, Fee = v.Money.FeeCents, Net = v.Money.NetCents, batch, destinationKind = v.RepresentationId is null ? "DIRECT" : "SUPERVISED", destinationId = v.RepresentationId, context = v.ContextDigest, authorization }, ct);
    }
}
