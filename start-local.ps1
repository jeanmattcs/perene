$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
. (Join-Path $PSScriptRoot 'dev-env.ps1')
$env:ASPNETCORE_ENVIRONMENT='Development'
$d=$dotnet
if(!(Test-Path '.env')){[IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'),'PERENE_DB_PASSWORD='+[Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N'),[Text.UTF8Encoding]::new($false))}
$env:PERENE_DB_PASSWORD=([IO.File]::ReadAllText((Join-Path $PSScriptRoot '.env')).Trim() -split '=',2)[1]
if($env:PERENE_DB_PASSWORD -notmatch '^[a-f0-9]{64}$'){throw 'Senha de desenvolvimento invalida.'}
if((Get-PSDrive -Name ($env:SystemDrive.TrimEnd(':'))).Free -lt 1GB){Write-Warning 'Disco C: criticamente cheio. Libere espaco antes de iniciar Docker ou novos builds.'; throw 'Insufficient system disk space'}
docker compose -p perene-dev up -d --wait db
if($LASTEXITCODE -ne 0){throw 'Banco indisponivel'}
Get-Content -LiteralPath 'db/002_succession.sql' -Raw -Encoding UTF8 | docker compose -p perene-dev exec -T db psql -U perene_dev -d perene -v ON_ERROR_STOP=1
if($LASTEXITCODE -ne 0){throw 'Migration 002 failed'}
Get-Content -LiteralPath 'db/003_policy.sql' -Raw -Encoding UTF8 | docker compose -p perene-dev exec -T db psql -U perene_dev -d perene -v ON_ERROR_STOP=1
if($LASTEXITCODE -ne 0){throw 'Migration 003 failed'}
Get-Content -LiteralPath 'db/004_settlement.sql' -Raw -Encoding UTF8 | docker compose -p perene-dev exec -T db psql -U perene_dev -d perene -v ON_ERROR_STOP=1
if($LASTEXITCODE -ne 0){throw 'Migration 004 failed'}
Get-Content -LiteralPath 'db/005_runtime_security.sql' -Raw -Encoding UTF8 | docker compose -p perene-dev exec -T db psql -U perene_dev -d perene -v ON_ERROR_STOP=1
if($LASTEXITCODE -ne 0){throw 'Migration 005 failed'}
foreach($migration in @('006_financial_integrity.sql','007_funding.sql','008_maintenance.sql','009_solaris.sql','010_guardian_sets.sql','011_human_authorization.sql','012_supervised_representation.sql','013_audit_anchor.sql','014_anchor_summary.sql','015_retention.sql','016_exact_settlement.sql','017_account_reconciliation.sql','018_live_settlement.sql','019_documents.sql','020_document_issuer.sql','021_document_gate.sql','022_cartorio_acts.sql','023_document_pdf.sql','024_evidence_pdf.sql','025_pdf_lookup.sql')){ Get-Content -LiteralPath ('db/'+$migration) -Raw -Encoding UTF8 | docker compose -p perene-dev exec -T db psql -U perene_dev -d perene -v ON_ERROR_STOP=1; if($LASTEXITCODE -ne 0){throw ('Migration failed: '+$migration)} }
& .\provision-runtime.ps1
$runtimePassword=[IO.File]::ReadAllText((Join-Path $PSScriptRoot '.runtime.local')).Trim()
Push-Location frontend
try{npm.cmd ci --no-audit --no-fund;if($LASTEXITCODE -ne 0){throw 'npm ci failed'};npm.cmd run build;if($LASTEXITCODE -ne 0){throw 'Frontend build failed'}}finally{Pop-Location}
$env:ConnectionStrings__Perene="Host=127.0.0.1;Port=55432;Database=perene;Username=perene_runtime;Password=$runtimePassword;Maximum Pool Size=5;Timeout=5;Command Timeout=10"
& $d run --project tests/Perene.Domain.Checks
if($LASTEXITCODE -ne 0){throw 'Domain checks failed'}
& $d build src/Perene.Api
if($LASTEXITCODE -ne 0){throw 'Build failed'}
Set-Location src/Perene.Api
& $d run --no-build --urls http://127.0.0.1:5080
