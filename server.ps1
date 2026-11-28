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

Add-Type -TypeDefinition @"
using System;
using System.Security.Cryptography;
using System.Text;

public static class WalletServerCrypto {
  public static string Sha256Hex(string input) {
    using (var sha = SHA256.Create()) {
      byte[] bytes = Encoding.UTF8.GetBytes(input ?? "");
      byte[] hash = sha.ComputeHash(bytes);
      var sb = new StringBuilder(hash.Length * 2);
      for (int i = 0; i < hash.Length; i++) sb.Append(hash[i].ToString("x2"));
      return sb.ToString();
    }
  }

  public static string FallbackDigestHex(string input) {
    unchecked {
      uint h1 = 0x811c9dc5u;
      uint h2 = 0x9e3779b9u;
      string s = input ?? "";
      for (int i = 0; i < s.Length; i++) {
        uint ch = s[i];
        h1 ^= ch;
        h1 = (uint)((int)h1 * 0x01000193);
        h2 ^= ch + (uint)(i << 1);
        h2 = (uint)((int)h2 * unchecked((int)0x85ebca6bu));
      }
      return h1.ToString("x8") + h2.ToString("x8");
    }
  }

  public static string RandomHex(int byteLen) {
    byte[] buf = new byte[byteLen];
    using (var rng = RandomNumberGenerator.Create()) {
      rng.GetBytes(buf);
    }
    var sb = new StringBuilder(byteLen * 2);
    for (int i = 0; i < byteLen; i++) sb.Append(buf[i].ToString("x2"));
    return sb.ToString();
  }
}
"@

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$dataDir = Join-Path $Root '.wallet-data'
$accountsFile = Join-Path $dataDir 'accounts.json'

function Ensure-DataDir() {
  if (-not (Test-Path $dataDir)) {
    $null = New-Item -ItemType Directory -Path $dataDir -Force
  }
}
Ensure-DataDir

function Safe-Id([string]$id) {
  return ($id -replace '[^a-zA-Z0-9_-]', '')
}

function Normalize-Username([string]$raw) {
  if ($null -eq $raw) { return '' }
  return $raw.Trim().ToLowerInvariant()
}

function Read-Accounts() {
  $list = New-Object System.Collections.ArrayList
  if (Test-Path $accountsFile -PathType Leaf) {
    $raw = [System.IO.File]::ReadAllText($accountsFile, $utf8NoBom)
    if ($raw.Trim()) {
      $parsed = ConvertFrom-Json $raw
      if ($parsed -is [System.Array]) {
        foreach ($item in $parsed) { $null = $list.Add($item) }
      } elseif ($null -ne $parsed) {
        $null = $list.Add($parsed)
      }
    }
  }
  return ,$list
}

function Write-Accounts($list) {
  Ensure-DataDir
  if ($list.Count -eq 0) {
    [System.IO.File]::WriteAllText($accountsFile, '[]', $utf8NoBom)
  } else {
    $json = ConvertTo-Json -InputObject @($list.ToArray()) -Depth 10
    if ($list.Count -eq 1 -and -not $json.TrimStart().StartsWith('[')) {
      $json = "[$json]"
    }
    [System.IO.File]::WriteAllText($accountsFile, $json, $utf8NoBom)
  }
}

function Get-StatePath([string]$userId) {
  $sid = Safe-Id $userId
  return Join-Path $dataDir "state_${sid}.json"
}

function Get-AvatarPath([string]$userId) {
  $sid = Safe-Id $userId
  return Join-Path $dataDir "avatar_${sid}.txt"
}

function Read-UserState([string]$userId) {
  $p = Get-StatePath $userId
  if (Test-Path $p -PathType Leaf) {
    $raw = [System.IO.File]::ReadAllText($p, $utf8NoBom)
    if ($raw.Trim()) { return (ConvertFrom-Json $raw) }
  }
  return $null
}

function Write-UserState([string]$userId, $stateObj) {
  Ensure-DataDir
  $p = Get-StatePath $userId
  $json = ConvertTo-Json -InputObject $stateObj -Depth 20
  [System.IO.File]::WriteAllText($p, $json, $utf8NoBom)
}

function Read-UserAvatar([string]$userId) {
  $p = Get-AvatarPath $userId
  if (Test-Path $p -PathType Leaf) {
    $raw = [System.IO.File]::ReadAllText($p, $utf8NoBom).Trim()
    if ($raw.StartsWith('data:image/')) { return $raw }
  }
  return ''
}

function Write-UserAvatar([string]$userId, [string]$avatarDataUrl) {
  Ensure-DataDir
  $p = Get-AvatarPath $userId
  if ($avatarDataUrl -and $avatarDataUrl.StartsWith('data:image/')) {
    [System.IO.File]::WriteAllText($p, $avatarDataUrl, $utf8NoBom)
  } elseif (Test-Path $p -PathType Leaf) {
    Remove-Item $p -Force -ErrorAction SilentlyContinue
  }
}

