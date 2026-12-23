# Code of Fury - builds the game folder (its own window, no browser) from this repository and checks every file.
# Usage: powershell -ExecutionPolicy Bypass -File install.ps1 -Source <unpacked repository> -Target <new game folder> [-Runtime <electron zip>]
# The window engine is Electron, taken from its official release and checked against its published SHA-256.
param([Parameter(Mandatory)][string]$Source, [Parameter(Mandatory)][string]$Target, [string]$Runtime)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$ver = '45.8.2'
$want = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
if (Test-Path -LiteralPath $Target) { throw "Already exists, nothing was changed: $Target" }
$new = "$Target.new"
if (Test-Path -LiteralPath $new) { throw "Left over from an earlier try, please check it: $new" }
$inst = Join-Path $Source 'install'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$list = [IO.File]::ReadAllText((Join-Path $Source 'latest.json'), $utf8) | ConvertFrom-Json
if (-not $Runtime) {
  $Runtime = Join-Path ([IO.Path]::GetTempPath()) "electron-v$ver-win32-x64.zip"
  if (-not (Test-Path -LiteralPath $Runtime)) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/electron/electron/releases/download/v$ver/electron-v$ver-win32-x64.zip" -OutFile $Runtime
  }
}
if ((Get-FileHash -LiteralPath $Runtime -Algorithm SHA256).Hash.ToLower() -ne $want) { throw "The window engine file is damaged: $Runtime" }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[void][IO.Directory]::CreateDirectory($new)
[IO.Compression.ZipFile]::ExtractToDirectory($Runtime, $new)
Get-ChildItem -LiteralPath (Join-Path $new 'locales') -File | Where-Object { $_.Name -notin 'he.pak', 'en-US.pak' } | Remove-Item
$res = Join-Path $new 'resources'
Remove-Item -LiteralPath (Join-Path $res 'default_app.asar') -ErrorAction SilentlyContinue
$app = Join-Path $res 'app'
$game = Join-Path $app 'game'
[void][IO.Directory]::CreateDirectory($game)
foreach ($f in 'main.js', 'preload.js', 'package.json') { Copy-Item -LiteralPath (Join-Path (Join-Path $inst 'app') $f) -Destination $app }
foreach ($f in 'index.html', 'boot.js', 'files.js', 'icon.png') { Copy-Item -LiteralPath (Join-Path $inst $f) -Destination $game }
$sha = [Security.Cryptography.SHA256]::Create()
$n = 0
foreach ($f in $list.files.PSObject.Properties) {
  $b = [IO.File]::ReadAllBytes((Join-Path $Source $f.Name))
  $h = [BitConverter]::ToString($sha.ComputeHash($b)).Replace('-', '').ToLower()
  if ($h -ne $f.Value.sha256) { throw "Damaged file: $($f.Name)" }
  $to = Join-Path $game $f.Name
  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($to))
  [IO.File]::WriteAllBytes($to, $b)
  $n++
}
Copy-Item -LiteralPath (Join-Path $inst 'icon.ico') -Destination $new
Copy-Item -LiteralPath (Join-Path $Source 'LICENSES.txt') -Destination $new
Copy-Item -LiteralPath (Join-Path $inst 'requirements.txt') -Destination (Join-Path $new 'דרישות מערכת.txt')
# name and icon of the program
$src = Join-Path $new 'electron.exe'
$exe = Join-Path $new 'Code of Fury.exe'
$node = if ($env:COF_NODE) { $env:COF_NODE } else { $src }
$p = New-Object Diagnostics.ProcessStartInfo
$p.FileName = $node
$p.Arguments = '"{0}" "{1}" "{2}" "{3}" {4}' -f (Join-Path $inst 'patch.cjs'), $src, (Join-Path $inst 'icon.ico'), $exe, $list.version
$p.UseShellExecute = $false
$p.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
$r = [Diagnostics.Process]::Start($p)
$r.WaitForExit()
if ($r.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $exe)) { throw 'Could not create Code of Fury.exe' }
Remove-Item -LiteralPath $src
Move-Item -LiteralPath $new -Destination $Target
Write-Output "OK: version $($list.version), $n files checked, $Target"
