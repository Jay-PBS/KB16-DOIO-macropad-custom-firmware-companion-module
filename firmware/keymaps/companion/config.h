// Companion firmware for the DOIO KB16 (rev2). See docs/protocol.md.
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

// The USB product name the Companion module looks for. With VIA on, the raw-HID interface is VIA's (usage page
// 0xFF60), the same as KeebMonkey's stock firmware, so the name is how the module tells this firmware from stock.
#undef PRODUCT
#define PRODUCT "KB16 Companion"

// Standalone knob turns are held 10 ms: some hosts miss instant media-key taps.
#define ENCODER_MAP_KEY_DELAY 10

// Stock firmware reports no USB serial; use the STM32's unique ID so several pads can be told apart.
#define SERIAL_NUMBER_USE_HARDWARE_ID TRUE

// Keep the OLED on: a surface can sit idle for a long time and still needs its page shown.
#define OLED_TIMEOUT 0

// WS2812 pulse timing for this board (measured on the pad with the cycle counter, 3 December 2026).
// QMK's bit-bang delay loop runs at 183 ns a pass here, not the 208 ns it assumes, and its defaults
// (T0H 350, T1H 900) gave a "0" pulse of about 0.5-0.6 us: on the LEDs' 0/1 threshold, so with the
// LEDs dark some 0 bits were read as 1 and random keys flashed. These give one pass for a 0
// (about 0.25-0.35 us) and four for a 1 (about 0.85 us), well inside the WS2812 specification.
#define WS2812_T0H 200
#define WS2812_T1H 800
