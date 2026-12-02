/* Companion firmware for the DOIO KB16 (rev2).
 *
 * Standalone: QMK's default KB16 keymap, a normal keyboard.
 * Surface:    after the Companion module says Hello (or sends KeepAlive), the pad stops typing
 *             and sends every key press, release and knob turn over raw HID; the key LEDs and
 *             OLED follow the host. Back to standalone on Goodbye or 3 s without a host message.
 *
 * Wire format: docs/protocol.md in this repository (mirrored by src/protocol.ts).
 *
 * Keymap layers from QMK's keyboards/doio/kb16/keymaps/default:
 * Copyright 2022 DOIO, Copyright 2022 HorrorTroll <https://github.com/HorrorTroll>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

#include QMK_KEYBOARD_H
#include <string.h>
#include "raw_hid.h"
#include "usb_descriptor.h"
#include "lib/layer_status/layer_status.h"

// ------------------------------------------------------------------ protocol (docs/protocol.md)

#define PROTOCOL_VERSION 2
#define FIRMWARE_MAJOR 1
#define FIRMWARE_MINOR 0

#define REPORT_LENGTH 32
#define HOST_TIMEOUT_MS 3000

// QMK silently drops raw-HID reports of any other length.
_Static_assert(REPORT_LENGTH == RAW_EPSIZE, "reports must match the raw-HID endpoint size");

#define KEY_COUNT 16
#define OLED_LINES 4
#define OLED_CHARS 21
#define OLED_LARGE_FLAG 0x80 // set on SetOledLine's line byte: draw the line at double size
#define OLED_LARGE_CHARS 10  // characters per double-size line (12 px each)

enum device_message {
    DEV_HELLO  = 0x01, // protocol version, firmware major, firmware minor
    DEV_KEY    = 0x02, // control index 0..18, pressed 0|1
    DEV_ROTATE = 0x03, // knob 0..2, signed int8 steps (negative = anticlockwise)
};

enum host_message {
    HOST_HELLO      = 0x81, // protocol version
    HOST_KEY_COLOUR = 0x82, // key 0..15, r, g, b
    HOST_BRIGHTNESS = 0x83, // 0..100
    HOST_OLED_LINE  = 0x84, // line 0..3 (| 0x80 for double size), up to 21 ASCII characters (10 at double size)
    HOST_BLANK      = 0x85,
    HOST_GOODBYE    = 0x86,
    HOST_KEEPALIVE  = 0x87,
};

// ------------------------------------------------------------------ standalone keymap (QMK default)

enum layer_names { _BASE, _FN, _FN1, _FN2 };

const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {
    /*
           ┌───┬───┬───┬───┐   ┌───┐ ┌───┐
           │ 1 │ 2 │ 3 │ 4 │   │Ply│ │TO1│
           ├───┼───┼───┼───┤   └───┘ └───┘
           │ 5 │ 6 │ 7 │ 8 │
           ├───┼───┼───┼───┤
           │ 9 │ 0 │ ↑ │Ent│      ┌───┐
           ├───┼───┼───┼───┤      │Mut│
           │Fn2│ ← │ ↓ │ → │      └───┘
           └───┴───┴───┴───┘
    */
    [_BASE] = LAYOUT(
                KC_1,     KC_2,    KC_3,    KC_4,     KC_MPLY,
                KC_5,     KC_6,    KC_7,    KC_8,     TO(_FN),
                KC_9,     KC_0,    KC_UP,   KC_ENT,   KC_MUTE,
                MO(_FN2), KC_LEFT, KC_DOWN, KC_RIGHT
            ),
    [_FN] = LAYOUT(
                _______, _______, _______, _______, _______,
                _______, _______, _______, _______, TO(_FN1),
                _______, _______, _______, _______, _______,
                _______, _______, _______, _______
            ),
    [_FN1] = LAYOUT(
                _______, _______, _______, _______, _______,
                _______, _______, _______, _______, TO(_FN2),
                _______, _______, _______, _______, _______,
                _______, _______, _______, _______
            ),
    /*
           ┌───┬───┬───┬───┐   ┌───┐ ┌───┐
           │Spi│Spd│   │Bt │   │   │ │TO0│
           ├───┼───┼───┼───┤   └───┘ └───┘
           │Sai│Sad│   │   │
           ├───┼───┼───┼───┤
           │Tog│Mod│Hui│   │      ┌───┐
           ├───┼───┼───┼───┤      │   │
           │   │Vai│Hud│Vad│      └───┘
           └───┴───┴───┴───┘     Bt = QK_BOOT (bootloader)
    */
    [_FN2] = LAYOUT(
                RM_SPDU, RM_SPDD, _______, QK_BOOT, _______,
                RM_SATU, RM_SATD, _______, _______, TO(_BASE),
                RM_TOGG, RM_NEXT, RM_HUEU, _______, _______,
                _______, RM_VALU, RM_HUED, RM_VALD
            ),
};

