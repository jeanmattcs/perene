using Npgsql;

namespace Perene.Infrastructure;
public static class Sql
{
    public static NpgsqlCommand Cmd(NpgsqlConnection c, NpgsqlTransaction? t, string sql, params (string Name, object Value)[] p)
    {
        var cmd = c.CreateCommand();
        cmd.Transaction = t;
        cmd.CommandText = sql;
        foreach (var x in p)
        {
            if (x.Value is DBNull)
                cmd.Parameters.AddWithValue(x.Name, NpgsqlTypes.NpgsqlDbType.Uuid, x.Value);
            else
                cmd.Parameters.AddWithValue(x.Name, x.Value);
        }

        return cmd;
    }

    public static async Task<object?> Scalar(NpgsqlConnection c, NpgsqlTransaction? t, string sql, CancellationToken ct, params (string Name, object Value)[] p)
    {
        await using var cmd = Cmd(c, t, sql, p);
        var v = await cmd.ExecuteScalarAsync(ct);
        return v is DBNull ? null : v;
    }

    public static async Task Exec(NpgsqlConnection c, NpgsqlTransaction t, string sql, CancellationToken ct, params (string Name, object Value)[] p)
    {
        await using var cmd = Cmd(c, t, sql, p);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
