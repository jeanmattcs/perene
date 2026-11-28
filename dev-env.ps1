# Dot-source from scripts. Override PERENE_DEV_HOME or DOTNET_ROOT for another machine.
$repoRoot=$PSScriptRoot
$adjacent=Split-Path $repoRoot
$devHome=$env:PERENE_DEV_HOME
if(!$devHome){if(Test-Path (Join-Path $adjacent 'dotnet/dotnet.exe')){$devHome=$adjacent}else{$devHome=Join-Path $env:LOCALAPPDATA 'PereneDev'}}
if(!$env:DOTNET_ROOT -and (Test-Path (Join-Path $devHome 'dotnet/dotnet.exe'))){$env:DOTNET_ROOT=Join-Path $devHome 'dotnet'}
$dotnetCommand=Get-Command dotnet -ErrorAction SilentlyContinue
if($env:DOTNET_ROOT -and (Test-Path (Join-Path $env:DOTNET_ROOT 'dotnet.exe'))){$dotnet=Join-Path $env:DOTNET_ROOT 'dotnet.exe'}
elseif($dotnetCommand){$dotnet=$dotnetCommand.Source;if(!$env:DOTNET_ROOT){$env:DOTNET_ROOT=Split-Path $dotnet}}
else{throw 'Install the SDK specified in global.json or configure DOTNET_ROOT.'}
if(!$env:DOTNET_CLI_HOME){$env:DOTNET_CLI_HOME=Join-Path $devHome 'home'}
if(!$env:NUGET_PACKAGES){$env:NUGET_PACKAGES=Join-Path $devHome 'nuget'}
if(!$env:npm_config_cache){$env:npm_config_cache=Join-Path $devHome 'npm-cache'}
$env:TEMP=Join-Path $devHome 'tmp';$env:TMP=$env:TEMP
foreach($dir in @($env:DOTNET_CLI_HOME,$env:NUGET_PACKAGES,$env:npm_config_cache,$env:TEMP)){New-Item -ItemType Directory -Force -Path $dir|Out-Null}
$env:DOTNET_CLI_TELEMETRY_OPTOUT='1'
