$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$dir=Join-Path (Get-Location) 'local-data/deploy-secrets'
New-Item -ItemType Directory -Force $dir|Out-Null
foreach($n in @('admin','runtime','maintenance')){
 $p=Join-Path $dir $n
 if(!(Test-Path $p)){
  $bytes=New-Object byte[] 32
  $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
  try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
  [IO.File]::WriteAllText($p,([BitConverter]::ToString($bytes)).Replace('-','').ToLowerInvariant(),[Text.UTF8Encoding]::new($false))
 }
}
if(!(Test-Path 'local-data/publish/Perene.Api.dll')){throw 'Run publish-local.ps1 first'}
docker compose -p perene-delivery-lab -f deploy/compose.yaml up -d --build
if($LASTEXITCODE -ne 0){throw 'Delivery lab failed'}
docker compose -p perene-delivery-lab -f deploy/compose.yaml ps -a