function Verify-AccountPassword($acc, [string]$password) {
  $payload = "$($acc.salt):$password"
  $stored = [string]$acc.passwordHash
  if ($stored.StartsWith('fb_')) {
    return ("fb_" + [WalletServerCrypto]::FallbackDigestHex($payload)) -eq $stored
  }
  return ([WalletServerCrypto]::Sha256Hex($payload)) -eq $stored
}

function Public-Account($acc) {
  return @{
    id          = $acc.id
    username    = $acc.username
    displayName = $acc.displayName
    avatar      = (Read-UserAvatar $acc.id)
    createdAt   = $acc.createdAt
  }
}

function Send-HttpResponse($stream, [int]$statusCode, [string]$statusText, [string]$contentType, [byte[]]$bodyBytes) {
  $header = "HTTP/1.1 $statusCode $statusText`r`nContent-Type: $contentType`r`nContent-Length: $($bodyBytes.Length)`r`nCache-Control: no-store, no-cache, must-revalidate, max-age=0`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Methods: GET, POST, OPTIONS`r`nAccess-Control-Allow-Headers: Content-Type`r`nConnection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($bodyBytes.Length -gt 0) { $stream.Write($bodyBytes, 0, $bodyBytes.Length) }
  $stream.Flush()
}

function Send-Json($stream, [int]$statusCode, [string]$statusText, $obj) {
  $json = ConvertTo-Json -InputObject $obj -Depth 20 -Compress
  $bytes = $utf8NoBom.GetBytes($json)
  Send-HttpResponse $stream $statusCode $statusText 'application/json; charset=utf-8' $bytes
}

