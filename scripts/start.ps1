# Starts database, backend and frontend, then opens the shop in the browser.
. (Join-Path $PSScriptRoot 'env.ps1')
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'start-db.ps1')

foreach ($name in 'backend', 'frontend') {
    Start-Process powershell.exe -ArgumentList "-NoExit -ExecutionPolicy Bypass -File `"$PSScriptRoot\$name.ps1`""
}

function Wait-Url($Url) {
    for ($i = 0; $i -lt 180; $i++) {
        try { Invoke-WebRequest $Url -UseBasicParsing -TimeoutSec 2 | Out-Null; return $true } catch { Start-Sleep 1 }
    }
    return $false
}

Write-Host 'Starting the backend and the website (the first run takes a few minutes)...'
if (-not (Wait-Url 'http://localhost:5080/api/store/config')) { throw 'The backend did not start. Check its window for the error.' }
if (-not (Wait-Url 'http://localhost:5173')) { throw 'The website did not start. Check its window for the error.' }

Write-Host ''
Write-Host '  Shop:     http://localhost:5173'
Write-Host '  API docs: http://localhost:5080/swagger'
Write-Host ''
Write-Host 'To stop: close the two windows that opened, then run stop-db.cmd.'
Start-Process 'http://localhost:5173'
