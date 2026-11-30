export const WINDOWS_INSTALL_BAT_CONTENT = `@echo off
setlocal
title Smartboard Installer - Windows 11 (C:\\SmartboardApp)
set "SB_SRC=%~dp0"
set "SB_BAT=%~f0"

if not exist "%SB_SRC%dist\\index.html" (
  if not exist "%SB_SRC%SmartboardApp-Offline.html" (
    if exist "%SB_SRC%package.json" (
      if not exist "%SB_SRC%node_modules" (
        echo Installing dependencies...
        call npm --prefix "%SB_SRC%" install
        if errorlevel 1 (
          echo Failed to install dependencies. Please make sure Node.js is installed.
          pause
          exit /b 1
        )
      )
      echo Building offline single bundle...
      call npm --prefix "%SB_SRC%" run build
      if errorlevel 1 (
        echo Build failed.
        pause
        exit /b 1
      )
    )
  )
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-Expression (((Get-Content -LiteralPath $env:SB_BAT -Raw) -split ('###' + 'PS_START###'), 2)[1])"
if errorlevel 1 (
  echo.
  echo Installation encountered an error.
  pause
  exit /b 1
)
exit /b

###PS_START###
$ErrorActionPreference = 'Stop'
$srcDir = if ($env:SB_SRC) { $env:SB_SRC.TrimEnd('\\') } else { (Get-Location).Path }
$targetDir = 'C:\\SmartboardApp'
$profileDir = Join-Path $targetDir 'AppProfile'

New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
New-Item -ItemType Directory -Force -Path $profileDir | Out-Null

$distDir = Join-Path $srcDir 'dist'
$distHtml = Join-Path $distDir 'index.html'
$offlineHtml = Join-Path $srcDir 'SmartboardApp-Offline.html'

if (Test-Path $distHtml) {
  Copy-Item -Path (Join-Path $distDir '*') -Destination $targetDir -Recurse -Force
} elseif (Test-Path $offlineHtml) {
  Copy-Item -Path $offlineHtml -Destination (Join-Path $targetDir 'index.html') -Force
} else {
  Write-Host 'Offline app bundle (dist\\index.html or SmartboardApp-Offline.html) was not found.' -ForegroundColor Red
  exit 1
}

$publicPng = Join-Path $srcDir 'public\\pwa-192x192.png'
$targetPng = Join-Path $targetDir 'pwa-192x192.png'
if ((-not (Test-Path $targetPng)) -and (Test-Path $publicPng)) {
  Copy-Item -Path $publicPng -Destination $targetPng -Force
}

$iconPath = Join-Path $targetDir 'smartboard.ico'
$fallbackPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAYAAABS3GwHAAADD0lEQVR4nO3TsW0VQBBFUXfgkB6QaM0h7dGEKyAidGghJBCZRYBs/+8/u3tPcPOR5p27+68Pv6Vqd9MHSJMBoHQAKB0ASgeA0gGgdAAoHQBKB4DSAaB0ACgdAEoHgNIBoHQAKB0ASgeA0gGgdAAoHQBKB4DSAaB0ACgdAEoHgNIBoHQAKB0ASgeA0gGgdAAoHQBKB4DSAaB0ACgdAEoHgNIBoHQAKB0ASgeA0gGgdAAoHQBKB4DSAaB0SwB4/vlL0aa3B4AAmG76CQIAAAEAgAAAQAAAIACWAHD/6bM2DwAA0gEAQDoAAEgHAADpAAAgHQAApAMAgHQAAJAOAADSAQBAOgAASAcAAOkAACAdAACkAwCArfry+A0AAFr9Hf3LAADg+P4dPQAAJPrf8AEA4MheM3oAADiqt44eAAC275LRAwDAll1r9AAAsE0fMXoAAFi6jx49AAAs2S2Hf+3xAwBAcvQAAJAePQAApEcPAADp0QMAQHr0AACQHj0AYQCGD0AOgNEDkANg9ADkABg9ADkARg9ADoDRA5ADYPQA5ADcevSl4QOwMACjByAHwOgBAMDoAQDA6AEAwOgBAMDoARg/YnUA0wPaPQA2BDA9mpMCYBMA00M5NQAWBjA9jkIALAZgehC1AFgEgAAAQAAAIAAAEAAACIDxIwA4OwAASAcAAOkAACAdAACkAwCAdAAAkA4AANIBAEA6AABIBwAA6QAAIB0AAKQDAIB0AACQDgAA0gEAQDoAAEgHAADpAAAgHQAApAMAgHQAAJAOAADSAQBAOgAASAfABQB0dtPbA0AATDf9BAEAgAAAQAAAIAAAEADS8QGgdAAoHQBKdwyA7z+edOOmfw4AAAAAAAAAAIyPodj0zwEAAAAAAAAAgPExFJv+OQAAAACA9P4AUDoAlA4ApQNA6QBQOgCUDgClA0DpAFA6AJQOAKUDQOkAUDoAlA4ApQNA6QBQOgCUDgClA0DpAFA6AJQOAKUDQOkAUDoAlA4ApQNA6QBQOgCUDgClA0DpAFA6AJQOAKUDQOn+ANjiFbwpPk+SAAAAAElFTkSuQmCC'

if (Test-Path $targetPng) {
  $pngBytes = [System.IO.File]::ReadAllBytes($targetPng)
} else {
  $pngBytes = [System.Convert]::FromBase64String($fallbackPngB64)
}

if ($pngBytes -and $pngBytes.Length -gt 100) {
  $lenBytes = [System.BitConverter]::GetBytes([int]$pngBytes.Length)
  $header = [byte[]]@(0,0,1,0, 1,0, 192,192,0,0, 1,0, 32,0) + $lenBytes + [byte[]]@(22,0,0,0)
  $icoBytes = New-Object byte[] ($header.Length + $pngBytes.Length)
  [System.Buffer]::BlockCopy($header, 0, $icoBytes, 0, $header.Length)
  [System.Buffer]::BlockCopy($pngBytes, 0, $icoBytes, $header.Length, $pngBytes.Length)
  [System.IO.File]::WriteAllBytes($iconPath, $icoBytes)
}

$browserPath = $null
$candidates = @(
  "$env:ProgramFiles (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe",
  "$env:LocalAppData\\Microsoft\\Edge\\Application\\msedge.exe",
  "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",
  "$env:ProgramFiles (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "$env:LocalAppData\\Google\\Chrome\\Application\\chrome.exe"
)
foreach ($p in $candidates) {
  if ($p -and (Test-Path $p)) { $browserPath = $p; break }
}

$appFileUrl = 'file:///C:/SmartboardApp/index.html'
$appArgs = "--app=\`"$appFileUrl\`" --start-fullscreen --user-data-dir=\`"$profileDir\`" --disable-features=TranslateUI"

$shortcutTitle = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('2KfZhNiz2KjZiNix2Kkg2KfZhNiw2YPZitipIC0g2KfZhNi12YEg2KfZhNir2KfZhNirINij'))
$shortcutDesc = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('2KfZhNiz2KjZiNix2Kkg2KfZhNiw2YPZitipIC0g2KvYp9mG2YjZitipINin2YTYudix2KfZgiDZhNmE2YXYqtmF2YrYstmK2YYg2YPYsdmD2YjZgw=='))

$wsh = New-Object -ComObject WScript.Shell
$desktopLnk = Join-Path ([Environment]::GetFolderPath('Desktop')) "$shortcutTitle.lnk"
$startMenuLnk = Join-Path ([Environment]::GetFolderPath('Programs')) "$shortcutTitle.lnk"

foreach ($lnkPath in @($desktopLnk, $startMenuLnk)) {
  $s = $wsh.CreateShortcut($lnkPath)
  if ($browserPath) {
    $s.TargetPath = $browserPath
    $s.Arguments = $appArgs
  } else {
    $s.TargetPath = $appFileUrl
  }
  $s.WorkingDirectory = $targetDir
  if (Test-Path $iconPath) {
    $s.IconLocation = "$iconPath,0"
  }
  $s.Description = $shortcutDesc
  $s.Save()
}

Write-Host 'SmartboardApp installed successfully to C:\\SmartboardApp!' -ForegroundColor Green
if ($browserPath) {
  Start-Process -FilePath $browserPath -ArgumentList $appArgs
} else {
  Start-Process $appFileUrl
}
`;

export function downloadWindowsBatchInstaller(): void {
  const crlf = WINDOWS_INSTALL_BAT_CONTENT.replace(/\r?\n/g, '\r\n');
  const blob = new Blob([crlf], { type: 'application/x-msdownload' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'تثبيت_السبورة_الذكية.bat';
  link.click();
  URL.revokeObjectURL(url);
}

export async function downloadOfflineHtmlBundle(): Promise<'ok' | 'dev_mode' | 'error'> {
  try {
    const res = await fetch('./index.html', { cache: 'no-store' });
    if (!res.ok) return 'error';
    const html = await res.text();
    if (html.includes('/src/main.tsx')) {
      return 'dev_mode';
    }
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'SmartboardApp-Offline.html';
    link.click();
    URL.revokeObjectURL(url);
    return 'ok';
  } catch {
    return 'error';
  }
}
