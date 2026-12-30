# Install-BoardLauncher.ps1 - one-time setup so the tutor portal's board buttons work.
#  1. Copies New-Session.ps1 (and the board template) to %LOCALAPPDATA%\Legg Tutoring\Board Launcher
#  2. Registers leggboard:// links for this Windows user only (no admin rights needed)
#  3. Adds desktop shortcuts: "New Session" (asks for a student) and "Legg Tutoring Hub" (the portal)
# Run it again any time to update. "Uninstall Board Launcher.bat" removes all of it.

$ErrorActionPreference = 'Stop'
$dest = Join-Path $env:LOCALAPPDATA 'Legg Tutoring\Board Launcher'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item (Join-Path $PSScriptRoot 'New-Session.ps1') $dest -Force
$template = Join-Path $PSScriptRoot 'blackboard-template.xopp'
if (Test-Path $template) { Copy-Item $template $dest -Force }

$script = Join-Path $dest 'New-Session.ps1'
$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'

# leggboard:// -> powershell New-Session.ps1 -Uri "<the link>"
$key = 'HKCU:\Software\Classes\leggboard'
New-Item -Path "$key\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path $key -Name '(default)' -Value 'URL:Legg Tutoring board'
Set-ItemProperty -Path $key -Name 'URL Protocol' -Value ''
$command = "`"$powershell`" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`" -Uri `"%1`""
Set-ItemProperty -Path "$key\shell\open\command" -Name '(default)' -Value $command

# Desktop shortcuts
$shell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')

$lnk = $shell.CreateShortcut((Join-Path $desktop 'New Session.lnk'))
$lnk.TargetPath = $powershell
$lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`""
$lnk.WorkingDirectory = $dest
$lnk.Description = "Start today's Xournal++ board for a student"
$xournal = @(
    "$env:ProgramFiles\Xournal++\bin\xournalpp.exe",
    "${env:ProgramFiles(x86)}\Xournal++\bin\xournalpp.exe",
    "$env:LOCALAPPDATA\Programs\Xournal++\bin\xournalpp.exe"
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if ($xournal) { $lnk.IconLocation = "$xournal,0" }
$lnk.Save()

$url = $shell.CreateShortcut((Join-Path $desktop 'Legg Tutoring Hub.url'))
$url.TargetPath = 'https://www.leggtutoring.com/portal/admin/hub'
$url.Save()

Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.MessageBox]::Show(
    "Board launcher installed.`n`nThe Open board buttons in your portal now start today's Xournal++ board. The first time, your browser asks whether to open the link: tick 'Always allow' and choose Open.`n`nTwo desktop shortcuts were added: New Session and Legg Tutoring Hub.",
    'Legg Tutoring') | Out-Null
