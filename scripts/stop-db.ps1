# Stops only this project's PostgreSQL.
. (Join-Path $PSScriptRoot 'env.ps1')
& "$Tools\pgsql\bin\pg_ctl.exe" stop -D "$Tools\pgdata" -m fast
