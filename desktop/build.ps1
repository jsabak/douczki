$ErrorActionPreference = 'Stop'
$env:PSModulePath = Join-Path $PSHOME 'Modules'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '..')
$version = '1.0.4402.50'
$sha256 = 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
$work = '.local/native'
New-Item -ItemType Directory -Force $work, 'release' | Out-Null
$archive = "$work/webview2.zip"
if (!(Test-Path -LiteralPath $archive) -or (Get-FileHash -LiteralPath $archive).Hash -ne $sha256) {
    Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $archive
}
if ((Get-FileHash -LiteralPath $archive).Hash -ne $sha256) {
    throw 'The downloaded WebView2 SDK does not match the pinned SHA-256.'
}
Expand-Archive -LiteralPath $archive -DestinationPath "$work/sdk" -Force
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$vs = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (!$vs) { throw 'Install Visual Studio Build Tools with Desktop development with C++.' }
& node desktop/assets.mjs
if ($LASTEXITCODE -ne 0) { throw 'Cannot prepare desktop assets.' }
& "$PSScriptRoot\build.cmd" "$vs\VC\Auxiliary\Build\vcvars64.bat"
if ($LASTEXITCODE -ne 0) { throw 'Desktop compilation failed.' }
Compress-Archive -LiteralPath 'release/Douczki.exe', 'INSTRUKCJA.md', 'dist/LICENSE.txt', "$work/THIRD-PARTY-NOTICES.txt" -DestinationPath 'release/Douczki-Windows-x64.zip' -Force
Get-Item -LiteralPath 'release/Douczki.exe','release/Douczki-Windows-x64.zip' | Select-Object Name, Length
