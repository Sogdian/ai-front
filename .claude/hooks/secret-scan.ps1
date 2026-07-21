# Secret Guard -- PostToolUse[Write|Edit] hook (Windows/PowerShell)
# Scans the file the agent just wrote/edited for key-like patterns.
# Non-blocking: warns only (exit 0). Skips config/.env (secrets belong there).
# ASCII-only output on purpose: WinPS 5.1 reads BOM-less .ps1 as cp1251 and mangles non-ASCII.
$ErrorActionPreference = 'SilentlyContinue'

$raw = [Console]::In.ReadToEnd()
try { $data = $raw | ConvertFrom-Json } catch { exit 0 }

$fp = $data.tool_input.file_path
if (-not $fp -or -not (Test-Path -LiteralPath $fp)) { exit 0 }

# Scan only code/docs
if ($fp -notmatch '\.(md|txt|js|ts|json|jsx|tsx|py|ps1)$') { exit 0 }

# Skip .env files -- secrets legitimately live there
$leaf = Split-Path $fp -Leaf
if ($leaf -match '(?i)\.env') { exit 0 }

$content = Get-Content -Raw -LiteralPath $fp
if (-not $content) { exit 0 }

$patterns = @(
  # keyword = <16+ chars of value>
  '(?im)(api[_-]?key|api[_-]?secret|apisecret|access[_-]?secret|secret[_-]?key|password|passwd|bearer)\s*[:=]\s*["'']?[A-Za-z0-9_\-/+=]{16,}',
  # 0x private key / address
  '(?im)0x[A-Fa-f0-9]{40,64}\b'
)

$hits = @()
foreach ($p in $patterns) {
  foreach ($m in [regex]::Matches($content, $p)) { $hits += $m.Value }
}

if ($hits.Count -gt 0) {
  Write-Output ""
  Write-Output "*** SECRET GUARD ***"
  Write-Output ("Possible secret in file: " + $leaf)
  $hits | Select-Object -First 3 | ForEach-Object {
    $s = $_; if ($s.Length -gt 40) { $s = $s.Substring(0,40) + "..." }
    Write-Output ("  [!] " + $s)
  }
  Write-Output "Confirm this is not a real key. Keep secrets in config/.env, not in code/.md/chat."
  Write-Output "********************"
}
exit 0
