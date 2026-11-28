#!/bin/sh
set -eu
password="$(cat /run/secrets/runtime_password)"
case "$password" in *[!a-f0-9]*|'') exit 1;; esac
test "${#password}" -eq 64
export ConnectionStrings__Perene="Host=db;Port=5432;Database=perene;Username=perene_runtime;Password=$password;Maximum Pool Size=20;Timeout=5;Command Timeout=10"
unset password
exec dotnet Perene.Api.dll