function Handle-ApiRequest($stream, [string]$method, [string]$reqPath, [string]$queryStr, [string]$bodyText) {
  if ($method -eq 'OPTIONS') {
    Send-HttpResponse $stream 204 'No Content' 'text/plain' ([byte[]]@())
    return
  }

  $payload = $null
  if ($method -eq 'POST' -and $bodyText) {
    $payload = ConvertFrom-Json $bodyText
  }

  if ($method -eq 'GET' -and $reqPath -eq '/api/auth/status') {
    $accounts = Read-Accounts
    Send-Json $stream 200 'OK' @{ ok = $true; hasAccounts = ($accounts.Count -gt 0); count = $accounts.Count }
    return
  }

  if ($method -eq 'GET' -and $reqPath -eq '/api/auth/pull') {
    $userId = ''
    if ($queryStr -match '(?:^|&)userId=([^&]+)') {
      $userId = Safe-Id ([System.Uri]::UnescapeDataString($matches[1]))
    }
    $accounts = Read-Accounts
    $found = $accounts | Where-Object { $_.id -eq $userId } | Select-Object -First 1
    if (-not $found) {
      Send-Json $stream 404 'Not Found' @{ ok = $false; error = 'ERR_NOT_FOUND' }
      return
    }
    Send-Json $stream 200 'OK' @{
      ok      = $true
      account = (Public-Account $found)
      state   = (Read-UserState $found.id)
    }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/auth/register') {
    $username = Normalize-Username $payload.username
    $displayName = ([string]$payload.displayName).Trim()
    $salt = [string]$payload.salt
    $passwordHash = [string]$payload.passwordHash
    $userId = Safe-Id ([string]$payload.id)

    if (-not $displayName -or $username.Length -lt 3 -or -not $salt -or -not $passwordHash -or -not $userId) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_INVALID_PAYLOAD' }
      return
    }

    $accounts = Read-Accounts
    $dup = $accounts | Where-Object { (Normalize-Username $_.username) -eq $username } | Select-Object -First 1
    if ($dup) {
      Send-Json $stream 409 'Conflict' @{ ok = $false; error = 'ERR_USER_EXISTS' }
      return
    }

    $newAcc = [PSCustomObject]@{
      id           = $userId
      username     = $username
      displayName  = $displayName
      salt         = $salt
      passwordHash = $passwordHash
      createdAt    = if ($payload.createdAt) { $payload.createdAt } else { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
    }
    $null = $accounts.Add($newAcc)
    Write-Accounts $accounts

    if ($null -ne $payload.state) {
      Write-UserState $userId $payload.state
    }
    if ($payload.avatar) {
      Write-UserAvatar $userId ([string]$payload.avatar)
    }

    Send-Json $stream 200 'OK' @{
      ok      = $true
      account = (Public-Account $newAcc)
      state   = (Read-UserState $userId)
    }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/auth/login') {
    $username = Normalize-Username $payload.username
    $password = [string]$payload.password
    if (-not $username -or -not $password) {
      Send-Json $stream 401 'Unauthorized' @{ ok = $false; error = 'ERR_INVALID_CREDENTIALS'; reason = 'NOT_FOUND' }
      return
    }

    $accounts = Read-Accounts
    $found = $accounts | Where-Object { (Normalize-Username $_.username) -eq $username } | Select-Object -First 1
    if (-not $found) {
      Send-Json $stream 401 'Unauthorized' @{ ok = $false; error = 'ERR_INVALID_CREDENTIALS'; reason = 'NOT_FOUND' }
      return
    }

    if (-not (Verify-AccountPassword $found $password)) {
      Send-Json $stream 401 'Unauthorized' @{ ok = $false; error = 'ERR_INVALID_CREDENTIALS'; reason = 'WRONG_PASSWORD' }
      return
    }

    Send-Json $stream 200 'OK' @{
      ok           = $true
      account      = (Public-Account $found)
      salt         = $found.salt
      passwordHash = $found.passwordHash
      state        = (Read-UserState $found.id)
    }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/auth/upsert-local') {
    $acc = $payload.account
    if (-not $acc -or -not $acc.id -or -not $acc.username -or -not $acc.salt -or -not $acc.passwordHash) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_INVALID_PAYLOAD' }
      return
    }
    $userId = Safe-Id ([string]$acc.id)
    $username = Normalize-Username $acc.username
    $accounts = Read-Accounts
    $existing = $accounts | Where-Object { (Normalize-Username $_.username) -eq $username } | Select-Object -First 1

    if (-not $existing) {
      $newAcc = [PSCustomObject]@{
        id           = $userId
        username     = $username
        displayName  = ([string]$acc.displayName).Trim()
        salt         = [string]$acc.salt
        passwordHash = [string]$acc.passwordHash
        createdAt    = if ($acc.createdAt) { $acc.createdAt } else { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
      }
      $null = $accounts.Add($newAcc)
      Write-Accounts $accounts
      if ($null -ne $payload.state) { Write-UserState $userId $payload.state }
      if ($payload.avatar) { Write-UserAvatar $userId ([string]$payload.avatar) }
      Send-Json $stream 200 'OK' @{ ok = $true; migrated = $true }
      return
    }

    # Account already exists on server; ensure state exists if missing
    if ($existing.id -eq $userId -and $null -eq (Read-UserState $userId) -and $null -ne $payload.state) {
      Write-UserState $userId $payload.state
    }
    if ($existing.id -eq $userId -and -not (Read-UserAvatar $userId) -and $payload.avatar) {
      Write-UserAvatar $userId ([string]$payload.avatar)
    }
    Send-Json $stream 200 'OK' @{ ok = $true; migrated = $false; serverAccountId = $existing.id }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/auth/state') {
    $userId = Safe-Id ([string]$payload.userId)
    $accounts = Read-Accounts
    $found = $accounts | Where-Object { $_.id -eq $userId } | Select-Object -First 1
    if (-not $found) {
      Send-Json $stream 404 'Not Found' @{ ok = $false; error = 'ERR_NOT_FOUND' }
      return
    }
    if ($null -ne $payload.state) {
      Write-UserState $userId $payload.state
    }
    Send-Json $stream 200 'OK' @{ ok = $true }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/auth/avatar') {
    $userId = Safe-Id ([string]$payload.userId)
    $accounts = Read-Accounts
    $found = $accounts | Where-Object { $_.id -eq $userId } | Select-Object -First 1
    if (-not $found) {
      Send-Json $stream 404 'Not Found' @{ ok = $false; error = 'ERR_NOT_FOUND' }
      return
    }
    Write-UserAvatar $userId ([string]$payload.avatar)
    Send-Json $stream 200 'OK' @{ ok = $true }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/auth/password') {
    $userId = Safe-Id ([string]$payload.userId)
    $oldPassword = [string]$payload.oldPassword
    $newPassword = [string]$payload.newPassword
    if ($newPassword.Length -lt 4) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_PASSWORD_SHORT' }
      return
    }
    $accounts = Read-Accounts
    $found = $accounts | Where-Object { $_.id -eq $userId } | Select-Object -First 1
    if (-not $found) {
      Send-Json $stream 404 'Not Found' @{ ok = $false; error = 'ERR_INVALID_CREDENTIALS' }
      return
    }
    if (-not (Verify-AccountPassword $found $oldPassword)) {
      Send-Json $stream 403 'Forbidden' @{ ok = $false; error = 'ERR_WRONG_OLD_PASSWORD' }
      return
    }
    $newSalt = [WalletServerCrypto]::RandomHex(16)
    $newHash = [WalletServerCrypto]::Sha256Hex("${newSalt}:${newPassword}")
    $found.salt = $newSalt
    $found.passwordHash = $newHash
    Write-Accounts $accounts
    Send-Json $stream 200 'OK' @{ ok = $true; salt = $newSalt; passwordHash = $newHash }
    return
  }

  Send-Json $stream 404 'Not Found' @{ ok = $false; error = 'ERR_API_NOT_FOUND' }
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

