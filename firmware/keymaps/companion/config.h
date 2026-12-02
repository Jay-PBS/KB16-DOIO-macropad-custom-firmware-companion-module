// Companion firmware for the DOIO KB16 (rev2). See docs/protocol.md.
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

// Our own raw-HID interface, so the Companion module never claims a pad on stock VIA firmware.
#define RAW_USAGE_PAGE 0xFF4B
#define RAW_USAGE_ID 0x61

// Stock firmware reports no USB serial; use the STM32's unique ID so several pads can be told apart.
#define SERIAL_NUMBER_USE_HARDWARE_ID TRUE

// Keep the OLED on: a surface can sit idle for a long time and still needs its page shown.
#define OLED_TIMEOUT 0
