# Builds the distributable plugin zip.
#
# Zips wordpress-plugin/platzeo-reservations/ (with the folder as the single
# top-level entry, as WordPress expects) to BOTH
#   wordpress-plugin/platzeo-reservations.zip
#   web/public/platzeo-reservations.zip
# so the two copies can never drift.
#
# Usage:  powershell -ExecutionPolicy Bypass -File build-zip.ps1
# Compatible with Windows PowerShell 5.1 (no &&, no ternary).

$ErrorActionPreference = 'Stop'

$root      = Split-Path -Parent $MyInvocation.MyCommand.Path
$pluginDir = Join-Path $root 'platzeo-reservations'
$targets   = @(
    (Join-Path $root 'platzeo-reservations.zip'),
    (Join-Path (Join-Path (Split-Path -Parent $root) 'web') (Join-Path 'public' 'platzeo-reservations.zip'))
)

if (-not (Test-Path $pluginDir)) {
    throw "Plugin directory not found: $pluginDir"
}

# Sanity check: the version in the plugin header must match the constant and readme.
$mainFile = Get-Content (Join-Path $pluginDir 'platzeo-reservations.php') -Raw
$readme   = Get-Content (Join-Path $pluginDir 'readme.txt') -Raw
$headerVersion   = [regex]::Match($mainFile, '(?m)^\s*\*\s*Version:\s*([0-9.]+)').Groups[1].Value
$constantVersion = [regex]::Match($mainFile, "define\(\s*'PLATZEO_VERSION',\s*'([0-9.]+)'").Groups[1].Value
$stableTag       = [regex]::Match($readme, '(?m)^Stable tag:\s*([0-9.]+)').Groups[1].Value

if ($headerVersion -ne $constantVersion) {
    throw "Version mismatch: header $headerVersion vs PLATZEO_VERSION $constantVersion"
}
if ($headerVersion -ne $stableTag) {
    throw "Version mismatch: header $headerVersion vs readme Stable tag $stableTag"
}
if ($readme -notmatch ('(?m)^= ' + [regex]::Escape($headerVersion) + ' =\s*$')) {
    throw "readme.txt has no changelog entry for $headerVersion"
}

# The four blocks carry the version twice (block.json, index.asset.php).
foreach ($blockDir in Get-ChildItem -Path (Join-Path $pluginDir 'blocks') -Directory) {
    $blockJson    = Get-Content (Join-Path $blockDir.FullName 'block.json') -Raw
    $blockVersion = [regex]::Match($blockJson, '"version":\s*"([0-9.]+)"').Groups[1].Value
    if ($blockVersion -ne $headerVersion) {
        throw "Version mismatch: block $($blockDir.Name) block.json $blockVersion vs $headerVersion"
    }
    $assetFile = Join-Path $blockDir.FullName 'index.asset.php'
    if (-not (Test-Path $assetFile)) {
        throw "Missing $assetFile (script dependencies of the block)"
    }
    $assetVersion = [regex]::Match((Get-Content $assetFile -Raw), "'version'\s*=>\s*'([0-9.]+)'").Groups[1].Value
    if ($assetVersion -ne $headerVersion) {
        throw "Version mismatch: block $($blockDir.Name) index.asset.php $assetVersion vs $headerVersion"
    }
}

# The English translation must exist (German is the source language).
# Regenerate with tools/build-i18n.sh after changing a string.
foreach ($name in @('platzeo-reservations.pot', 'platzeo-reservations-en_US.po', 'platzeo-reservations-en_US.mo')) {
    if (-not (Test-Path (Join-Path (Join-Path $pluginDir 'languages') $name))) {
        throw "Missing languages/$name"
    }
}

Write-Host "Building platzeo-reservations $headerVersion"

# Files that must never ship.
$excludeNames = @('.DS_Store', 'Thumbs.db')
$excludeExt   = @('.log', '.tmp', '.bak', '.orig')

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$tmpZip = Join-Path ([System.IO.Path]::GetTempPath()) ('platzeo-reservations-' + [guid]::NewGuid().ToString('N') + '.zip')

$zip = [System.IO.Compression.ZipFile]::Open($tmpZip, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    $files = Get-ChildItem -Path $pluginDir -Recurse -File | Sort-Object FullName
    $count = 0
    foreach ($file in $files) {
        if ($excludeNames -contains $file.Name) { continue }
        if ($excludeExt -contains $file.Extension.ToLower()) { continue }

        $relative = $file.FullName.Substring($pluginDir.Length).TrimStart('\', '/')
        # Forward slashes inside the archive so it unpacks cleanly on Linux hosts.
        $entryName = 'platzeo-reservations/' + ($relative -replace '\\', '/')

        [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip,
            $file.FullName,
            $entryName,
            [System.IO.Compression.CompressionLevel]::Optimal
        )
        $count++
    }
    Write-Host "Packed $count files"
}
finally {
    $zip.Dispose()
}

foreach ($target in $targets) {
    $dir = Split-Path -Parent $target
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    Copy-Item -Path $tmpZip -Destination $target -Force
    $size = (Get-Item $target).Length
    Write-Host ("Wrote {0} ({1:N0} bytes)" -f $target, $size)
}

Remove-Item $tmpZip -Force

# Verify both copies are byte-identical.
$hashes = $targets | ForEach-Object { (Get-FileHash -Algorithm SHA256 $_).Hash }
if ($hashes[0] -ne $hashes[1]) {
    throw 'The two zip copies differ.'
}
Write-Host "SHA256 $($hashes[0])"
