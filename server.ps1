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

try {
  [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12
} catch {}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$dataDir = Join-Path $Root '.wallet-data'
$accountsFile = Join-Path $dataDir 'accounts.json'
$adminFile = Join-Path $dataDir 'admin.json'
$adminSetupCodeFile = Join-Path $dataDir 'admin-setup-code.txt'
$smtpConfigFile = Join-Path $dataDir 'smtp.json'
$adminSessions = @{}

function Ensure-DataDir() {
  if (-not (Test-Path $dataDir)) {
    $null = New-Item -ItemType Directory -Path $dataDir -Force
  }
}
Ensure-DataDir

function Get-OrCreateAdminSetupCode() {
  if (Test-Path $adminFile -PathType Leaf) { return '' }
  Ensure-DataDir
  if (Test-Path $adminSetupCodeFile -PathType Leaf) {
    $existing = ([System.IO.File]::ReadAllText($adminSetupCodeFile, $utf8NoBom)).Trim()
    if ($existing) { return $existing }
  }
  $code = [WalletServerCrypto]::RandomHex(4).ToUpperInvariant()
  [System.IO.File]::WriteAllText($adminSetupCodeFile, $code, $utf8NoBom)
  return $code
}

function Read-AdminRecord() {
  if (Test-Path $adminFile -PathType Leaf) {
    $raw = [System.IO.File]::ReadAllText($adminFile, $utf8NoBom)
    if ($raw.Trim()) { return (ConvertFrom-Json $raw) }
  }
  return $null
}

function Write-AdminRecord($rec) {
  Ensure-DataDir
  $json = ConvertTo-Json -InputObject $rec -Depth 6
  [System.IO.File]::WriteAllText($adminFile, $json, $utf8NoBom)
  if (Test-Path $adminSetupCodeFile -PathType Leaf) {
    Remove-Item $adminSetupCodeFile -Force -ErrorAction SilentlyContinue
  }
}

function Is-ClientLoopback($client) {
  try {
    $ep = [System.Net.IPEndPoint]$client.Client.RemoteEndPoint
    $addr = $ep.Address
    if ($addr.IsIPv4MappedToIPv6) { $addr = $addr.MapToIPv4() }
    return [System.Net.IPAddress]::IsLoopback($addr)
  } catch {
    return $false
  }
}

function Get-HeaderValue($lines, [string]$headerName) {
  for ($i = 1; $i -lt $lines.Count; $i++) {
    $ln = $lines[$i]
    $colonIdx = $ln.IndexOf(':')
    if ($colonIdx -gt 0) {
      $key = $ln.Substring(0, $colonIdx).Trim()
      if ($key.Equals($headerName, [System.StringComparison]::OrdinalIgnoreCase)) {
        return $ln.Substring($colonIdx + 1).Trim()
      }
    }
  }
  return ''
}

function Issue-AdminSession([string]$username) {
  $token = [WalletServerCrypto]::RandomHex(32)
  $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  $adminSessions[$token] = @{
    username  = $username
    expiresAt = ($nowMs + 86400000) # 24 hours
  }
  return $token
}

function Get-ActiveAdminSession($lines) {
  $auth = Get-HeaderValue $lines 'Authorization'
  if (-not $auth) { return $null }
  if ($auth -match '^(?i)Bearer\s+(\S+)$') {
    $token = $matches[1]
    if ($adminSessions.ContainsKey($token)) {
      $sess = $adminSessions[$token]
      $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
      if ($nowMs -lt $sess.expiresAt) {
        return @{ token = $token; username = $sess.username }
      }
      $adminSessions.Remove($token)
    }
  }
  return $null
}

function Read-SmtpConfig() {
  if (Test-Path $smtpConfigFile -PathType Leaf) {
    $raw = [System.IO.File]::ReadAllText($smtpConfigFile, $utf8NoBom)
    if ($raw.Trim()) { return (ConvertFrom-Json $raw) }
  }
  return $null
}

function Write-SmtpConfig($cfg) {
  Ensure-DataDir
  $json = ConvertTo-Json -InputObject $cfg -Depth 4
  [System.IO.File]::WriteAllText($smtpConfigFile, $json, $utf8NoBom)
}

function Normalize-Phone([string]$raw) {
  if ($null -eq $raw) { return '' }
  $sb = New-Object System.Text.StringBuilder
  foreach ($ch in $raw.ToCharArray()) {
    $code = [int][char]$ch
    if ($code -ge 0x17E0 -and $code -le 0x17E9) {
      $null = $sb.Append([char]($code - 0x17E0 + 0x30))
    } else {
      $null = $sb.Append($ch)
    }
  }
  $s = ($sb.ToString() -replace '[\s\-\.\(\)]', '')
  if ($s.StartsWith('+855')) {
    $rest = $s.Substring(4)
    $s = if ($rest.StartsWith('0')) { $rest } else { '0' + $rest }
  } elseif ($s.StartsWith('855') -and $s.Length -ge 11) {
    $rest = $s.Substring(3)
    $s = if ($rest.StartsWith('0')) { $rest } else { '0' + $rest }
  }
  if ($s -match '^\d{8,15}$') { return $s }
  return ''
}

function Normalize-Gmail([string]$raw) {
  if ($null -eq $raw) { return '' }
  $s = $raw.Trim().ToLowerInvariant()
  if ($s -match '^[a-z0-9][a-z0-9._%+\-]*@(?:gmail|googlemail)\.com$') {
    return $s
  }
  return ''
}

function Send-GmailMessage($smtpCfg, [string]$toEmail, [string]$subject, [string]$htmlBody) {
  $senderName = if ($smtpCfg.senderName) { [string]$smtpCfg.senderName } else { 'My Wallet' }
  $msg = New-Object System.Net.Mail.MailMessage
  $msg.From = New-Object System.Net.Mail.MailAddress([string]$smtpCfg.smtpUser, $senderName, [System.Text.Encoding]::UTF8)
  $msg.To.Add($toEmail)
  $msg.Subject = $subject
  $msg.SubjectEncoding = [System.Text.Encoding]::UTF8
  $msg.BodyEncoding = [System.Text.Encoding]::UTF8
  $msg.IsBodyHtml = $true
  $msg.Body = $htmlBody

  $client = New-Object System.Net.Mail.SmtpClient('smtp.gmail.com', 587)
  $client.EnableSsl = $true
  $client.UseDefaultCredentials = $false
  $client.Credentials = New-Object System.Net.NetworkCredential([string]$smtpCfg.smtpUser, [string]$smtpCfg.smtpPass)
  $client.Timeout = 15000
  try {
    $client.Send($msg)
  } finally {
    $msg.Dispose()
    $client.Dispose()
  }
}

function Generate-UniquePasscode($acc) {
  $bytes = New-Object byte[] 4
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    for ($attempt = 0; $attempt -lt 12; $attempt++) {
      $rng.GetBytes($bytes)
      $num = ([BitConverter]::ToUInt32($bytes, 0) % 90000000) + 10000000
      $cand = [string]$num
      if (Verify-AccountPassword $acc $cand) { continue }
      if ($acc.lastAutoCodeHash) {
        $checkPrev = [WalletServerCrypto]::Sha256Hex("auto:$($acc.id):$cand")
        if ($checkPrev -eq [string]$acc.lastAutoCodeHash) { continue }
      }
      return $cand
    }
    $rng.GetBytes($bytes)
    return [string](([BitConverter]::ToUInt32($bytes, 0) % 90000000) + 10000000)
  } finally {
    $rng.Dispose()
  }
}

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
    phone       = if ($acc.phone) { [string]$acc.phone } else { '' }
    gmail       = if ($acc.gmail) { [string]$acc.gmail } else { '' }
    avatar      = (Read-UserAvatar $acc.id)
    createdAt   = $acc.createdAt
  }
}

