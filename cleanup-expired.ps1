param([switch]$Apply,[ValidateRange(1,100)][int]$BatchSize=25)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(!$Apply){
 docker compose -p perene-dev exec -T db psql -U perene_dev -d perene -tAc "SELECT count(*) FROM workspace WHERE expires_at<clock_timestamp()-interval '24 hours'"
}else{
 docker compose -p perene-dev exec -T db psql -U perene_dev -d perene -v ON_ERROR_STOP=1 -tAc "SELECT public.perene_maintain_expired($BatchSize,NULL)"
}
if($LASTEXITCODE -ne 0){throw 'Maintenance failed'}
