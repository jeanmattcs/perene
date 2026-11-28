$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
Set-Location $root
. .\dev-env.ps1
$anvil='D:\PereneDev\anchor-tools\node_modules\@foundry-rs\anvil-win32-amd64\bin\anvil.exe'
$env:PERENE_SOLC_MODULE='D:\PereneDev\anchor-tools\node_modules\solc'
$processes=@()
try{
 foreach($pair in @(@(8547,11155111),@(8548,31337))){
  $port=$pair[0];$chain=$pair[1]
  if(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue){throw "Port occupied: $port"}
  $p=Start-Process -FilePath $anvil -ArgumentList '--host','127.0.0.1','--port',"$port",'--chain-id',"$chain",'--silent' -PassThru -WindowStyle Hidden
  $processes+=$p;$ready=$false
  for($i=0;$i -lt 40;$i++){
   try{$r=Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:$port" -ContentType 'application/json' -Body '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' -TimeoutSec 1;if($r.result){$ready=$true;break}}catch{}
   if($p.HasExited){throw "Anvil exited $port"};Start-Sleep -Milliseconds 250
  }
  if(!$ready){throw "Anvil timeout $port"}
 }
 Push-Location contracts;try{node check-local.mjs;if($LASTEXITCODE -ne 0){throw 'Contract failed'}}finally{Pop-Location}
 $receipt=Get-Content local-data/anchor-cert-local/local-receipts.json -Raw|ConvertFrom-Json
 $env:PERENE_LOCAL_CONTRACT=$receipt.address;$env:PERENE_LOCAL_PUBLISHER=$receipt.publisher
 $genesis=Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8547' -ContentType 'application/json' -Body '{"jsonrpc":"2.0","id":1,"method":"eth_getBlockByNumber","params":["0x0",false]}'
 $env:PERENE_LOCAL_GENESIS=$genesis.result.hash
 $secret=[IO.File]::ReadAllText((Join-Path $root '.anchor.local')).Trim()
 $env:PERENE_ANCHOR_DB="Host=127.0.0.1;Port=55432;Database=perene;Username=perene_anchor;Password=$secret;Timeout=5;Command Timeout=15"
 py -3 -u tests/anchor_local.py
 if($LASTEXITCODE -ne 0){throw 'Anchor integration failed'}
 foreach($p in $processes){if(!$p.HasExited){Stop-Process -Id $p.Id; $p.WaitForExit()}}
 py -3 -u tests/anchor_offline.py
 if($LASTEXITCODE -ne 0){throw 'Offline test failed'}
 'ANCHOR LOCAL + OFFLINE PASS'
}finally{foreach($p in $processes){if(!$p.HasExited){Stop-Process -Id $p.Id}}}
