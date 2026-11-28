using System.Security.Cryptography;
using System.Text.Json;
using Npgsql;
using Perene.Domain;
using static Perene.Infrastructure.Sql;

internal sealed class AnchorStore(NpgsqlDataSource source, IAnchorChain rpc)
{
    sealed record Checkpoint(Guid Workspace, Guid Id, long Sequence, string Head, byte[] Nonce, string Commitment, string Genesis, string Contract, string Publisher, string Status, int Attempts, Guid? Lease, string? TxHash, string? BlockHash);
    sealed class AuditDivergence(string reason, long through) : Exception(reason)
    {
        public long Through { get; } = through;
    }

    static object DbValue(object? v) => v ?? DBNull.Value;
    async Task<List<AuditProofEvent>> ReadPrefix(NpgsqlConnection c, NpgsqlTransaction tx, Guid workspace, long sequence, CancellationToken ct)
    {
        var events = new List<AuditProofEvent>();
        await using var cmd = Cmd(c, tx, "SELECT seq,canonical_text,facts_text,previous_hash,hash,actor_id,action,resource_id,occurred_at FROM audit_event WHERE workspace_id=@w AND seq<=@s ORDER BY seq", ("w", workspace), ("s", sequence));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
        {
            var item = new AuditProofEvent(r.GetInt64(0), r.GetString(1), r.GetString(2), r.GetString(3), r.GetString(4));
            var metadata = new AuditEventMetadata(r.GetGuid(5), r.GetString(6), r.GetGuid(7), new DateTimeOffset(r.GetDateTime(8), TimeSpan.Zero));
            var previous = events.Count == 0 ? AuditHash.Genesis : events[^1].Hash;
            var error = AuditPrefixVerifier.ValidateEvent(workspace, events.Count + 1, previous, item, metadata);
            if (error is not null)
                throw new AuditDivergence(error, events.Count);
            events.Add(item);
        }

        return events;
    }

    public async Task<object> Capture(Guid workspace, CancellationToken ct)
    {
        await rpc.Init();
        await using var c = await source.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        long seq;
        string head;
        await using (var cmd = Cmd(c, tx, "SELECT seq,head FROM public.perene_anchor_lock_workspace(@w)", ("w", workspace)))
        await using (var r = await cmd.ExecuteReaderAsync(ct))
        {
            if (!await r.ReadAsync(ct))
                throw new InvalidOperationException("WORKSPACE_UNAVAILABLE");
            seq = r.GetInt64(0);
            head = r.GetString(1);
        }

        if (seq is < 1 or > 10000)
            throw new InvalidOperationException("PREFIX_LIMIT");
        var existing = await Scalar(c, tx, "SELECT id FROM audit_checkpoint WHERE workspace_id=@w AND seq=@s AND network='LOCAL_EVM' AND chain_id=11155111 AND contract=@c AND genesis_hash=@g", ct, ("w", workspace), ("s", seq), ("c", rpc.Contract), ("g", rpc.Genesis));
        if (existing is Guid id)
        {
            await tx.CommitAsync(ct);
            return new
            {
                id,
                replayed = true
            };
        }

        var nonce = RandomNumberGenerator.GetBytes(32);
        var commitment = AnchorCommitment.Compute(nonce, (ulong)seq, Convert.FromHexString(head));
        var prefix = await ReadPrefix(c, tx, workspace, seq, ct);
        if (!AuditPrefixVerifier.Verify(workspace, prefix, (ulong)seq, nonce, commitment).Valid)
            throw new InvalidOperationException("AUDIT_DIVERGED");
        var checkpoint = Guid.NewGuid();
        await Exec(c, tx, "INSERT INTO audit_checkpoint(workspace_id,id,seq,head,nonce,commitment,network,chain_id,contract,publisher,genesis_hash) VALUES(@w,@id,@s,@h,@n,@co,'LOCAL_EVM',11155111,@c,@p,@g)", ct, ("w", workspace), ("id", checkpoint), ("s", seq), ("h", head), ("n", nonce), ("co", commitment), ("c", rpc.Contract), ("p", rpc.Publisher), ("g", rpc.Genesis));
        await Exec(c, tx, "INSERT INTO audit_anchor_outbox(workspace_id,checkpoint_id) VALUES(@w,@id)", ct, ("w", workspace), ("id", checkpoint));
        await tx.CommitAsync(ct);
        return new
        {
            id = checkpoint,
            sequence = seq,
            commitment,
            status = "PENDING",
            network = "LOCAL_EVM",
            replayed = false
        };
    }

