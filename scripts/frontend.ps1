. (Join-Path $PSScriptRoot 'env.ps1')
Set-Location "$Root\frontend"
if (-not (Test-Path 'node_modules')) { npm.cmd install }
npm.cmd run dev
