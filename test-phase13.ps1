<#
.SYNOPSIS
  Phase 13 test: deployment readiness, and optionally the live shop.

.EXAMPLE
  .\test-phase13.ps1
      Local: files, backend tests, frontend build, a production rehearsal
      on port 5055, Git hygiene.

.EXAMPLE
  .\test-phase13.ps1 -SkipInstall
      Same, without npm install.

.EXAMPLE
  .\test-phase13.ps1 -DeployedUrl https://sillage.onrender.com -SkipLocal
      Only the live shop: health, pages, headers, search, sign-in origin,
      forged-IP check.
#>
[CmdletBinding()]
param(
  [string]$DeployedUrl = '',
  [switch]$SkipInstall,
  [switch]$SkipLocal
)

$ErrorActionPreference = 'Stop'
$Root     = $PSScriptRoot
$Backend  = Join-Path $Root 'backend'
$Frontend = Join-Path $Root 'frontend'
$OnWindows = ($env:OS -eq 'Windows_NT')
$Npm = if ($OnWindows) { 'npm.cmd' } else { 'npm' }

$script:Pass = 0
$script:Fail = 0
$script:Warn = 0
function Ok([string]$m)      { Write-Host "  [PASS] $m" -ForegroundColor Green;  $script:Pass++ }
function Bad([string]$m)     { Write-Host "  [FAIL] $m" -ForegroundColor Red;    $script:Fail++ }
function Note([string]$m)    { Write-Host "  [WARN] $m" -ForegroundColor Yellow; $script:Warn++ }
function Info([string]$m)    { Write-Host "         $m" -ForegroundColor DarkGray }
function Section([string]$m) { Write-Host ''; Write-Host "== $m" -ForegroundColor Cyan }
function Check([bool]$cond, [string]$m) { if ($cond) { Ok $m } else { Bad $m } }

# ---------------------------------------------------------------- helpers

# HTTP without exceptions for 4xx/5xx, on Windows PowerShell 5.1 and 7.
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Net.Http
$HttpHandler = New-Object System.Net.Http.HttpClientHandler
$HttpHandler.AllowAutoRedirect = $false
$Http = New-Object System.Net.Http.HttpClient($HttpHandler)
$Http.Timeout = [TimeSpan]::FromSeconds(100)

function Invoke-Http {
  param([string]$Url, [string]$Method = 'GET', [hashtable]$Headers = @{}, [string]$Body = '')
  $req = New-Object System.Net.Http.HttpRequestMessage((New-Object System.Net.Http.HttpMethod($Method)), $Url)
  foreach ($k in $Headers.Keys) { [void]$req.Headers.TryAddWithoutValidation($k, [string]$Headers[$k]) }
  if ($Body) {
    $req.Content = New-Object System.Net.Http.StringContent($Body, [System.Text.Encoding]::UTF8, 'application/json')
  }
  try {
    $res = $Http.SendAsync($req).GetAwaiter().GetResult()
  } catch {
    return [pscustomobject]@{ Status = 0; Headers = @{}; Body = ''; Error = $_.Exception.Message }
  }
  $text = $res.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  $h = @{}
  foreach ($p in $res.Headers)         { $h[$p.Key.ToLowerInvariant()] = ($p.Value -join ', ') }
  foreach ($p in $res.Content.Headers) { $h[$p.Key.ToLowerInvariant()] = ($p.Value -join ', ') }
  return [pscustomobject]@{ Status = [int]$res.StatusCode; Headers = $h; Body = $text; Error = '' }
}

function Get-Header($res, [string]$name) {
  if ($res.Headers.ContainsKey($name)) { return [string]$res.Headers[$name] }
  return ''
}

# Runs a native command in a folder; returns exit code and output text.
function Invoke-Native {
  param([string]$Dir, [string]$Exe, [string[]]$ArgList = @())
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'      # stderr lines must not abort the script
  Push-Location $Dir
  try {
    $out = & $Exe @ArgList 2>&1 | ForEach-Object { "$_" }
    $code = $LASTEXITCODE
  } finally {
    Pop-Location
    $ErrorActionPreference = $prev
  }
  $text = (($out -join "`n") -replace "\x1b\[[0-9;]*m", '')
  return [pscustomobject]@{ Code = $code; Out = $text }
}

