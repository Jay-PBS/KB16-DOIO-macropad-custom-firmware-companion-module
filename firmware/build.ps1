# Build the companion firmware locally with QMK MSYS. Output: firmware/build/doio_kb16_rev2_companion.bin
#
#   .\firmware\build.ps1                       # QMK checkout next to this repo (..\qmk_firmware)
#   .\firmware\build.ps1 -QmkHome D:\qmk       # or somewhere else
#
# Needs QMK MSYS (https://msys.qmk.fm) in C:\QMK_MSYS, or pass -MsysRoot.
# SPDX-License-Identifier: GPL-2.0-or-later
param(
	[string]$QmkHome = '',
	[string]$MsysRoot = 'C:\QMK_MSYS'
)
# Not 'Stop': QMK prints progress on stderr, which Windows PowerShell would treat as an error.

$bash = Join-Path $MsysRoot 'usr\bin\bash.exe'
if (-not (Test-Path $bash)) { throw "QMK MSYS not found at $MsysRoot" }

$env:MSYSTEM = 'MINGW64'
$env:CHERE_INVOKING = '1'
if ($QmkHome) { $env:QMK_HOME = (& "$MsysRoot\usr\bin\cygpath.exe" -u $QmkHome) }

$script = (& "$MsysRoot\usr\bin\cygpath.exe" -u (Join-Path $PSScriptRoot 'build.sh'))
& $bash --noprofile --norc $script
if ($LASTEXITCODE -ne 0) { throw "Firmware build failed ($LASTEXITCODE)" }