// Base-layer knob turns in standalone, as QMK's default encoder map:
// knob 0 previous/next track, knob 1 page down/up, knob 2 volume.
static const uint16_t standalone_turns[3][2] = {
    {KC_MPRV, KC_MNXT},
    {KC_PGDN, KC_PGUP},
    {KC_VOLD, KC_VOLU},
};

// ------------------------------------------------------------------ surface state

typedef struct {
    uint8_t r, g, b;
} colour_t;

static bool     surface_mode = false;
static uint32_t last_host_message;
static colour_t key_colours[KEY_COUNT];
static uint8_t  host_brightness = 100;
static char     oled_text[OLED_LINES][OLED_CHARS + 1];
static bool     oled_large[OLED_LINES]; // double size: the line also covers the row below
static bool     oled_dirty = false;
static bool     rgb_was_enabled;

static void send_message(uint8_t id, uint8_t a, uint8_t b, uint8_t c) {
    uint8_t report[REPORT_LENGTH] = {0};
    report[0]                     = id;
    report[1]                     = a;
    report[2]                     = b;
    report[3]                     = c;
    raw_hid_send(report, REPORT_LENGTH);
}

static void send_hello(void) {
    send_message(DEV_HELLO, PROTOCOL_VERSION, FIRMWARE_MAJOR, FIRMWARE_MINOR);
}

static void blank_surface(void) {
    memset(key_colours, 0, sizeof(key_colours));
    for (uint8_t line = 0; line < OLED_LINES; line++) {
        memset(oled_text[line], ' ', OLED_CHARS);
        oled_text[line][OLED_CHARS] = '\0';
        oled_large[line]            = false;
    }
    oled_dirty = true;
}

static void enter_surface_mode(void) {
    surface_mode = true;
    // Drop anything held or latched from standalone use, so nothing stays pressed on the host.
    clear_keyboard();
    layer_clear();
    blank_surface();
    host_brightness = 100;
    rgb_was_enabled = rgb_matrix_is_enabled();
    if (!rgb_was_enabled) rgb_matrix_enable_noeeprom();
    oled_clear();
    send_hello();
}

static void leave_surface_mode(void) {
    surface_mode = false;
    if (!rgb_was_enabled) rgb_matrix_disable_noeeprom();
    oled_clear();
}

// ------------------------------------------------------------------ host to device

void raw_hid_receive(uint8_t *data, uint8_t length) {
    last_host_message = timer_read32();

    switch (data[0]) {
        case HOST_HELLO:
            // A Hello while already in surface mode means the module restarted: answer so it redraws.
            if (surface_mode) {
                send_hello();
            } else {
                enter_surface_mode();
            }
            return;

        case HOST_KEEPALIVE:
            // KeepAlive while standalone (we had timed out): re-enter surface mode; the Hello makes the host redraw.
            if (!surface_mode) enter_surface_mode();
            return;

        case HOST_GOODBYE:
            if (surface_mode) leave_surface_mode();
            return;
    }

    if (!surface_mode) return;

    switch (data[0]) {
        case HOST_KEY_COLOUR:
            if (data[1] < KEY_COUNT) {
                key_colours[data[1]] = (colour_t){data[2], data[3], data[4]};
            }
            break;

        case HOST_BRIGHTNESS:
            host_brightness = data[1] > 100 ? 100 : data[1];
            break;

        case HOST_OLED_LINE: {
            uint8_t row = data[1] & ~OLED_LARGE_FLAG;
            if (row < OLED_LINES) {
                // Double size needs the row below, so the last row is always normal size.
                oled_large[row] = (data[1] & OLED_LARGE_FLAG) && row + 1 < OLED_LINES;
                char *line      = oled_text[row];
                bool  ended = false;
                for (uint8_t i = 0; i < OLED_CHARS; i++) {
                    uint8_t c = (2 + i < length) ? data[2 + i] : 0;
                    if (c == 0) ended = true;
                    line[i] = (ended || c < 0x20 || c > 0x7e) ? ' ' : (char)c;
                }
                line[OLED_CHARS] = '\0';
                oled_dirty       = true;
            }
            break;
        }

        case HOST_BLANK:
            blank_surface();
            break;
    }
}

