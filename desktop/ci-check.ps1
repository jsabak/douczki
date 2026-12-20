# Run only on a fresh GitHub-hosted VM. Elevated WebView2 ignores user environment overrides.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:DOUCZKI_RUNNER -ne 'github-hosted') {
    throw 'Use npm run test:desktop on a local desktop.'
}
$env:DOUCZKI_CI_PROFILE = Join-Path $env:RUNNER_TEMP ('douczki-' + [guid]::NewGuid())
$settings = @{
    UserDataFolder = $env:DOUCZKI_CI_PROFILE
    AdditionalBrowserArguments = '--remote-debugging-port=0 --use-fake-device-for-media-stream --use-fake-ui-for-media-stream'
}
$base = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2'
$created = @()
try {
    foreach ($name in $settings.Keys) {
        $path = Join-Path $base $name
        if (!(Test-Path -LiteralPath $path)) { New-Item -Path $path -Force | Out-Null }
        if ((Get-Item -LiteralPath $path).GetValue('Douczki.exe') -ne $null) {
            throw "Unexpected existing WebView2 policy for Douczki.exe ($name)."
        }
        New-ItemProperty -LiteralPath $path -Name 'Douczki.exe' -PropertyType String -Value $settings[$name] | Out-Null
        $created += $path
    }
    npm run test:desktop
    if ($LASTEXITCODE) { throw 'Windows application smoke test failed.' }
} finally {
    foreach ($path in $created) {
        Remove-ItemProperty -LiteralPath $path -Name 'Douczki.exe'
    }
}
