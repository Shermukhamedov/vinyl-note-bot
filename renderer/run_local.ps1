# Local launcher for Vinyl Note Renderer
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (Test-Path ".env") {
    Get-Content ".env" | ForEach-Object {
        if ($_ -match "^\s*([^#][^=]+)=(.*)$") {
            [System.Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), "Process")
        }
    }
}

$port = if ($env:PORT) { $env:PORT } else { "8088" }
& ".\.venv\Scripts\python.exe" -m uvicorn app:app --host 127.0.0.1 --port $port
