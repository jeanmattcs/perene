using System.Text.Json;
using System.Net;
using System.Net.Http.Json;
using System.Globalization;

internal sealed class LocalRpc : IAnchorChain, IDisposable
{
    readonly HttpClient http = new(new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false })
    {
        BaseAddress = new Uri("http://127.0.0.1:8547"),
        Timeout = TimeSpan.FromSeconds(5)
    };
    public string Contract { get; }
    public string Publisher { get; }
    public string Genesis { get; private set; } = "";

    string publishSelector = "", readSelector = "", eventTopic = "";
    public LocalRpc(string contract, string publisher, string genesis)
    {
        Contract = Address(contract);
        Publisher = Address(publisher);
        Genesis = genesis.Length == 66 && genesis.StartsWith("0x") && genesis[2..].All(Uri.IsHexDigit) ? genesis.ToLowerInvariant() : throw new ArgumentException("Invalid genesis");
    }

    static string Address(string s) => s.Length == 42 && s.StartsWith("0x") && s[2..].All(Uri.IsHexDigit) ? s.ToLowerInvariant() : throw new ArgumentException("Invalid address");
    public async Task<JsonElement> Call(string method, params object[] parameters)
    {
        using var response = await http.PostAsJsonAsync("", new { jsonrpc = "2.0", id = 1, method, @params = parameters });
        response.EnsureSuccessStatusCode();
        using var d = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        if (d.RootElement.TryGetProperty("error", out _))
            throw new InvalidOperationException("RPC_REJECTED");
        return d.RootElement.GetProperty("result").Clone();
    }

    static string Hex(JsonElement e) => e.GetString() ?? throw new InvalidOperationException("RPC_INVALID");
    static long Num(JsonElement e) => long.Parse(Hex(e).AsSpan(2), NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture);
    static bool Eq(JsonElement obj, string key, string expected) => obj.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String && string.Equals(v.GetString(), expected, StringComparison.OrdinalIgnoreCase);
    async Task<string> Signature(string s) => Hex(await Call("web3_sha3", "0x" + Convert.ToHexStringLower(System.Text.Encoding.ASCII.GetBytes(s))));
    public async Task Init()
    {
        if (!Hex(await Call("web3_clientVersion")).Contains("anvil", StringComparison.OrdinalIgnoreCase) || Num(await Call("eth_chainId")) != 11155111)
            throw new InvalidOperationException("LOCAL_EVM_REQUIRED");
        if (!string.Equals(Genesis, Hex((await Call("eth_getBlockByNumber", "0x0", false)).GetProperty("hash")), StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("GENESIS_MISMATCH");
        if (Hex(await Call("eth_getCode", Contract, "latest")) == "0x")
            throw new InvalidOperationException("CONTRACT_NOT_FOUND");
        var selector = (await Signature("publisher()"))[..10];
        var actual = Hex(await Call("eth_call", new { to = Contract, data = selector }, "latest"));
        if (!actual.EndsWith(Publisher[2..], StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("PUBLISHER_MISMATCH");
        publishSelector = (await Signature("publish(bytes32)"))[..10];
        readSelector = (await Signature("anchored(bytes32)"))[..10];
        eventTopic = await Signature("Anchored(bytes32)");
    }

    public async Task<AnchorProof?> Find(string commitment)
    {
        // The bounded synthetic local chain is the only supported adapter. No public RPC or signer.
        var topic = "0x" + commitment;
        var logs = await Call("eth_getLogs", new { address = Contract, fromBlock = "0x0", toBlock = "latest", topics = new[] { eventTopic, topic } });
        var matches = logs.EnumerateArray().Where(x => !x.TryGetProperty("removed", out var removed) || !removed.GetBoolean()).ToArray();
        if (matches.Length == 0)
            return null;
        if (matches.Length != 1)
            throw new InvalidOperationException("AMBIGUOUS_EVENT");
        var l = matches[0];
        var tx = Hex(l.GetProperty("transactionHash"));
        var blockHash = Hex(l.GetProperty("blockHash"));
        var number = Num(l.GetProperty("blockNumber"));
        var receipt = await Call("eth_getTransactionReceipt", tx);
        if (receipt.ValueKind == JsonValueKind.Null || !Eq(receipt, "status", "0x1") || !Eq(receipt, "blockHash", blockHash) || !Eq(receipt, "to", Contract) || !Eq(receipt, "from", Publisher) || !Eq(receipt, "transactionHash", tx) || Num(receipt.GetProperty("blockNumber")) != number)
            return null;
        var eventMatches = receipt.GetProperty("logs").EnumerateArray().Count(x => Eq(x, "address", Contract) && x.GetProperty("topics").EnumerateArray().Select(Hex).SequenceEqual(new[] { eventTopic, topic }, StringComparer.OrdinalIgnoreCase));
        if (eventMatches != 1)
            throw new InvalidOperationException("RECEIPT_EVENT_MISMATCH");
        var transaction = await Call("eth_getTransactionByHash", tx);
        if (transaction.ValueKind == JsonValueKind.Null || !Eq(transaction, "input", publishSelector + commitment) || !Eq(transaction, "from", Publisher) || !Eq(transaction, "to", Contract))
            throw new InvalidOperationException("TRANSACTION_MISMATCH");
        var block = await Call("eth_getBlockByNumber", "0x" + number.ToString("x", CultureInfo.InvariantCulture), false);
        if (block.ValueKind == JsonValueKind.Null || !Eq(block, "hash", blockHash))
            return null;
        var membership = Hex(await Call("eth_call", new { to = Contract, data = readSelector + commitment }, "latest"));
        if (membership.Length != 66 || !membership.StartsWith("0x") || !membership.EndsWith("1") || membership[2..^1].Any(c => c != '0'))
            throw new InvalidOperationException("MEMBERSHIP_MISMATCH");
        var tip = Num(await Call("eth_blockNumber"));
        return new(tx.ToLowerInvariant(), blockHash.ToLowerInvariant(), number, tip >= number + 1);
    }

    public async Task<bool> Member(string commitment)
    {
        var result = Hex(await Call("eth_call", new { to = Contract, data = readSelector + commitment }, "latest"));
        return result.Length == 66 && result[2..^1].All(c => c == '0') && result[^1] == '1';
    }

    public async Task<string> Publish(string commitment) => Hex(await Call("eth_sendTransaction", new { from = Publisher, to = Contract, data = publishSelector + commitment, gas = "0x493e0" })).ToLowerInvariant();
    public void Dispose() => http.Dispose();
}