void housekeeping_task_user(void) {
    if (surface_mode && timer_elapsed32(last_host_message) > HOST_TIMEOUT_MS) {
        leave_surface_mode();
    }
}

// ------------------------------------------------------------------ device to host

/** Matrix position to control index: keys 0..15 row by row, knob presses 16..18. */
static int8_t control_index(uint8_t row, uint8_t col) {
    if (row < 4 && col < 4) return row * 4 + col;
    if (col == 4 && row < 3) return 16 + row;
    return -1;
}

bool process_record_user(uint16_t keycode, keyrecord_t *record) {
    if (!surface_mode) return true;

    int8_t index = control_index(record->event.key.row, record->event.key.col);
    if (index >= 0) {
        send_message(DEV_KEY, (uint8_t)index, record->event.pressed ? 1 : 0, 0);
    }
    return false; // never type anything in surface mode
}

bool encoder_update_user(uint8_t index, bool clockwise) {
    if (index >= 3) return false;

    if (surface_mode) {
        send_message(DEV_ROTATE, index, (uint8_t)(clockwise ? 1 : -1), 0);
    } else {
        // Held 10 ms, as QMK's own encoder fallback does: some hosts miss instant media-key taps.
        tap_code_delay(standalone_turns[index][clockwise ? 1 : 0], 10);
    }
    return false;
}

// ------------------------------------------------------------------ LEDs and OLED

bool rgb_matrix_indicators_advanced_user(uint8_t led_min, uint8_t led_max) {
    if (!surface_mode) return true;

    // Host brightness within the board's own LED cap (max_brightness 200/255): rgb_matrix_set_color
    // bypasses that cap, so full white would otherwise draw more current than stock firmware ever does.
    uint16_t scale = (uint16_t)host_brightness * RGB_MATRIX_MAXIMUM_BRIGHTNESS / 100;

    // LED n is key n (row by row), per QMK's doio/kb16 rgb_matrix layout.
    for (uint8_t i = led_min; i < led_max && i < KEY_COUNT; i++) {
        colour_t c = key_colours[i];
        rgb_matrix_set_color(i, c.r * scale / 255, c.g * scale / 255, c.b * scale / 255);
    }
    return false;
}

// QMK's OLED font (lib/glcdfont.c via OLED_FONT_H), compiled into the OLED driver.
extern const unsigned char font[];

// Spreads 4 bits over 8: bit i becomes bits 2i and 2i+1 (doubles a glyph's height).
static uint8_t double_bits(uint8_t nibble) {
    uint8_t out = 0;
    for (uint8_t i = 0; i < 4; i++) {
        if (nibble & (1 << i)) out |= 3 << (i * 2);
    }
    return out;
}

// Draws OLED_LARGE_CHARS characters at twice the font size across text rows row and row + 1.
static void write_large_line(uint8_t row, const char *text) {
    uint16_t top    = (uint16_t)row * OLED_DISPLAY_WIDTH;
    uint16_t bottom = top + OLED_DISPLAY_WIDTH;
    uint8_t  x      = 0;

    for (uint8_t i = 0; i < OLED_LARGE_CHARS; i++) {
        const unsigned char *glyph = &font[((uint8_t)text[i] - OLED_FONT_START) * OLED_FONT_WIDTH];
        for (uint8_t col = 0; col < OLED_FONT_WIDTH; col++) {
            uint8_t bits  = pgm_read_byte(&glyph[col]);
            uint8_t upper = double_bits(bits & 0x0F);
            uint8_t lower = double_bits(bits >> 4);
            for (uint8_t rep = 0; rep < 2; rep++, x++) {
                oled_write_raw_byte((char)upper, top + x);
                oled_write_raw_byte((char)lower, bottom + x);
            }
        }
    }
    // Clear the rest of both rows, in case they held normal-size text.
    for (; x < OLED_DISPLAY_WIDTH; x++) {
        oled_write_raw_byte(0, top + x);
        oled_write_raw_byte(0, bottom + x);
    }
}

bool oled_task_user(void) {
    if (!surface_mode) {
        render_layer_status();
        return true;
    }

    if (oled_dirty) {
        for (uint8_t line = 0; line < OLED_LINES; line++) {
            if (oled_large[line]) {
                write_large_line(line, oled_text[line]);
                line++; // the row below is part of this line
            } else {
                oled_set_cursor(0, line);
                oled_write(oled_text[line], false);
            }
        }
        oled_dirty = false;
    }
    return false;
}
