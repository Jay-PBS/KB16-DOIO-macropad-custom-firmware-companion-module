# Wire protocol (version 3)

Between this module and the companion firmware. Mirrors [src/protocol.ts](../src/protocol.ts); change both together.

Version 3 (firmware 2.0, module 1.3.0) keeps VIA on, so it moved to VIA's raw-HID interface and gave the device's messages new ids, clear of VIA's. The messages themselves are unchanged.

Version 2 (firmware 1.0 and 1.1) added SetOledLine's double-size flag; module 1.3.0 still drives those pads (see Firmware 1.x below). Version 1 was firmware 0.1. SetLighting (firmware 1.1, module 1.3.0) was added without a version change, as firmware 1.0 ignores message ids it doesn't know.

## Transport

- QMK raw HID, 32-byte reports in each direction. The firmware drops any other length.
- hidapi needs a leading report-id byte `0` on every write, on every OS, so the module writes 33 bytes.
- **USB:** `D010:1601` (DOIO's ids, as QMK's `doio/kb16`), USB product name **`KB16 Companion`**. KeebMonkey's stock firmware reports `KB16-01`.
- **Usage page `0xFF60`, usage `0x61`:** VIA's raw-HID interface, which the stock firmware has too. The module claims a pad on this interface only if its product name is `KB16 Companion`, so it never takes over a stock pad.
- Byte 0 is the message id. Unused bytes are zero.

## Sharing the interface with VIA

- The firmware hands host messages `0x81`–`0x88` to the Companion code (`via_command_kb`), and everything else to QMK's VIA code.
- VIA's commands, and its replies, use ids `0x01`–`0x15` and `0xFF`. The device's messages use `0xA1`–`0xA3`, clear of them.
- Every program with the interface open receives every report the pad sends, so the module ignores anything that isn't one of its own messages.
- **Don't run usevia.app and Companion at the same time.** The module would ignore VIA's replies, but VIA isn't built to expect the pad's key events, and both programs would be changing the pad's lighting.

## Controls

- Keys: index 0–15, row by row from the top left (4×4).
- Knob presses: index 16–18 (top left, top right, large).
- Knob turns: knob 0–2 (same order), signed steps.

## Device to host

| Id     | Name   | Bytes                                                                                                                                                                 |
| ------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0xA1` | Hello  | protocol version, firmware major, firmware minor. Sent on entering surface mode (after host Hello, or a KeepAlive while standalone); the host then redraws everything |
| `0xA2` | Key    | control index 0–18, pressed (1) or released (0)                                                                                                                       |
| `0xA3` | Rotate | knob 0–2, signed int8 steps (negative = left)                                                                                                                         |

Firmware 1.x used `0x01`, `0x02` and `0x03` for these.

If the Hello's protocol version isn't the module's, the module logs a warning and shows `Update firmware` on OLED line 0 at normal size, which every version can draw. Keys and knobs keep working.

## Host to device

| Id     | Name          | Bytes                                                                                                                                                                                                                                                                                                          |
| ------ | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0x81` | Hello         | protocol version. The device answers Hello and switches to surface mode                                                                                                                                                                                                                                        |
| `0x82` | SetKeyColour  | key 0–15, r, g, b                                                                                                                                                                                                                                                                                              |
| `0x83` | SetBrightness | 0–100. The firmware scales colours by this and by the board's LED cap (200/255), so full white never draws more than the stock firmware                                                                                                                                                                        |
| `0x84` | SetOledLine   | line 0–3, then up to 21 ASCII characters. Line OR `0x80`: double size, up to 10 characters, covering that row and the one below. Line 3 is always normal size. The module sends `?` for characters outside `0x20`–`0x7E` (so accented letters show as `?`); the firmware draws any it still receives as spaces |
| `0x85` | Blank         | all LEDs off, OLED cleared, every line back to normal size                                                                                                                                                                                                                                                     |
| `0x86` | Goodbye       | host closing; device returns to its standalone keymap                                                                                                                                                                                                                                                          |
| `0x87` | KeepAlive     | sent every 1 s. In surface mode it resets the timeout; in standalone it acts as Hello                                                                                                                                                                                                                          |
| `0x88` | SetLighting   | effect, speed 0–255, hue 0–255, saturation 0–255, brightness 0–100. See Lighting below                                                                                                                                                                                                                         |

## Modes

- **Standalone** (power-on, and after Goodbye or the timeout): the pad is a normal QMK keyboard with its own keymap, so it's still useful without Companion.
- **Surface** (after host Hello, or a KeepAlive while standalone): no keystrokes; every press, release and turn is sent as an event, and LEDs and OLED follow the host. The device sends Hello each time it enters surface mode.
- **Timeout:** the host sends KeepAlive every 1 s. With no host message for **3 s**, the device returns to standalone: its LEDs go back to the standalone RGB effect and the OLED to the layer display. When KeepAlives resume, it re-enters surface mode and answers Hello, and the host redraws.

## Lighting (surface mode, firmware 1.1 and later)

- Keys whose colour is black (0, 0, 0) show the lighting effect; any other colour is drawn over it. Blank sets every key black, so with an effect on, Blank leaves the effect showing.
- Effect numbers are `LIGHTING_EFFECTS` in [src/protocol.ts](../src/protocol.ts) and `lighting_modes` in the firmware's `keymap.c`. The firmware maps them to QMK's effects by name. 0 is off (black keys stay dark), 1 solid colour, then 2–29: alphas and mods, gradient up/down, breathing, band saturation, band brightness, pinwheel band saturation, pinwheel band brightness, cycle all, cycle up/down, cycle out/in, cycle pinwheel, dual beacon, rainbow pinwheels, raindrops, jellybean raindrops, hue breathing, hue pendulum, hue wave, pixel fractal, pixel flow, pixel rain, the five solid reactive effects (simple, normal, wide, cross, nexus), splash and solid splash. Out-of-range numbers are ignored.
- Hue and saturation are QMK's (hue 0–255 around the wheel; saturation 0 is white). Brightness is a percentage of the board's LED cap (200/255), separate from SetBrightness, which scales only the host's colours.
- Every surface session starts with lighting off; the host sends SetLighting when it redraws. None of it is saved to the pad's EEPROM: the standalone effect, colour and speed come back on leaving surface mode.

## Firmware 1.x (protocol 2)

Firmware 1.0 and 1.1 have VIA off and their own raw-HID interface: usage page **`0xFF4B`**, usage `0x61`, USB product name `KB16-01`. Their device messages are numbered `0x01` Hello, `0x02` Key and `0x03` Rotate; the host messages are as above. The module claims any pad on `0xFF4B`, talks protocol 2 to it, and shows `Update firmware` only if that pad reports a version other than 2.

## OLED (surface mode)

- Rows 0–1 (line 0, double size): `Page N`. A Companion status message, or `Update firmware`, uses line 0 at normal size instead.
- Row 2 (line 2): the text of the last button pressed, cleared on page change.
- Rows 1 and 3: unused while line 0 is double size.
- For 5 s after power-up the board shows the DOIO logo; the host's text appears once it ends.
