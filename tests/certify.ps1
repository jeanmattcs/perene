param([string[]]$Suites=@('evidence_ordering','revoked_invitations','dossier_basis','pdf_verification','document_contract','cartorio_receipts','security_smoke','log_privacy','smoke','succession_smoke','edge_smoke','settlement_smoke','guard_concurrent','guard_revoke_first','guard_execute_first','financial_edges','dispute_concurrent','dispute_dispute_first','dispute_execute_first','choice_and_idempotency','rate_smoke','authorization_matrix','architecture_smoke','preflight_smoke','guardian_replacement','guardian_race_concurrent','guardian_race_replace_first','guardian_race_execute_first','human_authorization','human_authorization_db','supervised_portability','supervised_redemption','supervised_replacement','supervised_dispute','supervised_database','supervised_race_withdraw_first','supervised_race_execute_first','supervised_race_concurrent','fair_use','audit_read','retention_smoke','exact_settlement_db','payload_privacy','account_reconciliation','live_settlement_db'),[switch]$LeaveRunning)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
Set-Location $root
. (Join-Path $root 'dev-env.ps1')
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
 & py -3 tests/architecture_boundaries.py
 if($LASTEXITCODE -ne 0){throw 'Architecture boundary check failed'}
 foreach($suite in $Suites){
  Start-Perene $suite
  $env:PERENE_RACE_MODE='concurrent'
  $file=$suite
  if($suite.StartsWith('guard_')){$env:PERENE_RACE_MODE=$suite.Substring(6);$file='financial_guards'}
  if($suite.StartsWith('dispute_')){$env:PERENE_RACE_MODE=$suite.Substring(8);$file='dispute_races'}
  if($suite.StartsWith('guardian_race_')){$env:PERENE_RACE_MODE=$suite.Substring(14);$file='guardian_races'}
  if($suite.StartsWith('supervised_')){$env:PERENE_REP_MODE=$suite.Substring(11);$file='supervised_representation'}
  $env:PERENE_API_LOG=Join-Path $logDir ($suite+'.api.log')
  Write-Host "=== $suite ==="
  & py -3 -u ("tests/"+$file+".py") | Tee-Object -FilePath (Join-Path $logDir ($suite+'.txt'))
  if($LASTEXITCODE -ne 0){throw "FAILED $suite"}
 }
 Write-Host "CERTIFIED SUITES: $($Suites.Count)/$($Suites.Count)";Write-Host "Evidence: $logDir"
}finally{if($LeaveRunning){Start-Perene 'final'}else{Stop-Perene}}
