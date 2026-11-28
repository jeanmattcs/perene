$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
. (Join-Path $PSScriptRoot 'dev-env.ps1')
& $dotnet restore src/Perene.Api --locked-mode
if($LASTEXITCODE -ne 0){throw 'Locked restore failed'}
Push-Location frontend
try{npm.cmd ci --no-audit --no-fund;if($LASTEXITCODE -ne 0){throw 'npm ci failed'};npm.cmd run build;if($LASTEXITCODE -ne 0){throw 'Frontend build failed'}}finally{Pop-Location}
& $dotnet publish src/Perene.Api -c Release --no-restore -o (Join-Path $PSScriptRoot 'local-data/publish')
if($LASTEXITCODE -ne 0){throw 'Publish failed'}
if(!(Test-Path 'local-data/publish/wwwroot/index.html')){throw 'Published SPA missing'}
'Release package: local-data/publish (not deployed)'