function Send-HttpResponse($stream, [int]$statusCode, [string]$statusText, [string]$contentType, [byte[]]$bodyBytes) {
  $header = "HTTP/1.1 $statusCode $statusText`r`nContent-Type: $contentType`r`nContent-Length: $($bodyBytes.Length)`r`nCache-Control: no-store, no-cache, must-revalidate, max-age=0`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Methods: GET, POST, OPTIONS`r`nAccess-Control-Allow-Headers: Content-Type, Authorization`r`nConnection: close`r`n`r`n"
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

function Handle-AdminApiRequest($stream, [string]$method, [string]$reqPath, $lines, $payload, [bool]$isLoopback) {
  if ($method -eq 'GET' -and $reqPath -eq '/api/admin/status') {
    $adminRec = Read-AdminRecord
    $sess = Get-ActiveAdminSession $lines
    Send-Json $stream 200 'OK' @{
      ok            = $true
      configured    = ($null -ne $adminRec)
      isLocal       = $isLoopback
      authenticated = ($null -ne $sess)
      admin         = if ($sess -and $adminRec) { @{ username = $adminRec.username; displayName = $adminRec.displayName } } else { $null }
    }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/admin/setup') {
    if ($null -ne (Read-AdminRecord)) {
      Send-Json $stream 403 'Forbidden' @{ ok = $false; error = 'ERR_ADMIN_ALREADY_SET' }
      return
    }
    if (-not $isLoopback) {
      $expectedCode = Get-OrCreateAdminSetupCode
      $givenCode = ([string]$payload.setupCode).Trim().ToUpperInvariant()
      if (-not $expectedCode -or $givenCode -ne $expectedCode) {
        Send-Json $stream 403 'Forbidden' @{ ok = $false; error = 'ERR_INVALID_SETUP_CODE' }
        return
      }
    }
    $username = Normalize-Username $payload.username
    $displayName = ([string]$payload.displayName).Trim()
    if (-not $displayName) { $displayName = 'Admin' }
    $password = [string]$payload.password
    if ($username.Length -lt 3) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_USERNAME_SHORT' }
      return
    }
    if ($password.Length -lt 4) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_PASSWORD_SHORT' }
      return
    }
    $salt = [WalletServerCrypto]::RandomHex(16)
    $hash = [WalletServerCrypto]::Sha256Hex("${salt}:${password}")
    $rec = [PSCustomObject]@{
      username     = $username
      displayName  = $displayName
      salt         = $salt
      passwordHash = $hash
      createdAt    = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    }
    Write-AdminRecord $rec
    $token = Issue-AdminSession $username
    Send-Json $stream 200 'OK' @{
      ok    = $true
      token = $token
      admin = @{ username = $username; displayName = $displayName }
    }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/admin/login') {
    $adminRec = Read-AdminRecord
    if ($null -eq $adminRec) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_ADMIN_NOT_SET' }
      return
    }
    $username = Normalize-Username $payload.username
    $password = [string]$payload.password
    if ($username -ne (Normalize-Username $adminRec.username) -or -not (Verify-AccountPassword $adminRec $password)) {
      Send-Json $stream 401 'Unauthorized' @{ ok = $false; error = 'ERR_INVALID_CREDENTIALS' }
      return
    }
    $token = Issue-AdminSession $adminRec.username
    Send-Json $stream 200 'OK' @{
      ok    = $true
      token = $token
      admin = @{ username = $adminRec.username; displayName = $adminRec.displayName }
    }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/admin/logout') {
    $sess = Get-ActiveAdminSession $lines
    if ($sess -and $sess.token) {
      $adminSessions.Remove($sess.token)
    }
    Send-Json $stream 200 'OK' @{ ok = $true }
    return
  }

  # All endpoints below strictly require an active Admin session token
  $activeSess = Get-ActiveAdminSession $lines
  if ($null -eq $activeSess) {
    Send-Json $stream 401 'Unauthorized' @{ ok = $false; error = 'ERR_UNAUTHORIZED' }
    return
  }

  if ($method -eq 'GET' -and $reqPath -eq '/api/admin/overview') {
    $accounts = Read-Accounts
    $smtpCfg = Read-SmtpConfig
    $usersOut = New-Object System.Collections.ArrayList
    $autoResetCount = 0
    $usersWithAvatar = 0

    foreach ($acc in $accounts) {
      $av = Read-UserAvatar $acc.id
      $hasAv = [bool]$av
      if ($hasAv) { $usersWithAvatar++ }
      if ($acc.lastAutoResetAt) { $autoResetCount++ }

      $null = $usersOut.Add(@{
        id              = $acc.id
        username        = $acc.username
        displayName     = $acc.displayName
        phone           = if ($acc.phone) { [string]$acc.phone } else { '' }
        gmail           = if ($acc.gmail) { [string]$acc.gmail } else { '' }
        createdAt       = $acc.createdAt
        hasAvatar       = $hasAv
        lastAutoResetAt = $acc.lastAutoResetAt
      })
    }

    Send-Json $stream 200 'OK' @{
      ok      = $true
      summary = @{
        totalUsers      = $accounts.Count
        autoResetCount  = $autoResetCount
        usersWithAvatar = $usersWithAvatar
        smtpConfigured  = ($null -ne $smtpCfg -and [bool]$smtpCfg.smtpUser -and [bool]$smtpCfg.smtpPass)
      }
      smtp    = @{
        configured = ($null -ne $smtpCfg -and [bool]$smtpCfg.smtpUser -and [bool]$smtpCfg.smtpPass)
        smtpUser   = if ($smtpCfg) { [string]$smtpCfg.smtpUser } else { '' }
        senderName = if ($smtpCfg -and $smtpCfg.senderName) { [string]$smtpCfg.senderName } else { 'My Wallet' }
      }
      users   = @($usersOut.ToArray())
    }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/admin/smtp') {
    $smtpUser = Normalize-Gmail ([string]$payload.smtpUser)
    $smtpPass = ([string]$payload.smtpPass).Replace(' ', '').Trim()
    $senderName = ([string]$payload.senderName).Trim()
    if (-not $senderName) { $senderName = 'My Wallet' }

    $prevCfg = Read-SmtpConfig
    if (-not $smtpPass -and $prevCfg -and $prevCfg.smtpPass) {
      $smtpPass = [string]$prevCfg.smtpPass
    }
    if (-not $smtpUser) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_GMAIL_INVALID' }
      return
    }
    if (-not $smtpPass -or $smtpPass.Length -lt 8) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_SMTP_PASS_INVALID' }
      return
    }

    Write-SmtpConfig @{
      smtpUser   = $smtpUser
      smtpPass   = $smtpPass
      senderName = $senderName
      updatedAt  = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    }
    Send-Json $stream 200 'OK' @{ ok = $true; smtpUser = $smtpUser; senderName = $senderName }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/admin/smtp-test') {
    $smtpCfg = Read-SmtpConfig
    if ($null -eq $smtpCfg -or -not $smtpCfg.smtpUser -or -not $smtpCfg.smtpPass) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_SMTP_NOT_CONFIGURED' }
      return
    }
    $toEmail = if ($payload -and $payload.toEmail) { Normalize-Gmail ([string]$payload.toEmail) } else { [string]$smtpCfg.smtpUser }
    if (-not $toEmail) { $toEmail = [string]$smtpCfg.smtpUser }
    try {
      Send-GmailMessage $smtpCfg $toEmail 'My Wallet - Gmail SMTP Test' '<div style="font-family:sans-serif;padding:16px;"><h2>✅ Gmail SMTP ដំណើរការល្អ!</h2><p>ប្រព័ន្ធផ្ញើលេខកូដស្វ័យប្រវត្តិរបស់កម្មវិធី My Wallet ត្រូវបានតភ្ជាប់ជោគជ័យ។</p></div>'
      Send-Json $stream 200 'OK' @{ ok = $true; sentTo = $toEmail }
    } catch {
      Send-Json $stream 502 'Bad Gateway' @{ ok = $false; error = 'ERR_SMTP_SEND_FAILED'; detail = $_.Exception.Message }
    }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/admin/delete-user') {
    $targetId = Safe-Id ([string]$payload.userId)
    if (-not $targetId) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_INVALID_PAYLOAD' }
      return
    }
    $accounts = Read-Accounts
    $kept = New-Object System.Collections.ArrayList
    $removed = $false
    foreach ($acc in $accounts) {
      if ($acc.id -eq $targetId) {
        $removed = $true
      } else {
        $null = $kept.Add($acc)
      }
    }
    if (-not $removed) {
      Send-Json $stream 404 'Not Found' @{ ok = $false; error = 'ERR_NOT_FOUND' }
      return
    }
    Write-Accounts $kept
    $stPath = Get-StatePath $targetId
    if (Test-Path $stPath -PathType Leaf) { Remove-Item $stPath -Force -ErrorAction SilentlyContinue }
    $avPath = Get-AvatarPath $targetId
    if (Test-Path $avPath -PathType Leaf) { Remove-Item $avPath -Force -ErrorAction SilentlyContinue }
    Send-Json $stream 200 'OK' @{ ok = $true }
    return
  }

  if ($method -eq 'POST' -and $reqPath -eq '/api/admin/password') {
    $adminRec = Read-AdminRecord
    if ($null -eq $adminRec) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_ADMIN_NOT_SET' }
      return
    }
    $oldPassword = [string]$payload.oldPassword
    $newPassword = [string]$payload.newPassword
    if ($newPassword.Length -lt 4) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_PASSWORD_SHORT' }
      return
    }
    if (-not (Verify-AccountPassword $adminRec $oldPassword)) {
      Send-Json $stream 403 'Forbidden' @{ ok = $false; error = 'ERR_WRONG_OLD_PASSWORD' }
      return
    }
    $newSalt = [WalletServerCrypto]::RandomHex(16)
    $newHash = [WalletServerCrypto]::Sha256Hex("${newSalt}:${newPassword}")
    $adminRec.salt = $newSalt
    $adminRec.passwordHash = $newHash
    Write-AdminRecord $adminRec
    Send-Json $stream 200 'OK' @{ ok = $true }
    return
  }

  Send-Json $stream 404 'Not Found' @{ ok = $false; error = 'ERR_API_NOT_FOUND' }
}

