. (Join-Path $PSScriptRoot 'env.ps1')
dotnet run --project "$Root\backend\Amazon2077.Api" --launch-profile http
