using System.Security.Cryptography;
using System.Text.Json;
using Npgsql;
using Perene.Domain;
using static Perene.Infrastructure.Sql;

using var stop = new CancellationTokenSource(TimeSpan.FromSeconds(90));
var ct = stop.Token;
try
{
    if (args.Length < 1)
        throw new ArgumentException("Commands: capture <workspace>, process, recheck <checkpoint>, verify <checkpoint>");
    var db = Environment.GetEnvironmentVariable("PERENE_ANCHOR_DB") ?? throw new InvalidOperationException("PERENE_ANCHOR_DB required");
    var contract = Environment.GetEnvironmentVariable("PERENE_LOCAL_CONTRACT") ?? throw new InvalidOperationException("PERENE_LOCAL_CONTRACT required");
    var publisher = Environment.GetEnvironmentVariable("PERENE_LOCAL_PUBLISHER") ?? throw new InvalidOperationException("PERENE_LOCAL_PUBLISHER required");
    var genesis = Environment.GetEnvironmentVariable("PERENE_LOCAL_GENESIS") ?? throw new InvalidOperationException("PERENE_LOCAL_GENESIS required");
    using var rpc = new LocalRpc(contract, publisher, genesis);
    await using var source = NpgsqlDataSource.Create(db);
    var store = new AnchorStore(source, rpc);
    object result = args[0] switch
    {
        "capture" when args.Length == 2 => await store.Capture(Guid.Parse(args[1]), ct),
        "process" when args.Length == 1 => await store.Process(ct),
        "recheck" when args.Length == 2 => await store.Recheck(Guid.Parse(args[1]), ct),
        "verify" when args.Length == 2 => await store.Verify(Guid.Parse(args[1]), ct),
        _ => throw new ArgumentException("Invalid command")};
    Console.WriteLine(JsonSerializer.Serialize(result));
    return 0;
}
catch (Exception e)
{
    Console.Error.WriteLine("Anchor command failed: " + e.GetType().Name);
    return 1;
}