function Show-Tail([string]$text, [int]$lines = 15) {
  $all = $text -split "`n"
  $all | Select-Object -Last $lines | ForEach-Object { Info $_ }
}

function New-Secret {
  $bytes = New-Object byte[] 48
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  return (-join ($bytes | ForEach-Object { $_.ToString('x2') }))
}

Write-Host ''
Write-Host 'Phase 13 - Deployment' -ForegroundColor White
Write-Host "Project: $Root"

if (-not $SkipLocal) {

  # ============================================================ 1. files
  Section '1. Phase 13 files'
  $files = @(
    'render.yaml', '.github\workflows\ci.yml', '.gitignore', '.gitattributes',
    'README.md', 'docs\DEPLOYMENT.md', 'README-phase-13.md',
    'backend\src\middleware\frontend.js', 'backend\src\middleware\clientIp.js',
    'backend\src\services\uploadStorage.js', 'backend\src\models\all.js',
    'backend\src\scripts\createAdmin.js', 'backend\src\scripts\ensureIndexes.js',
    'backend\tests\suites\deploy.test.js', 'backend\tests\suites\admin-products.test.js',
    'backend\package-lock.json', 'frontend\package-lock.json'
  )
  $missing = @($files | Where-Object { -not (Test-Path (Join-Path $Root $_)) })
  Check ($missing.Count -eq 0) "all $($files.Count) expected files present$(if ($missing.Count) { ': missing ' + ($missing -join ', ') })"

  $src = Get-Content (Join-Path $Backend 'src\serializers\product.serializer.js') -Raw
  Check ($src -match 'serializeAdminProduct') 'admin product status fix is in place'

  $nodeV = (Invoke-Native $Root 'node' @('-v')).Out.Trim()
  if ($nodeV -match '^v(\d+)\.(\d+)') {
    $ok = ([int]$Matches[1] -gt 22) -or ([int]$Matches[1] -eq 22 -and [int]$Matches[2] -ge 12)
    Check $ok "Node.js $nodeV (needs 22.12 or newer; Render uses 24)"
  } else {
    Bad "Node.js not found ($nodeV)"
  }

  # ============================================================ 2. backend
  Section '2. Backend: install, audit, tests'
  if (-not $SkipInstall) {
    $r = Invoke-Native $Backend $Npm @('install', '--no-fund')
    Check ($r.Code -eq 0) 'npm install'
    if ($r.Code -ne 0) { Show-Tail $r.Out }
  }
  $r = Invoke-Native $Backend $Npm @('audit', '--omit=dev')
  Check ($r.Out -match 'found 0 vulnerabilities') 'npm audit (production dependencies): 0 vulnerabilities'
  if ($r.Out -notmatch 'found 0 vulnerabilities') { Show-Tail $r.Out 8 }

  Info 'Running the backend tests (about a minute)...'
  $r = Invoke-Native $Backend $Npm @('test')
  $filesOk = $r.Out -match 'Test Files\s+(\d+) passed'
  $nFiles = if ($filesOk) { [int]$Matches[1] } else { 0 }
  $testsOk = $r.Out -match 'Tests\s+(\d+) passed'
  $nTests = if ($testsOk) { [int]$Matches[1] } else { 0 }
  $anyFailed = $r.Out -match '(?m)^\s*(Test Files|Tests)\s.*\bfailed\b'
  Check ($r.Code -eq 0 -and -not $anyFailed -and $nFiles -ge 11 -and $nTests -ge 167) "backend tests: $nFiles files, $nTests tests passed (expected 11 / 167)"
  if ($r.Code -ne 0 -or $anyFailed) { Show-Tail $r.Out 25 }

  # ============================================================ 3. frontend
  Section '3. Frontend: install, policy check, build'
  if (-not $SkipInstall) {
    $r = Invoke-Native $Frontend $Npm @('install', '--no-fund')
    Check ($r.Code -eq 0) 'npm install'
    if ($r.Code -ne 0) { Show-Tail $r.Out }
  }
  $r = Invoke-Native $Frontend 'node' @('scripts/check-policies.mjs')
  Check ($r.Code -eq 0) 'policy pages match the shop settings'
  if ($r.Code -ne 0) { Show-Tail $r.Out }

  $r = Invoke-Native $Frontend $Npm @('run', 'build')
  $indexHtml = Join-Path $Frontend 'dist\index.html'
  Check ($r.Code -eq 0 -and (Test-Path $indexHtml)) 'npm run build produced dist\index.html'
  if ($r.Code -ne 0) { Show-Tail $r.Out }

  # ============================================================ 4. rehearsal
  Section '4. Production rehearsal (backend serves the shop on port 5055)'
  $port = 5055
  $base = "http://localhost:$port"
  if (-not (Test-Path (Join-Path $Backend '.env'))) {
    Note 'backend\.env not found - skipping (the rehearsal uses its MONGO_URI)'
  } elseif ((Invoke-Http "$base/api/health").Status -ne 0) {
    Note "port $port is already in use - skipping"
  } elseif (-not (Test-Path $indexHtml)) {
    Bad 'no frontend build to serve - skipping'
  } else {
    Info 'Uses the MONGO_URI from backend\.env; only reads (plus one failed sign-in).'
    # Variables for the child process only; restored right after it starts.
    $vars = @{
      NODE_ENV = 'production'; PORT = "$port"; SITE_URL = $base; CLIENT_URL = $base
      JWT_SECRET = (New-Secret); SERVE_FRONTEND = 'true'; UPLOAD_STORAGE = 'disk'; CSP_MODE = 'enforce'
    }
    $saved = @{}
    foreach ($k in $vars.Keys) {
      $saved[$k] = [Environment]::GetEnvironmentVariable($k, 'Process')
      [Environment]::SetEnvironmentVariable($k, $vars[$k], 'Process')
    }
    $tmp = [System.IO.Path]::GetTempPath()
    $logOut = Join-Path $tmp 'sillage-p13-server.out.log'
    $logErr = Join-Path $tmp 'sillage-p13-server.err.log'
    try {
      $proc = Start-Process -FilePath 'node' -ArgumentList 'src/server.js' -WorkingDirectory $Backend `
        -PassThru -NoNewWindow -RedirectStandardOutput $logOut -RedirectStandardError $logErr
    } finally {
      foreach ($k in $vars.Keys) { [Environment]::SetEnvironmentVariable($k, $saved[$k], 'Process') }
    }

    $health = $null
    $deadline = (Get-Date).AddSeconds(60)
    while ((Get-Date) -lt $deadline -and -not $proc.HasExited) {
      $health = Invoke-Http "$base/api/health"
      if ($health.Status -eq 200) { break }
      Start-Sleep -Milliseconds 700
    }

    try {
      if ($null -eq $health -or $health.Status -ne 200) {
        Bad "server did not become healthy (status $(if ($health) { $health.Status } else { 'n/a' }))"
        if (Test-Path $logOut) { Show-Tail (Get-Content $logOut -Raw) }
        if (Test-Path $logErr) { Show-Tail (Get-Content $logErr -Raw) }
      } else {
        Check ($health.Body -match '"database":"up"') 'GET /api/health: 200, database up'

        $page = Invoke-Http "$base/"
        Check ($page.Status -eq 200 -and (Get-Header $page 'content-type') -match 'text/html') 'GET /: the shop page'
        Check ((Get-Header $page 'content-security-policy') -match "script-src 'self'") 'pages carry the Content-Security-Policy'
        Check ((Get-Header $page 'referrer-policy') -eq 'strict-origin-when-cross-origin') 'pages carry the shop referrer policy'
        Check ((Get-Header $page 'cache-control') -eq 'no-cache') 'index.html is never cached'

        foreach ($p in @('/shop/women', '/admin', '/product/some-slug')) {
          $r = Invoke-Http "$base$p"
          Check ($r.Status -eq 200 -and $r.Body -match 'id="root"') "GET ${p}: answered with the app"
        }

        if ($page.Body -match '(/assets/[^"]+\.js)') {
          $asset = Invoke-Http "$base$($Matches[1])"
          Check ($asset.Status -eq 200 -and (Get-Header $asset 'cache-control') -match 'immutable') "GET $($Matches[1]): cached for a year"
        } else {
          Bad 'no /assets/*.js reference found in index.html'
        }
        $miss = Invoke-Http "$base/assets/no-such-file-123.js"
        Check ($miss.Status -eq 404) 'a missing build file is a 404, not the page'

        $search = Invoke-Http "$base/api/products?q=oud&limit=1"
        Check ($search.Status -eq 200) "search works (text index present): $($search.Status)"

        $robots = Invoke-Http "$base/robots.txt"
        Check ($robots.Body -match [regex]::Escape("Sitemap: $base/sitemap.xml")) 'robots.txt points to this address'

        $bad = '{"email":"nobody@example.invalid","password":"wrong-password-1"}'
        $own = Invoke-Http "$base/api/auth/login" 'POST' @{ Origin = $base } $bad
        Check ($own.Status -eq 401) "sign-in from the shop's own address is accepted for checking (401 for a wrong password): $($own.Status)"
        $evil = Invoke-Http "$base/api/auth/login" 'POST' @{ Origin = 'https://evil.example' } $bad
        Check ($evil.Status -eq 403) "sign-in from another site is blocked: $($evil.Status)"
      }
    } finally {
      if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
      Info 'rehearsal server stopped'
    }
  }

  # ============================================================ 5. git
  Section '5. Git hygiene'
  $gi = Get-Content (Join-Path $Root '.gitignore') -Raw
  foreach ($pat in @('.env', '.env.*', '!.env.example', 'node_modules/', 'backend/uploads/', 'backend/_backup/')) {
    Check ($gi -match ('(?m)^' + [regex]::Escape($pat) + '\s*$')) ".gitignore has $pat"
  }
  if (Test-Path (Join-Path $Backend '_backup')) {
    Note 'backend\_backup\ exists - delete it before the first push (it is ignored, but should not exist)'
  }

  $git = Get-Command git -ErrorAction SilentlyContinue
  if (-not $git) {
    Note 'Git is not installed - install it from git-scm.com (docs/DEPLOYMENT.md step 2)'
  } elseif (-not (Test-Path (Join-Path $Root '.git'))) {
    Note 'no Git repository yet - create it in docs/DEPLOYMENT.md step 2, then run this script again'
  } else {
    $ci = Invoke-Native $Root 'git' @('check-ignore', '-q', 'backend/.env')
    Check ($ci.Code -eq 0) 'backend/.env is ignored by Git'

    $tracked = (Invoke-Native $Root 'git' @('ls-files')).Out -split "`n"
    $leaks = @($tracked | Where-Object {
      ($_ -match '(^|/)\.env($|\.)' -and $_ -notmatch '\.env\.example$') -or
      $_ -match '(^|/)node_modules/' -or $_ -match '^backend/uploads/' -or
      $_ -match '(^|/)dist/' -or $_ -match '^backend/_backup/'
    })
    Check ($leaks.Count -eq 0) "nothing secret or generated is tracked$(if ($leaks.Count) { ': ' + (($leaks | Select-Object -First 5) -join ', ') })"

    $hist = (Invoke-Native $Root 'git' @('log', '--all', '--oneline', '--', 'backend/.env')).Out.Trim()
    Check ($hist -eq '') 'backend/.env was never committed (history is clean)'
    if ($hist) { Info 'Rotate the Atlas password and JWT_SECRET: committed secrets must be treated as public.' }
  }
}

# ================================================================ 6. remote
if ($DeployedUrl) {
  Section "6. Live shop: $DeployedUrl"
  $u = $DeployedUrl.TrimEnd('/')
  if ($u -notmatch '^https://') { Note 'the address is not https://' }

  Info 'Waking the service (a sleeping free instance takes about a minute)...'
  $h = $null
  $deadline = (Get-Date).AddSeconds(150)
  do {
    $h = Invoke-Http "$u/api/health"
    if ($h.Status -eq 200 -and $h.Body -match '"database":"up"') { break }
    Start-Sleep -Seconds 5
  } while ((Get-Date) -lt $deadline)
  Check ($h.Status -eq 200 -and $h.Body -match '"database":"up"') "GET /api/health: $($h.Status) $($h.Body)$($h.Error)"

  $page = Invoke-Http "$u/"
  Check ($page.Status -eq 200 -and (Get-Header $page 'content-type') -match 'text/html') "GET /: $($page.Status)"
  Check ((Get-Header $page 'content-security-policy') -match [regex]::Escape("script-src 'self' https://*.razorpay.com")) 'Content-Security-Policy enforced'
  Check ((Get-Header $page 'strict-transport-security') -ne '') 'HSTS header present'

  $shop = Invoke-Http "$u/shop"
  Check ($shop.Status -eq 200 -and $shop.Body -match 'id="root"') "GET /shop: $($shop.Status)"

  $search = Invoke-Http "$u/api/products?q=oud&limit=1"
  Check ($search.Status -eq 200) "search works (indexes built): $($search.Status)"

  $robots = Invoke-Http "$u/robots.txt"
  if ($robots.Body -match [regex]::Escape("Sitemap: $u/sitemap.xml")) {
    Ok 'robots.txt points to this address (SITE_URL is right)'
  } elseif ($robots.Body -match 'Sitemap: (\S+)') {
    Note "robots.txt points to $($Matches[1]) - fine if that is the shop's main address"
  } else {
    Bad "robots.txt has no Sitemap line (status $($robots.Status))"
  }

  $bad = '{"email":"nobody@example.invalid","password":"wrong-password-1"}'
  $login = Invoke-Http "$u/api/auth/login" 'POST' @{ Origin = $u } $bad
  if ($login.Status -eq 401) {
    Ok 'sign-in requests from this address are accepted (CLIENT_URL is right)'
  } elseif ($login.Status -eq 403) {
    Bad "sign-in from $u is refused: add it to CLIENT_URL in Render (docs/DEPLOYMENT.md step 8)"
  } else {
    Bad "unexpected sign-in answer: $($login.Status)"
  }

  # Same visitor twice; the second request forges the IP headers. If the
  # forged value were used, the second request would get a fresh bucket.
  $a = Invoke-Http "$u/api/products?limit=1"
  $b = Invoke-Http "$u/api/products?limit=1" 'GET' @{ 'X-Forwarded-For' = '203.0.113.77'; 'True-Client-IP' = '203.0.113.77' }
  $ra = Get-Header $a 'ratelimit-remaining'
  $rb = Get-Header $b 'ratelimit-remaining'
  if ($b.Status -eq 403 -and $rb -eq '') {
    Ok 'the edge rejected the forged IP headers'
  } elseif ($ra -match '^\d+$' -and $rb -match '^\d+$') {
    Check ([int]$rb -lt [int]$ra) "forged IP headers are ignored by rate limiting (remaining $ra then $rb)"
  } else {
    Note 'no RateLimit-Remaining header to compare'
  }

  $img = Invoke-Http "$u/uploads/00000000-0000-0000-0000-000000000000.png"
  Check ($img.Status -eq 404) "photo storage answers (unknown image is a 404, not an error): $($img.Status)"
}

if ($SkipLocal -and -not $DeployedUrl) {
  Note 'nothing to do: -SkipLocal without -DeployedUrl'
}

# ================================================================ summary
Write-Host ''
$color = if ($script:Fail -gt 0) { 'Red' } elseif ($script:Warn -gt 0) { 'Yellow' } else { 'Green' }
Write-Host "Result: $($script:Pass) passed, $($script:Fail) failed, $($script:Warn) warnings" -ForegroundColor $color
if ($script:Fail -eq 0 -and -not $SkipLocal) {
  Write-Host 'Next: docs/DEPLOYMENT.md, step 1.' -ForegroundColor White
}
$Http.Dispose()
exit ([int]($script:Fail -gt 0))
