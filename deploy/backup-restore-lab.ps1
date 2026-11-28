$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$project='perene-delivery-lab'
$compose='deploy/compose.yaml'
$stamp=[Guid]::NewGuid().ToString('N').Substring(0,12)
$remote="/tmp/perene-$stamp.dump"
$target="perene_restore_$stamp"
$dir=Join-Path (Get-Location) 'local-data/delivery-backups'
New-Item -ItemType Directory -Force $dir|Out-Null
$local=Join-Path $dir "$stamp.dump"
$fixture=Get-Content local-data/delivery-fixture.json -Raw|ConvertFrom-Json
if($fixture.position -notmatch '^[0-9a-fA-F-]{36}$'){throw 'Fixture invalid'}
$created=$false
try{
 docker compose -p $project -f $compose exec -T db pg_dump -U perene_dev -d perene -Fc -f $remote
 if($LASTEXITCODE -ne 0){throw 'Backup failed'}
 docker compose -p $project -f $compose cp "db:$remote" $local
 if($LASTEXITCODE -ne 0){throw 'Copy failed'}
 docker compose -p $project -f $compose exec -T db createdb -U perene_dev $target
 if($LASTEXITCODE -ne 0){throw 'Create restore database failed'}
 $created=$true
 docker compose -p $project -f $compose exec -T db pg_restore -U perene_dev -d $target --exit-on-error --no-owner $remote
 if($LASTEXITCODE -ne 0){throw 'Restore failed'}
 $sql="SELECT version FROM position WHERE id='$($fixture.position)';SELECT max(version) FROM schema_migration;SELECT count(*) FROM audit_event WHERE workspace_id=(SELECT workspace_id FROM position WHERE id='$($fixture.position)');"
 $values=docker compose -p $project -f $compose exec -T db psql -U perene_dev -d $target -v ON_ERROR_STOP=1 -tAc $sql
 if($LASTEXITCODE -ne 0 -or ($values -join '|') -ne '1|22|1'){throw ('Restore mismatch '+($values -join '|'))}
 'PASS restore isolated database: fixture version 1, migration 22, one audit event; bytes='+ (Get-Item $local).Length
}finally{
 if($created){docker compose -p $project -f $compose exec -T db dropdb -U perene_dev $target;if($LASTEXITCODE -ne 0){throw 'Restore cleanup failed'}}
 docker compose -p $project -f $compose exec -T db rm -f $remote
}
