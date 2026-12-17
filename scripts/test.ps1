# Runs every test: backend integration tests (against real PostgreSQL) and frontend unit tests.
. (Join-Path $PSScriptRoot 'env.ps1')
& (Join-Path $PSScriptRoot 'start-db.ps1')
dotnet test "$Root\backend\Amazon2077.slnx"
$backend = $LASTEXITCODE
Push-Location "$Root\frontend"
if (-not (Test-Path 'node_modules')) { npm.cmd install }
npm.cmd test
$frontend = $LASTEXITCODE
Pop-Location
if ($backend -ne 0 -or $frontend -ne 0) { exit 1 }
