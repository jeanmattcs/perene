param([switch]$IncludeLocalAnchor)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
. (Join-Path $PSScriptRoot 'dev-env.ps1')
& py -3 tests/architecture_boundaries.py
if($LASTEXITCODE -ne 0){throw 'Architecture boundary check failed'}
& $dotnet restore src/Perene.Api --locked-mode
if($LASTEXITCODE -ne 0){throw 'Locked restore failed'}
& $dotnet restore src/Perene.Anchor --locked-mode
if($LASTEXITCODE -ne 0){throw 'Locked inventory restore failed'}
Push-Location frontend
try{
 npm.cmd ci --no-audit --no-fund
 if($LASTEXITCODE -ne 0){throw 'npm ci failed'}
 & py -3 ../tests/license_inventory.py
 if($LASTEXITCODE -ne 0){throw 'Dependency license inventory failed'}
 npm.cmd run format:check
 if($LASTEXITCODE -ne 0){throw 'Frontend formatting check failed'}
 npm.cmd run build
 if($LASTEXITCODE -ne 0){throw 'Frontend build failed'}
}finally{Pop-Location}
& $dotnet publish src/Perene.Api -c Release --no-restore -o (Join-Path $PSScriptRoot 'local-data/publish')
if($LASTEXITCODE -ne 0){throw 'Publish failed'}
if(!(Test-Path 'local-data/publish/wwwroot/index.html')){throw 'Published SPA missing'}
if(!(Test-Path 'local-data/publish/wwwroot/third-party-notices.txt')){throw 'Published notices missing'}
'Release package: local-data/publish (not deployed)'
if($IncludeLocalAnchor){
 & $dotnet publish src/Perene.Anchor -c Release --no-restore -o (Join-Path $PSScriptRoot 'local-data/publish-anchor')
 if($LASTEXITCODE -ne 0){throw 'Worker publish failed'}
 if(!(Test-Path 'local-data/publish-anchor/Perene.Anchor.dll')){throw 'Worker package missing'}
 'Local-EVM worker package: local-data/publish-anchor (laboratory only, not public testnet)'
}
