# Companion firmware for the DOIO KB16 (rev2). See docs/protocol.md.
# SPDX-License-Identifier: GPL-2.0-or-later

# VIA (usevia.app) configures the standalone keymap, knobs and lighting. It brings raw HID with it, on VIA's
# usage page 0xFF60, and the Companion module's messages share that interface (via_command_kb in keymap.c).
VIA_ENABLE = yes

# Knob turns go through the encoder map (editable in VIA); in surface mode process_record_user sends them to Companion.
ENCODER_MAP_ENABLE = yes
