# Dot-source this file to keep every cache and temp file inside the project folder (nothing on C:).
$Root = Split-Path -Parent $PSScriptRoot
$Tools = Join-Path $Root '.tools'
foreach ($d in 'nuget\packages', 'nuget\http', 'nuget\scratch', 'dotnet-home', 'npm-cache', 'tmp') {
    New-Item -ItemType Directory -Force (Join-Path $Tools $d) | Out-Null
}
$env:NUGET_PACKAGES = Join-Path $Tools 'nuget\packages'
$env:NUGET_HTTP_CACHE_PATH = Join-Path $Tools 'nuget\http'
$env:NUGET_SCRATCH = Join-Path $Tools 'nuget\scratch'
$env:DOTNET_CLI_HOME = Join-Path $Tools 'dotnet-home'
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:DOTNET_NOLOGO = '1'
$env:npm_config_cache = Join-Path $Tools 'npm-cache'
$env:TEMP = Join-Path $Tools 'tmp'
$env:TMP = $env:TEMP
