param([string[]]$Suites=@('smoke','succession_smoke','edge_smoke','settlement_smoke','guard_concurrent','guard_revoke_first','guard_execute_first'),[switch]$LeaveRunning)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
Set-Location $root
$env:DOTNET_ROOT='D:\PereneDev\dotnet'
$env:DOTNET_CLI_HOME='D:\PereneDev\home'
$env:NUGET_PACKAGES='D:\PereneDev\nuget'
$env:TEMP='D:\PereneDev\tmp'
$env:TMP=$env:TEMP
$env:ASPNETCORE_ENVIRONMENT='Development'
$env:PERENE_DB_PASSWORD=([IO.File]::ReadAllText((Join-Path $root '.env')).Trim() -split '=',2)[1]
$runtimePassword=[IO.File]::ReadAllText((Join-Path $root '.runtime.local')).Trim()
$env:ConnectionStrings__Perene="Host=127.0.0.1;Port=55432;Database=perene;Username=perene_runtime;Password=$runtimePassword;Maximum Pool Size=5;Timeout=5;Command Timeout=10"
$logDir=Join-Path $root ('local-data\cert-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Force $logDir|Out-Null
$exe=Join-Path $root 'src\Perene.Api\bin\Debug\net10.0\Perene.Api.exe'
function Stop-Perene {
 $listener=Get-NetTCPConnection -LocalPort 5080 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
 if($listener){$proc=Get-Process -Id $listener.OwningProcess;if($proc.Path -ne $exe){throw 'Port 5080 not owned by this build'};Stop-Process -Id $proc.Id -ErrorAction Stop}
}
function Start-Perene([string]$label) {
 Stop-Perene
 $p=Start-Process -FilePath $exe -ArgumentList '--urls','http://127.0.0.1:5080' -WorkingDirectory (Join-Path $root 'src\Perene.Api') -RedirectStandardOutput (Join-Path $logDir ($label+'.api.log')) -RedirectStandardError (Join-Path $logDir ($label+'.api.err')) -PassThru -WindowStyle Hidden
 for($i=0;$i -lt 40;$i++){try{if((Invoke-WebRequest -UseBasicParsing http://127.0.0.1:5080/healthz -TimeoutSec 1).StatusCode -eq 200){return}}catch{};if($p.HasExited){throw 'API exited'};Start-Sleep -Milliseconds 250}
 throw 'API health timeout'
}
try {
 foreach($suite in $Suites){
  Start-Perene $suite
  $env:PERENE_RACE_MODE='concurrent'
  $file=$suite
  if($suite.StartsWith('guard_')){$env:PERENE_RACE_MODE=$suite.Substring(6);$file='financial_guards'}
  if($suite.StartsWith('dispute_')){$env:PERENE_RACE_MODE=$suite.Substring(8);$file='dispute_races'}
  Write-Host "=== $suite ==="
  & py -3 -u ("tests/"+$file+".py") | Tee-Object -FilePath (Join-Path $logDir ($suite+'.txt'))
  if($LASTEXITCODE -ne 0){throw "FAILED $suite"}
 }
 Write-Host "CERTIFIED SUITES: $($Suites.Count)/$($Suites.Count)";Write-Host "Evidence: $logDir"
}finally{if($LeaveRunning){Start-Perene 'final'}else{Stop-Perene}}