    static Checkpoint Row(NpgsqlDataReader r) => new(r.GetGuid(0), r.GetGuid(1), r.GetInt64(2), r.GetString(3), (byte[])r[4], r.GetString(5), r.GetString(6), r.GetString(7), r.GetString(8), r.GetString(9), r.GetInt32(10), r.IsDBNull(11) ? null : r.GetGuid(11), r.IsDBNull(12) ? null : r.GetString(12), r.IsDBNull(13) ? null : r.GetString(13));
    const string Columns = "c.workspace_id,c.id,c.seq,c.head,c.nonce,c.commitment,c.genesis_hash,c.contract,c.publisher,o.status,o.attempts,o.lease_token,o.tx_hash,o.block_hash";
    async Task<Checkpoint?> Read(Guid id, CancellationToken ct)
    {
        await using var c = await source.OpenConnectionAsync(ct);
        await using var cmd = Cmd(c, null, "SELECT " + Columns + " FROM audit_checkpoint c JOIN audit_anchor_outbox o ON o.workspace_id=c.workspace_id AND o.checkpoint_id=c.id WHERE c.id=@id AND c.genesis_hash=@g AND c.contract=@co AND c.publisher=@p", ("id", id), ("g", rpc.Genesis), ("co", rpc.Contract), ("p", rpc.Publisher));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        return await r.ReadAsync(ct) ? Row(r) : null;
    }

    async Task<Checkpoint?> Lease(CancellationToken ct)
    {
        await using var c = await source.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        await Exec(c, tx, "UPDATE audit_anchor_outbox o SET status='FAILED',lease_token=NULL,lease_until=NULL,last_error='ATTEMPT_LIMIT' FROM audit_checkpoint c WHERE c.workspace_id=o.workspace_id AND c.id=o.checkpoint_id AND c.genesis_hash=@g AND c.contract=@co AND c.publisher=@p AND o.status IN ('PENDING','SUBMITTED','RETRYABLE_ERROR') AND o.attempts>=5 AND (o.lease_until IS NULL OR o.lease_until<=clock_timestamp()) AND o.next_attempt_at<=clock_timestamp()", ct, ("g", rpc.Genesis), ("co", rpc.Contract), ("p", rpc.Publisher));
        var lease = Guid.NewGuid();
        await using var cmd = Cmd(c, tx, "WITH chosen AS (SELECT o.workspace_id,o.checkpoint_id FROM audit_anchor_outbox o JOIN audit_checkpoint c ON c.workspace_id=o.workspace_id AND c.id=o.checkpoint_id WHERE c.genesis_hash=@g AND c.contract=@co AND c.publisher=@p AND o.status IN ('PENDING','SUBMITTED','RETRYABLE_ERROR') AND o.next_attempt_at<=clock_timestamp() AND (o.lease_until IS NULL OR o.lease_until<=clock_timestamp()) AND o.attempts<5 ORDER BY o.next_attempt_at,o.checkpoint_id LIMIT 1 FOR UPDATE OF o SKIP LOCKED), updated AS (UPDATE audit_anchor_outbox o SET lease_token=@l,lease_until=clock_timestamp()+interval '120 seconds',attempts=attempts+1 FROM chosen s WHERE o.workspace_id=s.workspace_id AND o.checkpoint_id=s.checkpoint_id RETURNING o.*) SELECT " + Columns + " FROM updated o JOIN audit_checkpoint c ON c.workspace_id=o.workspace_id AND c.id=o.checkpoint_id", ("g", rpc.Genesis), ("co", rpc.Contract), ("p", rpc.Publisher), ("l", lease));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        var row = await r.ReadAsync(ct) ? Row(r) : null;
        await r.DisposeAsync();
        await tx.CommitAsync(ct);
        return row;
    }

    async Task<string> Finish(Checkpoint p, string status, AnchorProof? proof, string? txHash, string? error, CancellationToken ct)
    {
        await using var c = await source.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        var retry = status == "RETRYABLE_ERROR";
        if (retry && p.Attempts >= 5)
            status = "FAILED";
        // Nullable non-UUID parameters are cast explicitly; do not use Sql.Cmd's UUID-null convention.
        await using var cmd = c.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "UPDATE audit_anchor_outbox SET status=@s,tx_hash=@t,block_hash=@b,block_number=@n,last_error=@e,lease_token=NULL,lease_until=NULL,next_attempt_at=clock_timestamp()+make_interval(secs=>@delay) WHERE workspace_id=@w AND checkpoint_id=@id AND lease_token=@l AND lease_until>clock_timestamp()";
        cmd.Parameters.AddWithValue("s", status);
        cmd.Parameters.AddWithValue("t", NpgsqlTypes.NpgsqlDbType.Text, DbValue(proof?.TxHash ?? txHash));
        cmd.Parameters.AddWithValue("b", NpgsqlTypes.NpgsqlDbType.Text, DbValue(proof?.BlockHash));
        cmd.Parameters.AddWithValue("n", NpgsqlTypes.NpgsqlDbType.Bigint, DbValue(proof?.BlockNumber));
        cmd.Parameters.AddWithValue("e", NpgsqlTypes.NpgsqlDbType.Text, DbValue(error));
        cmd.Parameters.AddWithValue("delay", retry ? Math.Min(60, 1 << p.Attempts) + Random.Shared.Next(0, 3) : 2);
        cmd.Parameters.AddWithValue("w", p.Workspace);
        cmd.Parameters.AddWithValue("id", p.Id);
        cmd.Parameters.AddWithValue("l", p.Lease!.Value);
        var count = await cmd.ExecuteNonQueryAsync(ct);
        await tx.CommitAsync(ct);
        return count == 1 ? status : "LEASE_LOST";
    }

