# Starts the project's own PostgreSQL on port 5433. Downloads and sets it up on first use.
# Everything lives in .tools; no Windows service, no admin rights, nothing on C:.
. (Join-Path $PSScriptRoot 'env.ps1')
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Port = 5433
$Url = 'https://get.enterprisedb.com/postgresql/postgresql-17.10-1-windows-x64-binaries.zip'
$Pg = Join-Path $Tools 'pgsql'
$Data = Join-Path $Tools 'pgdata'
$Log = Join-Path $Tools 'postgres.log'

function Test-Port { [bool](Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) }

if (Test-Port) { Write-Host "PostgreSQL is already running on port $Port."; return }

# The marker is written last, so an interrupted setup is picked up again instead of half-used.
$Ready = Join-Path $Pg '.ready'
if (-not (Test-Path $Ready)) {
    $zip = Join-Path $env:TEMP 'pgsql.zip'
    if (-not (Test-Path $zip)) {
        Write-Host 'Downloading PostgreSQL (about 320 MB, first run only)...'
        # Resumes after a stall or a dropped connection.
        for ($i = 0; $i -lt 40; $i++) {
            & curl.exe -L --fail -C - --speed-limit 20000 --speed-time 15 -o "$zip.part" $Url
            if ($LASTEXITCODE -eq 0) { break }
            Start-Sleep 1
        }
        if ($LASTEXITCODE -ne 0) { throw 'The PostgreSQL download failed. Check your internet connection and try again.' }
        Move-Item "$zip.part" $zip
    }
    Write-Host 'Unpacking PostgreSQL...'
    & tar.exe -xf $zip -C $Tools pgsql/bin pgsql/lib pgsql/share
    if ($LASTEXITCODE -ne 0) { Remove-Item $zip; throw 'Could not unpack PostgreSQL. Run this again to download a fresh copy.' }
    New-Item -ItemType File $Ready | Out-Null
    Remove-Item $zip
}

if (-not (Test-Path "$Data\PG_VERSION")) {
    Write-Host 'Creating the database...'
    $pw = Join-Path $env:TEMP 'pg-password.txt'
    [IO.File]::WriteAllText($pw, 'amazon2077_dev')
    & "$Pg\bin\initdb.exe" -D $Data -U amazon2077 --pwfile=$pw -A scram-sha-256 -E UTF8 --locale=C | Out-Null
    $ok = $LASTEXITCODE -eq 0
    Remove-Item $pw
    if (-not $ok) { throw 'Could not create the database.' }
    Add-Content "$Data\postgresql.conf" "`nport = $Port`nlisten_addresses = 'localhost'" -Encoding ascii
}

Start-Process "$Pg\bin\pg_ctl.exe" -WindowStyle Hidden -ArgumentList "start -D `"$Data`" -l `"$Log`""
for ($i = 0; $i -lt 60; $i++) {
    & "$Pg\bin\pg_isready.exe" -h localhost -p $Port -q
    if ($LASTEXITCODE -eq 0) { Write-Host "PostgreSQL is running on port $Port."; return }
    Start-Sleep -Milliseconds 500
}
throw "PostgreSQL did not start. See $Log"
