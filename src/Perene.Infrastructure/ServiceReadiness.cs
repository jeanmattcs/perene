using Npgsql;

namespace Perene.Infrastructure;

public static class ServiceReadiness
{
    // Minimum migration required by this API build; bump with schema changes.
    public const int RequiredSchemaVersion = 18;

    public static async Task<bool> Check(NpgsqlDataSource source, CancellationToken ct)
    {
        using var budget = CancellationTokenSource.CreateLinkedTokenSource(ct);
        budget.CancelAfter(TimeSpan.FromSeconds(3));
        try
        {
            await using var cmd = source.CreateCommand(
                "SELECT EXISTS(SELECT 1 FROM public.schema_migration WHERE version=@version) " +
                "AND has_table_privilege(current_user,'public.workspace','SELECT')");
            cmd.Parameters.AddWithValue("version", RequiredSchemaVersion);
            cmd.CommandTimeout = 2;
            return await cmd.ExecuteScalarAsync(budget.Token) is true;
        }
        catch (NpgsqlException)
        {
            return false;
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return false;
        }
        catch (TimeoutException)
        {
            return false;
        }
    }
}
