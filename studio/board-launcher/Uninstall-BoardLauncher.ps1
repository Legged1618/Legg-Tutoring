# Removes what Install-BoardLauncher.ps1 added. Your session boards in Documents are not touched.
Remove-Item -Path 'HKCU:\Software\Classes\leggboard' -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -Path (Join-Path $env:LOCALAPPDATA 'Legg Tutoring\Board Launcher') -Recurse -Force -ErrorAction SilentlyContinue
$desktop = [Environment]::GetFolderPath('Desktop')
Remove-Item -Path (Join-Path $desktop 'New Session.lnk') -Force -ErrorAction SilentlyContinue
Remove-Item -Path (Join-Path $desktop 'Legg Tutoring Hub.url') -Force -ErrorAction SilentlyContinue
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.MessageBox]::Show('Board launcher removed. Your session boards are still in Documents\Legg Tutoring\Sessions.', 'Legg Tutoring') | Out-Null
