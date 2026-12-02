# Wire protocol (version 2)

Between this module and the companion firmware. Mirrors [src/protocol.ts](../src/protocol.ts); change both together.

Version 2 (firmware 1.0, module 1.0.0) added SetOledLine's double-size flag. Version 1 was firmware 0.1.

## Transport

- QMK raw HID, 32-byte reports in each direction. The firmware drops any other length.
- hidapi needs a leading report-id byte `0` on every write, on every OS, so the module writes 33 bytes.
- **USB:** `D010:1601` (DOIO's ids, as QMK's `doio/kb16`).
- **Usage page `0xFF4B`, usage `0x61`** (decided 30 November 2026). A page other than VIA's `0xFF60` means the module only claims pads on this firmware, never a stock VIA pad. The cost is that VIA can't configure a pad while it runs this firmware.
- Byte 0 is the message id. Unused bytes are zero.

## Controls

- Keys: index 0–15, row by row from the top left (4×4).
- Knob presses: index 16–18 (top left, top right, large).
- Knob turns: knob 0–2 (same order), signed steps.

## Device to host

| Id     | Name   | Bytes                                                                                                                                                                 |
| ------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0x01` | Hello  | protocol version, firmware major, firmware minor. Sent on entering surface mode (after host Hello, or a KeepAlive while standalone); the host then redraws everything |
| `0x02` | Key    | control index 0–18, pressed (1) or released (0)                                                                                                                       |
| `0x03` | Rotate | knob 0–2, signed int8 steps (negative = left)                                                                                                                         |

If the Hello's protocol version isn't the module's, the module logs a warning and shows `Update firmware` on OLED line 0 at normal size, which every version can draw. Keys and knobs keep working.

## Host to device

| Id     | Name          | Bytes                                                                                                                                                                                                          |
| ------ | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0x81` | Hello         | protocol version. The device answers Hello and switches to surface mode                                                                                                                                        |
| `0x82` | SetKeyColour  | key 0–15, r, g, b                                                                                                                                                                                              |
| `0x83` | SetBrightness | 0–100. The firmware scales colours by this and by the board's LED cap (200/255), so full white never draws more than the stock firmware                                                                        |
| `0x84` | SetOledLine   | line 0–3, then up to 21 ASCII characters. Line OR `0x80`: double size, up to 10 characters, covering that row and the one below. Line 3 is always normal size. Characters outside `0x20`–`0x7E` show as spaces |
| `0x85` | Blank         | all LEDs off, OLED cleared, every line back to normal size                                                                                                                                                     |
| `0x86` | Goodbye       | host closing; device returns to its standalone keymap                                                                                                                                                          |
| `0x87` | KeepAlive     | sent every 1 s. In surface mode it resets the timeout; in standalone it acts as Hello                                                                                                                          |

## Modes

- **Standalone** (power-on, and after Goodbye or the timeout): the pad is a normal QMK keyboard with its own keymap, so it's still useful without Companion.
- **Surface** (after host Hello, or a KeepAlive while standalone): no keystrokes; every press, release and turn is sent as an event, and LEDs and OLED follow the host. The device sends Hello each time it enters surface mode.
- **Timeout:** the host sends KeepAlive every 1 s. With no host message for **3 s**, the device returns to standalone: its LEDs go back to the standalone RGB effect and the OLED to the layer display. When KeepAlives resume, it re-enters surface mode and answers Hello, and the host redraws.

## OLED (surface mode)

- Rows 0–1 (line 0, double size): `Page N`. A Companion status message, or `Update firmware`, uses line 0 at normal size instead.
- Row 2 (line 2): the text of the last button pressed, cleared on page change.
- Rows 1 and 3: unused while line 0 is double size.
- For 5 s after power-up the board shows the DOIO logo; the host's text appears once it ends.
