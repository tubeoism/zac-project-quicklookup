# Đóng gói thư mục extension thành ZIP để tải lên Chrome Web Store.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$source = Join-Path $root 'extension'
$manifest = Get-Content (Join-Path $source 'manifest.json') -Raw | ConvertFrom-Json

$files = @($manifest.background.service_worker) + $manifest.content_scripts.js +
    $manifest.icons.PSObject.Properties.Value + $manifest.action.default_icon.PSObject.Properties.Value
foreach ($file in $files) {
    if (-not (Test-Path (Join-Path $source $file))) { throw "Thiếu file khai báo trong manifest: $file" }
}
if ($manifest.description.Length -gt 132) { throw 'Mô tả trong manifest dài quá 132 ký tự.' }

$dist = New-Item -ItemType Directory -Force (Join-Path $root 'dist')
$zip = Join-Path $dist "quick-lookup-for-zac-$($manifest.version).zip"
Compress-Archive -Path (Join-Path $source '*') -DestinationPath $zip -Force
Write-Output "Đã tạo $zip"
