# Code of Fury - builds the game folder from this repository and checks every file.
# Usage: powershell -ExecutionPolicy Bypass -File install.ps1 -Source <unpacked repository> -Target <new game folder>
param([Parameter(Mandatory)][string]$Source, [Parameter(Mandatory)][string]$Target)
$ErrorActionPreference = 'Stop'
if (Test-Path -LiteralPath $Target) { throw "Already exists, nothing was changed: $Target" }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$list = [IO.File]::ReadAllText((Join-Path $Source 'latest.json'), $utf8) | ConvertFrom-Json
$sha = [Security.Cryptography.SHA256]::Create()
$new = "$Target.new"
if (Test-Path -LiteralPath $new) { throw "Left over from an earlier try, please check it: $new" }
[void][IO.Directory]::CreateDirectory("$new\data".Replace('\', [string][IO.Path]::DirectorySeparatorChar))
$n = 0
foreach ($f in $list.files.PSObject.Properties) {
  $b = [IO.File]::ReadAllBytes((Join-Path $Source $f.Name))
  $h = [BitConverter]::ToString($sha.ComputeHash($b)).Replace('-', '').ToLower()
  if ($h -ne $f.Value.sha256) { throw "Damaged file: $($f.Name)" }
  if ($f.Name -eq 'app.js') { [IO.File]::WriteAllBytes((Join-Path $new 'app.js'), $b) }
  else {
    $name = $f.Name.Substring(7)
    $js = '__COF_PUT("' + $name + '","' + [Convert]::ToBase64String($b) + '")'
    [IO.File]::WriteAllText((Join-Path (Join-Path $new 'data') ($name.Replace('/', '__') + '.js')), $js, $utf8)
  }
  $n++
}
foreach ($f in 'index.html', 'boot.js', 'files.js', 'icon.png', 'icon.ico') { Copy-Item -LiteralPath (Join-Path (Join-Path $Source 'install') $f) -Destination $new }
Copy-Item -LiteralPath (Join-Path $Source 'LICENSES.txt') -Destination $new
Copy-Item -LiteralPath (Join-Path (Join-Path $Source 'install') 'requirements.txt') -Destination (Join-Path $new 'דרישות מערכת.txt')
Move-Item -LiteralPath $new -Destination $Target
Write-Output "OK: version $($list.version), $n files checked, $Target"