    public async Task<object> Process(CancellationToken ct)
    {
        var p = await Lease(ct);
        if (p is null)
            return new
            {
                status = "NO_DUE_CHECKPOINT"
            };
        string? hash = p.TxHash;
        try
        {
            await rpc.Init();
            var proof = await rpc.Find(p.Commitment);
            if (proof is null)
            {
                // Reconcile membership first. If an event cannot be located, never blindly resend.
                if (await rpc.Member(p.Commitment))
                    throw new InvalidOperationException("MEMBER_WITHOUT_PROOF");
                hash = await rpc.Publish(p.Commitment);
                proof = await rpc.Find(p.Commitment);
            }

            var status = await Finish(p, proof?.Confirmed == true ? "CONFIRMED" : "SUBMITTED", proof, hash, null, ct);
            return new
            {
                id = p.Id,
                status,
                network = "LOCAL_EVM",
                txHash = proof?.TxHash ?? hash
            };
        }
        catch (Exception e)when (e is not OperationCanceledException)
        {
            var status = await Finish(p, "RETRYABLE_ERROR", null, hash, "RPC_OR_PROOF_ERROR", ct);
            return new
            {
                id = p.Id,
                status,
                network = "LOCAL_EVM"
            };
        }
    }

    public async Task<object> Recheck(Guid id, CancellationToken ct)
    {
        var p = await Read(id, ct) ?? throw new InvalidOperationException("CHECKPOINT_NOT_FOUND");
        if (p.Status != "CONFIRMED")
            return new
            {
                id,
                status = p.Status,
                network = "LOCAL_EVM"
            };
        AnchorProof? proof;
        try
        {
            await rpc.Init();
            proof = await rpc.Find(p.Commitment);
        }
        catch (Exception e)when (e is not OperationCanceledException)
        {
            return new
            {
                id,
                status = "VERIFICATION_UNAVAILABLE",
                network = "LOCAL_EVM"
            };
        }

        if (proof?.Confirmed == true && proof.TxHash == p.TxHash && proof.BlockHash == p.BlockHash)
            return new
            {
                id,
                status = "CONFIRMED",
                network = "LOCAL_EVM"
            };
        await using var c = await source.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(ct);
        await Exec(c, tx, "UPDATE audit_anchor_outbox SET status='RETRYABLE_ERROR',attempts=0,next_attempt_at=clock_timestamp(),tx_hash=NULL,block_hash=NULL,block_number=NULL,last_error='CHAIN_REFERENCE_CHANGED' WHERE workspace_id=@w AND checkpoint_id=@id AND status='CONFIRMED' AND tx_hash=@t", ct, ("w", p.Workspace), ("id", p.Id), ("t", p.TxHash!));
        await tx.CommitAsync(ct);
        return new
        {
            id,
            status = "REFERENCE_CHANGED",
            network = "LOCAL_EVM"
        };
    }

    public async Task<object> Verify(Guid id, CancellationToken ct)
    {
        var p = await Read(id, ct) ?? throw new InvalidOperationException("CHECKPOINT_NOT_FOUND");
        await using var c = await source.OpenConnectionAsync(ct);
        await using var tx = await c.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        PrefixVerification local;
        try
        {
            var prefix = await ReadPrefix(c, tx, p.Workspace, p.Sequence, ct);
            local = AuditPrefixVerifier.Verify(p.Workspace, prefix, (ulong)p.Sequence, p.Nonce, p.Commitment);
        }
        catch (AuditDivergence e)
        {
            local = new(false, e.Message, e.Through);
        }

        await tx.CommitAsync(ct);
        AnchorProof? proof;
        try
        {
            await rpc.Init();
            proof = await rpc.Find(p.Commitment);
        }
        catch (Exception e)when (e is not OperationCanceledException)
        {
            return new
            {
                id,
                local.Valid,
                local.Reason,
                local.VerifiedThrough,
                network = "LOCAL_EVM",
                status = "VERIFICATION_UNAVAILABLE"
            };
        }

        return new
        {
            id,
            local.Valid,
            local.Reason,
            local.VerifiedThrough,
            network = "LOCAL_EVM",
            status = proof?.Confirmed == true ? "CONFIRMED" : proof is null ? "NOT_ANCHORED" : "SUBMITTED",
            commitment = p.Commitment
        };
    }
}
