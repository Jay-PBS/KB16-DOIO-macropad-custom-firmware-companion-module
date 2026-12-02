#!/usr/bin/env bash
# Build the companion firmware locally with QMK MSYS (run through firmware/build.ps1 on Windows).
# Copies keymaps/companion into a QMK checkout, compiles doio/kb16/rev2, and copies the .bin
# to firmware/build/.
#
#   QMK_HOME   QMK checkout at the release in .github/workflows/firmware.yaml
#              (default: a qmk_firmware folder next to this repo)
#
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
export PATH="/mingw64/bin:/usr/bin:$PATH"

FIRMWARE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(dirname "$FIRMWARE_DIR")"
export QMK_HOME="${QMK_HOME:-$(dirname "$REPO_DIR")/qmk_firmware}"
KEYBOARD=doio/kb16/rev2
KEYMAP=companion

export SHELL=/usr/bin/bash
# Python on Windows finds the home folder from USERPROFILE, which MSYS doesn't always pass on.
export USERPROFILE="${USERPROFILE:-$(cygpath -w "$HOME")}"

if [ ! -d "$QMK_HOME/keyboards/doio/kb16" ]; then
	echo "No QMK checkout at $QMK_HOME. Clone it at the release in .github/workflows/firmware.yaml:" >&2
	echo "  git clone --depth 1 --branch <QMK_REF> --recurse-submodules --shallow-submodules https://github.com/qmk/qmk_firmware.git" >&2
	exit 1
fi

TARGET="$QMK_HOME/keyboards/doio/kb16/keymaps/$KEYMAP"
rm -rf "$TARGET"
cp -r "$FIRMWARE_DIR/keymaps/$KEYMAP" "$TARGET"

cd "$QMK_HOME"
echo "QMK $(git describe --tags 2>/dev/null || echo '?') at $QMK_HOME"
qmk compile -kb "$KEYBOARD" -km "$KEYMAP"

mkdir -p "$FIRMWARE_DIR/build"
BIN="doio_kb16_rev2_${KEYMAP}.bin"
cp "$QMK_HOME/$BIN" "$FIRMWARE_DIR/build/$BIN"
echo "Firmware: firmware/build/$BIN ($(stat -c %s "$FIRMWARE_DIR/build/$BIN") bytes)"
