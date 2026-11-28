param(
  [int]$Port = 4173,
  [string]$Root = $PSScriptRoot,
  [switch]$OpenBrowser
)

$ErrorActionPreference = 'Stop'

$mimeTypes = @{
  '.html'        = 'text/html; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.js'          = 'application/javascript; charset=utf-8'
  '.mjs'         = 'application/javascript; charset=utf-8'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg'         = 'image/svg+xml'
  '.png'         = 'image/png'
  '.jpg'         = 'image/jpeg'
  '.jpeg'        = 'image/jpeg'
  '.ico'         = 'image/x-icon'
  '.woff2'       = 'font/woff2'
  '.woff'        = 'font/woff'
  '.ttf'         = 'font/ttf'
  '.pdf'         = 'application/pdf'
}

# Find LAN IP for mobile access
$lanIP = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
  $_.PrefixOrigin -eq 'Dhcp' -or $_.PrefixOrigin -eq 'Manual'
} | Select-Object -First 1).IPAddress
if (-not $lanIP) { $lanIP = "unknown" }

# Use TcpListener on 0.0.0.0 (no admin/URL ACL required)
$tcpListener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
$tcpListener.Start()

Write-Host "My Wallet PWA server running (Ctrl+C to stop)"
Write-Host "  Local:   http://localhost:$Port/"
Write-Host "  Mobile:  http://${lanIP}:$Port/"
if ($OpenBrowser) { Start-Process "http://localhost:$Port/" }

function Send-HttpResponse($stream, [int]$statusCode, [string]$statusText, [string]$contentType, [byte[]]$bodyBytes) {
  $header = "HTTP/1.1 $statusCode $statusText`r`nContent-Type: $contentType`r`nContent-Length: $($bodyBytes.Length)`r`nCache-Control: no-store, no-cache, must-revalidate, max-age=0`r`nAccess-Control-Allow-Origin: *`r`nConnection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($bodyBytes.Length -gt 0) { $stream.Write($bodyBytes, 0, $bodyBytes.Length) }
  $stream.Flush()
}

try {
  while ($true) {
    $client = $tcpListener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $stream.ReadTimeout = 5000

      # Read request line and headers
      $buf = New-Object byte[] 8192
      $totalRead = 0
      $headerEnd = -1
      while ($totalRead -lt 8192) {
        $n = $stream.Read($buf, $totalRead, [Math]::Min(1024, 8192 - $totalRead))
        if ($n -le 0) { break }
        $totalRead += $n
        $rawStr = [System.Text.Encoding]::ASCII.GetString($buf, 0, $totalRead)
        $headerEnd = $rawStr.IndexOf("`r`n`r`n")
        if ($headerEnd -ge 0) { break }
      }

      if ($totalRead -eq 0) { $client.Close(); continue }
      $rawStr = [System.Text.Encoding]::ASCII.GetString($buf, 0, $totalRead)

      # Parse request line
      $firstLine = ($rawStr -split "`r`n")[0]
      $parts = $firstLine -split '\s+'
      if ($parts.Length -lt 2) { $client.Close(); continue }
      $reqPath = $parts[1]

      # Strip query string
      $qIdx = $reqPath.IndexOf('?')
      if ($qIdx -ge 0) { $reqPath = $reqPath.Substring(0, $qIdx) }

      if ($reqPath -eq '/' -or $reqPath -eq '') { $reqPath = '/index.html' }

      # URL decode
      $reqPath = [System.Uri]::UnescapeDataString($reqPath)
      $relPath = $reqPath.TrimStart('/').Replace('/', '\')
      $fullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $relPath))
      $rootFull = [System.IO.Path]::GetFullPath($Root)

      if (-not $fullPath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-HttpResponse $stream 403 'Forbidden' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('403 Forbidden'))
      } elseif (Test-Path $fullPath -PathType Leaf) {
        $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
        $ct = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
        $bytes = [System.IO.File]::ReadAllBytes($fullPath)
        Send-HttpResponse $stream 200 'OK' $ct $bytes
      } else {
        Send-HttpResponse $stream 404 'Not Found' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('404 Not Found'))
      }
    } catch {
      # Silently close on error
    } finally {
      try { $client.Close() } catch {}
    }
  }
} finally {
  $tcpListener.Stop()
}