function Handle-ApiRequest($stream, [string]$method, [string]$reqPath, [string]$queryStr, [string]$bodyText, $lines, [bool]$isLoopback) {
  if ($method -eq 'OPTIONS') {
    Send-HttpResponse $stream 204 'No Content' 'text/plain' ([byte[]]@())
    return
  }

  $payload = $null
  if ($method -eq 'POST' -and $bodyText) {
    $payload = ConvertFrom-Json $bodyText
  }

  if ($reqPath.StartsWith('/api/admin/')) {
    Handle-AdminApiRequest $stream $method $reqPath $lines $payload $isLoopback
    return
  }

  if ($method -eq 'GET' -and $reqPath -eq '/api/auth/status') {
    $accounts = Read-Accounts
    Send-Json $stream 200 'OK' @{ ok = $true; hasAccounts = ($accounts.Count -gt 0) }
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
    $phone = Normalize-Phone ([string]$payload.phone)
    $gmail = Normalize-Gmail ([string]$payload.gmail)
    $salt = [string]$payload.salt
    $passwordHash = [string]$payload.passwordHash
    $userId = Safe-Id ([string]$payload.id)

    if (-not $displayName -or $username.Length -lt 3 -or -not $salt -or -not $passwordHash -or -not $userId) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_INVALID_PAYLOAD' }
      return
    }
    if (-not $phone) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_PHONE_INVALID' }
      return
    }
    if (-not $gmail) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_GMAIL_INVALID' }
      return
    }

    $accounts = Read-Accounts
    if ($accounts | Where-Object { (Normalize-Username $_.username) -eq $username } | Select-Object -First 1) {
      Send-Json $stream 409 'Conflict' @{ ok = $false; error = 'ERR_USER_EXISTS' }
      return
    }
    if ($accounts | Where-Object { $_.phone -and (Normalize-Phone $_.phone) -eq $phone } | Select-Object -First 1) {
      Send-Json $stream 409 'Conflict' @{ ok = $false; error = 'ERR_PHONE_EXISTS' }
      return
    }
    if ($accounts | Where-Object { $_.gmail -and (Normalize-Gmail $_.gmail) -eq $gmail } | Select-Object -First 1) {
      Send-Json $stream 409 'Conflict' @{ ok = $false; error = 'ERR_GMAIL_EXISTS' }
      return
    }

    $newAcc = [PSCustomObject]@{
      id           = $userId
      username     = $username
      displayName  = $displayName
      phone        = $phone
      gmail        = $gmail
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
    $rawId = [string]$payload.username
    $username = Normalize-Username $rawId
    $normPhone = Normalize-Phone $rawId
    $normGmail = Normalize-Gmail $rawId
    $password = [string]$payload.password
    if (-not $username -or -not $password) {
      Send-Json $stream 401 'Unauthorized' @{ ok = $false; error = 'ERR_INVALID_CREDENTIALS'; reason = 'NOT_FOUND' }
      return
    }

    $accounts = Read-Accounts
    $found = $accounts | Where-Object {
      ((Normalize-Username $_.username) -eq $username) -or
      ($normPhone -and $_.phone -and (Normalize-Phone $_.phone) -eq $normPhone) -or
      ($normGmail -and $_.gmail -and (Normalize-Gmail $_.gmail) -eq $normGmail)
    } | Select-Object -First 1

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
    $phone = if ($acc.phone) { Normalize-Phone ([string]$acc.phone) } else { '' }
    $gmail = if ($acc.gmail) { Normalize-Gmail ([string]$acc.gmail) } else { '' }
    $accounts = Read-Accounts
    $existing = $accounts | Where-Object { (Normalize-Username $_.username) -eq $username } | Select-Object -First 1

    if (-not $existing) {
      $newAcc = [PSCustomObject]@{
        id           = $userId
        username     = $username
        displayName  = ([string]$acc.displayName).Trim()
        phone        = $phone
        gmail        = $gmail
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

  if ($method -eq 'POST' -and $reqPath -eq '/api/auth/auto-reset-password') {
    $phone = Normalize-Phone ([string]$payload.phone)
    $gmail = Normalize-Gmail ([string]$payload.gmail)
    if (-not $phone) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_PHONE_INVALID' }
      return
    }
    if (-not $gmail) {
      Send-Json $stream 400 'Bad Request' @{ ok = $false; error = 'ERR_GMAIL_INVALID' }
      return
    }

    $smtpCfg = Read-SmtpConfig
    if ($null -eq $smtpCfg -or -not $smtpCfg.smtpUser -or -not $smtpCfg.smtpPass) {
      Send-Json $stream 503 'Service Unavailable' @{ ok = $false; error = 'ERR_SMTP_NOT_CONFIGURED' }
      return
    }

    $accounts = Read-Accounts
    $found = $accounts | Where-Object {
      $_.phone -and $_.gmail -and
      ((Normalize-Phone $_.phone) -eq $phone) -and
      ((Normalize-Gmail $_.gmail) -eq $gmail)
    } | Select-Object -First 1

    if (-not $found) {
      Send-Json $stream 404 'Not Found' @{ ok = $false; error = 'ERR_ACCOUNT_CONTACT_MISMATCH' }
      return
    }

    $newCode = Generate-UniquePasscode $found
    $safeName = [System.Net.WebUtility]::HtmlEncode([string]$found.displayName)
    $safeUser = [System.Net.WebUtility]::HtmlEncode([string]$found.username)
    $subject = "My Wallet - លេខសម្ងាត់ថ្មីរបស់អ្នក ($($found.username))"
    $htmlBody = @"
<div style="font-family:'Kantumruy Pro',Arial,sans-serif;max-width:480px;margin:auto;border:1px solid #9ccbf7;border-radius:16px;padding:20px;background:#f5faff;color:#0d2b4e;">
  <h2 style="margin:0 0 8px;color:#1d75d8;">🔑 លេខសម្ងាត់ថ្មី • New Passcode</h2>
  <p style="margin:0 0 12px;">សួរស្តី <strong>$safeName</strong> (@$safeUser)!</p>
  <p style="margin:0 0 14px;">ប្រព័ន្ធបានបង្កើតលេខសម្ងាត់ថ្មីដោយស្វ័យប្រវត្តិសម្រាប់គណនីរបស់អ្នក៖</p>
  <div style="background:#ffffff;border:2px dashed #3182e0;border-radius:12px;padding:14px;text-align:center;font-size:26px;font-weight:800;letter-spacing:4px;color:#145eb8;margin-bottom:14px;">$newCode</div>
  <p style="margin:0;font-size:13px;color:#4f77a3;">សូមប្រើលេខកូដនេះដើម្បីចូលប្រើកម្មវិធីវិញ រួចអ្នកអាចផ្លាស់ប្តូរលេខសម្ងាត់ផ្ទាល់ខ្លួនក្នុង Settings បានគ្រប់ពេល។</p>
</div>
"@

    try {
      Send-GmailMessage $smtpCfg $gmail $subject $htmlBody
    } catch {
      Send-Json $stream 502 'Bad Gateway' @{ ok = $false; error = 'ERR_SMTP_SEND_FAILED'; detail = $_.Exception.Message }
      return
    }

    $newSalt = [WalletServerCrypto]::RandomHex(16)
    $newHash = [WalletServerCrypto]::Sha256Hex("${newSalt}:${newCode}")
    $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $codeFingerprint = [WalletServerCrypto]::Sha256Hex("auto:$($found.id):$newCode")

    $found.salt = $newSalt
    $found.passwordHash = $newHash
    $found | Add-Member -NotePropertyName 'lastAutoResetAt' -NotePropertyValue $nowMs -Force
    $found | Add-Member -NotePropertyName 'lastAutoCodeHash' -NotePropertyValue $codeFingerprint -Force
    Write-Accounts $accounts

    Send-Json $stream 200 'OK' @{ ok = $true; sentTo = $gmail }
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

$setupCode = Get-OrCreateAdminSetupCode
Write-Host "My Wallet PWA server running (Ctrl+C to stop)"
Write-Host "  Local:   http://localhost:$Port/"
Write-Host "  Mobile:  http://${lanIP}:$Port/"
Write-Host "  Admin:   http://localhost:$Port/admin"
if ($setupCode) { Write-Host "  Admin Setup Code (LAN): $setupCode" }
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
        $isLoopback = Is-ClientLoopback $client
        Handle-ApiRequest $stream $method $reqPath $queryStr $bodyText $lines $isLoopback
        continue
      }

      if ($reqPath -eq '/' -or $reqPath -eq '') { $reqPath = '/index.html' }
      elseif ($reqPath -eq '/admin' -or $reqPath -eq '/admin/') { $reqPath = '/admin.html' }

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
