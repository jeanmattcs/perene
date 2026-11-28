$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(!(Test-Path -LiteralPath '.runtime.local')){
 $secret=[Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N')
 [IO.File]::WriteAllText((Join-Path $PSScriptRoot '.runtime.local'),$secret,[Text.UTF8Encoding]::new($false))
}
$secret=[IO.File]::ReadAllText((Join-Path $PSScriptRoot '.runtime.local')).Trim()
if($secret -notmatch '^[a-f0-9]{64}$'){throw 'Invalid runtime secret'}
$prefix="\set runtime_password '$secret'"+[char]10
($prefix+[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'db/runtime-role.sql'))) | docker compose -p perene-dev exec -T db psql -U perene_dev -d perene -v ON_ERROR_STOP=1
if($LASTEXITCODE -ne 0){throw 'Runtime role provisioning failed'}
