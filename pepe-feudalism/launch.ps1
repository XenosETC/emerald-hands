$ErrorActionPreference = 'Stop'
$gameWorkspace = Split-Path -Parent $PSScriptRoot
$gameUrl = 'http://127.0.0.1:4173/pepe-feudalism/index.html'
try { $response = Invoke-WebRequest -Uri $gameUrl -UseBasicParsing -TimeoutSec 2; if ($response.StatusCode -ne 200) { throw 'Server unavailable' } }
catch {
    $gameUrl = 'http://127.0.0.1:4179/pepe-feudalism/index.html'
    $env:PORT = '4179'
    $gameNode = (Get-Command node -ErrorAction Stop).Source
    Start-Process -FilePath $gameNode -ArgumentList 'scripts/dev-server.mjs' -WorkingDirectory $gameWorkspace -WindowStyle Hidden
    $gameReady = $false
    for ($gameAttempt = 0; $gameAttempt -lt 30; $gameAttempt++) {
        try { $response = Invoke-WebRequest -Uri $gameUrl -UseBasicParsing -TimeoutSec 1; if ($response.StatusCode -eq 200) { $gameReady = $true; break } } catch { Start-Sleep -Milliseconds 200 }
    }
    if (-not $gameReady) { throw 'Pepe Feudalism server did not start.' }
}
Start-Process $gameUrl