try {
  while ($true) {
    $client = $tcpListener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $stream.ReadTimeout = 5000

      $ms = New-Object System.IO.MemoryStream
      $buf = New-Object byte[] 8192
      $headerEnd = -1
      while ($ms.Length -lt 32768) {
        $n = $stream.Read($buf, 0, $buf.Length)
        if ($n -le 0) { break }
        $ms.Write($buf, 0, $n)
        $allBytes = $ms.ToArray()
        $hdrCheck = [System.Text.Encoding]::ASCII.GetString($allBytes)
        $headerEnd = $hdrCheck.IndexOf("`r`n`r`n")
        if ($headerEnd -ge 0) { break }
      }

      if ($ms.Length -eq 0) { $client.Close(); continue }
      $allBytes = $ms.ToArray()
      if ($headerEnd -lt 0) { $headerEnd = $allBytes.Length }
      $headerStr = [System.Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEnd)

      $lines = $headerStr -split "`r`n"
      $firstLine = $lines[0]
      $parts = $firstLine -split '\s+'
      if ($parts.Length -lt 2) { $client.Close(); continue }

      $method = $parts[0].ToUpperInvariant()
      $rawUrl = $parts[1]
      $reqPath = $rawUrl
      $queryStr = ''
      $qIdx = $rawUrl.IndexOf('?')
      if ($qIdx -ge 0) {
        $reqPath = $rawUrl.Substring(0, $qIdx)
        $queryStr = $rawUrl.Substring($qIdx + 1)
      }

      $bodyText = ''
      if ($method -eq 'POST') {
        $contentLength = 0
        foreach ($ln in $lines) {
          if ($ln -match '^(?i)Content-Length:\s*(\d+)') {
            $contentLength = [int]$matches[1]
            break
          }
        }
        $maxBody = 4 * 1024 * 1024
        if ($contentLength -gt $maxBody) {
          Send-Json $stream 413 'Payload Too Large' @{ ok = $false; error = 'ERR_TOO_LARGE' }
          $client.Close()
          continue
        }
        $bodyStart = $headerEnd + 4
        $bodyMs = New-Object System.IO.MemoryStream
        if ($allBytes.Length -gt $bodyStart) {
          $bodyMs.Write($allBytes, $bodyStart, $allBytes.Length - $bodyStart)
        }
        while ($bodyMs.Length -lt $contentLength) {
          $toRead = [Math]::Min($buf.Length, $contentLength - [int]$bodyMs.Length)
          $n = $stream.Read($buf, 0, $toRead)
          if ($n -le 0) { break }
          $bodyMs.Write($buf, 0, $n)
        }
        if ($bodyMs.Length -gt 0) {
          $bodyText = $utf8NoBom.GetString($bodyMs.ToArray())
        }
      }

      if ($reqPath.StartsWith('/api/')) {
        Handle-ApiRequest $stream $method $reqPath $queryStr $bodyText
        continue
      }

      if ($reqPath -eq '/' -or $reqPath -eq '') { $reqPath = '/index.html' }

      $reqPath = [System.Uri]::UnescapeDataString($reqPath)
      $relPath = $reqPath.TrimStart('/').Replace('/', '\')
      if ($relPath -match '(^|\\)\.(wallet-data|git)($|\\)') {
        Send-HttpResponse $stream 403 'Forbidden' 'text/plain; charset=utf-8' ($utf8NoBom.GetBytes('403 Forbidden'))
        continue
      }

      $fullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $relPath))
      $rootFull = [System.IO.Path]::GetFullPath($Root)

      if (-not $fullPath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-HttpResponse $stream 403 'Forbidden' 'text/plain; charset=utf-8' ($utf8NoBom.GetBytes('403 Forbidden'))
      } elseif (Test-Path $fullPath -PathType Leaf) {
        $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
        $ct = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
        $bytes = [System.IO.File]::ReadAllBytes($fullPath)
        Send-HttpResponse $stream 200 'OK' $ct $bytes
      } else {
        Send-HttpResponse $stream 404 'Not Found' 'text/plain; charset=utf-8' ($utf8NoBom.GetBytes('404 Not Found'))
      }
    } catch {
      try {
        Send-Json $stream 500 'Internal Server Error' @{ ok = $false; error = $_.Exception.Message }
      } catch {}
    } finally {
      try { $client.Close() } catch {}
    }
  }
} finally {
  $tcpListener.Stop()
}
