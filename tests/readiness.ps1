$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
Set-Location $root
. (Join-Path $root 'dev-env.ps1')
$dbName='perene_readiness_'+[Guid]::NewGuid().ToString('N').Substring(0,12)
$created=$false
$apiProcess=$null
$oldConnection=$env:ConnectionStrings__Perene
$oldEnvironment=$env:ASPNETCORE_ENVIRONMENT
function DbSql([string]$db,[string]$sql) {
  docker compose -p perene-dev exec -T db psql -U perene_dev -d $db -v ON_ERROR_STOP=1 -c $sql
  if($LASTEXITCODE -ne 0){throw 'Disposable DB SQL failed'}
}
function Status([string]$path) {
  try { return [int](Invoke-WebRequest -UseBasicParsing ('http://127.0.0.1:5081'+$path) -TimeoutSec 4).StatusCode }
  catch { if($_.Exception.Response){return [int]$_.Exception.Response.StatusCode};throw }
}
try {
  if(Get-NetTCPConnection -LocalPort 5081 -State Listen -ErrorAction SilentlyContinue){throw 'Readiness test port occupied'}
  DbSql 'postgres' "CREATE DATABASE $dbName"
  $created=$true
  DbSql $dbName 'CREATE TABLE public.schema_migration(version int PRIMARY KEY); CREATE TABLE public.workspace(id uuid PRIMARY KEY); GRANT USAGE ON SCHEMA public TO perene_runtime; GRANT SELECT ON public.schema_migration,public.workspace TO perene_runtime;'
  $runtimePassword=[IO.File]::ReadAllText((Join-Path $root '.runtime.local')).Trim()
  $env:ConnectionStrings__Perene="Host=127.0.0.1;Port=55432;Database=$dbName;Username=perene_runtime;Password=$runtimePassword;Maximum Pool Size=2;Timeout=3;Command Timeout=3"
  $env:ASPNETCORE_ENVIRONMENT='Development'
  $exe=Join-Path $root 'src\Perene.Api\bin\Debug\net10.0\Perene.Api.exe'
  $apiProcess=Start-Process -FilePath $exe -ArgumentList '--urls','http://127.0.0.1:5081' -WorkingDirectory (Join-Path $root 'src\Perene.Api') -PassThru -WindowStyle Hidden
  $live=$false
  for($i=0;$i -lt 40;$i++){try{if((Status '/livez') -eq 200){$live=$true;break}}catch{};if($apiProcess.HasExited){throw 'Readiness API exited'};Start-Sleep -Milliseconds 250}
  if(!$live){throw 'Readiness API startup timed out'}
  if((Status '/healthz') -ne 503){throw 'Incomplete schema incorrectly ready'}
  Write-Host 'PASS liveness independent of DB schema; incomplete schema fails readiness'
  DbSql $dbName 'INSERT INTO public.schema_migration(version) VALUES(18)'
  if((Status '/healthz') -ne 200){throw 'Expected schema not ready'}
  Write-Host 'PASS expected schema marker and runtime access ready'
  DbSql $dbName 'REVOKE SELECT ON public.workspace FROM perene_runtime'
  if((Status '/healthz') -ne 503){throw 'Missing permission incorrectly ready'}
  Write-Host 'PASS missing runtime access fails readiness'
} finally {
  if($apiProcess -and !$apiProcess.HasExited){Stop-Process -Id $apiProcess.Id -ErrorAction Stop; $apiProcess.WaitForExit()}
  $env:ConnectionStrings__Perene=$oldConnection
  $env:ASPNETCORE_ENVIRONMENT=$oldEnvironment
  if($created){DbSql 'postgres' "DROP DATABASE $dbName"}
}
