$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(!(Test-Path -LiteralPath '.anchor.local')){
 $bytes=New-Object byte[] 32
 $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
 try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
 $secret=([BitConverter]::ToString($bytes)).Replace('-','').ToLowerInvariant()
 [IO.File]::WriteAllText((Join-Path $PSScriptRoot '.anchor.local'),$secret,[Text.UTF8Encoding]::new($false))
}
$secret=[IO.File]::ReadAllText((Join-Path $PSScriptRoot '.anchor.local')).Trim()
if($secret -notmatch '^[a-f0-9]{64}$'){throw 'Invalid anchor secret'}
$prefix="\set anchor_password '$secret'"+[char]10
($prefix+[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'db/anchor-role.sql'))) | docker compose -p perene-dev exec -T db psql -U perene_dev -d perene -v ON_ERROR_STOP=1
if($LASTEXITCODE -ne 0){throw 'Anchor role provisioning failed'}
