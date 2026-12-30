# New-Session.ps1 - makes "YYYY-MM-DD Student.xopp" for today's session and opens it in Xournal++.
# Files go in Documents\Legg Tutoring\Sessions\<Student>\
# If blackboard-template.xopp sits next to this script, each new file is a copy of it.
# Otherwise a plain dark graph-paper board is created.
#
# Ways to run it:
#   - Double-click "New Session.bat" (or the New Session desktop shortcut): asks for the student.
#   - From the tutor portal, after running "Install Board Launcher.bat" once. The portal's
#     board buttons open links like these, which Windows hands to this script:
#       leggboard://new?student=Jane%20Doe      today's board for Jane, no questions asked
#       leggboard://export?student=Jane%20Doe   save today's board as a PDF and show it in Explorer
param(
    [string]$Uri = '',
    [string]$Student = '',
    [Parameter(ValueFromRemainingArguments = $true)] [string[]]$Rest
)

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$root = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Legg Tutoring\Sessions'
New-Item -ItemType Directory -Force -Path $root | Out-Null
$template = Join-Path $PSScriptRoot 'blackboard-template.xopp'

# Keeps a student name safe as a folder name: letters, digits, spaces, ' and - only.
# (No dots or slashes, so a link can never point outside the Sessions folder.)
function Get-CleanName([string]$raw) {
    $clean = ($raw -replace "[^\p{L}\p{N} '\-]", '') -replace '\s+', ' '
    $clean = $clean.Trim()
    if ($clean.Length -gt 60) { $clean = $clean.Substring(0, 60).Trim() }
    return $clean
}

function Find-Xournal {
    @(
        "$env:ProgramFiles\Xournal++\bin\xournalpp.exe",
        "${env:ProgramFiles(x86)}\Xournal++\bin\xournalpp.exe",
        "$env:LOCALAPPDATA\Programs\Xournal++\bin\xournalpp.exe"
    ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}

# --- What were we asked to do? ---
$action = 'new'
if ($Uri -match '^leggboard:/*([a-z]+)') {
    $action = $Matches[1].ToLower()
    if ($Uri -match '[?&]student=([^&#]*)') {
        $Student = [Uri]::UnescapeDataString(($Matches[1] -replace '\+', ' '))
    }
}
$name = Get-CleanName $Student

if ($action -eq 'export') {
    if (-not $name) { exit }
    $date = Get-Date -Format 'yyyy-MM-dd'
    $folder = Join-Path $root $name
    $file = Join-Path $folder "$date $name.xopp"
    if (-not (Test-Path $file)) {
        # No board today: fall back to this student's most recent one.
        $latest = Get-ChildItem -Path $folder -Filter '*.xopp' -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if (-not $latest) {
            [System.Windows.Forms.MessageBox]::Show("No board found for $name yet.", 'Legg Tutoring') | Out-Null
            exit
        }
        $file = $latest.FullName
    }
    $pdf = [System.IO.Path]::ChangeExtension($file, '.pdf')
    $exe = Find-Xournal
    if (-not $exe) {
        [System.Windows.Forms.MessageBox]::Show("Xournal++ wasn't found. In Xournal++, use File > Export as PDF instead.", 'Legg Tutoring') | Out-Null
        exit
    }
    # Save your board in Xournal++ first (Ctrl+S): this exports the saved file.
    Start-Process -FilePath $exe -ArgumentList "--create-pdf=`"$pdf`"", "`"$file`"" -Wait -WindowStyle Hidden
    if (Test-Path $pdf) {
        Start-Process explorer.exe -ArgumentList "/select,`"$pdf`""
    } else {
        [System.Windows.Forms.MessageBox]::Show("The PDF export didn't work. In Xournal++, use File > Export as PDF instead.", 'Legg Tutoring') | Out-Null
    }
    exit
}

if (-not $name) {
    # --- Ask for the student (dropdown of past students, or type a new name) ---
    $form = New-Object System.Windows.Forms.Form
    $form.Text = 'New tutoring session'
    $form.Size = New-Object System.Drawing.Size(360, 170)
    $form.StartPosition = 'CenterScreen'
    $form.FormBorderStyle = 'FixedDialog'
    $form.MaximizeBox = $false
    $form.TopMost = $true

    $label = New-Object System.Windows.Forms.Label
    $label.Text = 'Student name:'
    $label.Location = New-Object System.Drawing.Point(12, 15)
    $label.AutoSize = $true
    $form.Controls.Add($label)

    $combo = New-Object System.Windows.Forms.ComboBox
    $combo.Location = New-Object System.Drawing.Point(12, 38)
    $combo.Width = 320
    $combo.AutoCompleteMode = 'SuggestAppend'
    $combo.AutoCompleteSource = 'ListItems'
    Get-ChildItem -Path $root -Directory | Sort-Object LastWriteTime -Descending |
        ForEach-Object { [void]$combo.Items.Add($_.Name) }
    $form.Controls.Add($combo)

    $ok = New-Object System.Windows.Forms.Button
    $ok.Text = 'Start'
    $ok.Location = New-Object System.Drawing.Point(176, 85)
    $ok.DialogResult = 'OK'
    $form.AcceptButton = $ok
    $form.Controls.Add($ok)

    $cancel = New-Object System.Windows.Forms.Button
    $cancel.Text = 'Cancel'
    $cancel.Location = New-Object System.Drawing.Point(257, 85)
    $cancel.DialogResult = 'Cancel'
    $form.CancelButton = $cancel
    $form.Controls.Add($cancel)

    $form.Add_Shown({ $combo.Focus() })
    if ($form.ShowDialog() -ne 'OK') { exit }

    $name = Get-CleanName $combo.Text
    if (-not $name) { exit }
}

$folder = Join-Path $root $name
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$date = Get-Date -Format 'yyyy-MM-dd'
$file = Join-Path $folder "$date $name.xopp"

# If today's file already exists (rejoined or second session), just reopen it
if (-not (Test-Path $file)) {
    if (Test-Path $template) {
        Copy-Item $template $file
    } else {
        # Built-in board: landscape page, near-black graph paper. A .xopp file is gzipped XML.
        $xml = @'
<?xml version="1.0" standalone="no"?>
<xournal creator="Xournal++ 1.2.0" fileversion="4">
<title>Xournal++ document - see https://xournalpp.github.io/</title>
<page width="1024.00" height="576.00">
<background type="solid" color="#1e1e1eff" style="graph"/>
<layer/>
</page>
</xournal>
'@
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($xml)
        $out = [System.IO.File]::Create($file)
        $gz = New-Object System.IO.Compression.GZipStream($out, [System.IO.Compression.CompressionMode]::Compress)
        $gz.Write($bytes, 0, $bytes.Length)
        $gz.Close(); $out.Close()
    }
}

# Open it in Xournal++
$exe = Find-Xournal
if ($exe) { Start-Process -FilePath $exe -ArgumentList "`"$file`"" }
else      { Start-Process -FilePath $file }   # falls back to the .xopp file association
