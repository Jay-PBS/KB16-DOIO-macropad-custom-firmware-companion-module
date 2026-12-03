# KB16 hardware notes

Measured on the developer's pad on 30 November 2026, unless marked otherwise.

## The device

- **Product:** DOIO KB16 (KB16-01, wired), sold by KeebMonkey as the "Megalodon Triple Knob Macro Pad KB16". Aluminium case, 16 hot-swap keys (Gateron G Yellow Pro), 3 clickable knobs, 16 WS2812 RGB LEDs, 0.91" OLED, USB-C only.
- **Not this:** the KB16-02 is a Bluetooth/wireless model with a battery. KeebMonkey's guide says not to flash it, nor the older ATmega32U4 units (before November 2022).
- **MCU:** STM32 (F103 class), with the STM32duino (Maple) bootloader.

## USB identities

| Mode                                    | VID:PID                                   | What Windows sees                                                                                                                        |
| --------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Bootloader                              | `1EAF:0003` "Maple 003", serial `LLM_003` | DFU class FE/01/02; needs the WinUSB driver (QMK Toolbox installs it)                                                                    |
| QMK VIA firmware                        | `D010:1601` "DOIO"                        | composite: keyboard (MI_00), raw HID usage page `FF60` usage `61` (MI_01, 32-byte reports), mouse + system + consumer + keyboard (MI_02) |
| Old vendor firmware (before April 2023) | `FEED:6060` "qmkbuilder DOIO"             | from KeebMonkey's guide, not seen here                                                                                                   |

## The VIA firmware now on the pad

KeebMonkey's `megalodon_triple_knob_macro_pad.bin` (41,988 bytes, SHA-256 `0d1f2158…cccac01`), from https://wiki.keebmonkey.com/megalodon_triple_knob_macro_pad.bin. Its vector table loads at `0x08002000`, after the bootloader.

Read over raw HID (VIA protocol):

- VIA protocol version 11 (`0x000B`)
- 4 layers; 16 macros sharing 778 bytes
- **Matrix 4×5 = 20 positions per layer:** 16 keys, 3 knob presses, 1 unused
- **Encoder map supported:** 3 encoders, clockwise and anticlockwise per layer (VIA command `0x14` answers)
- Default keymap: design-app shortcuts. Each layer has one `TO(n)` key that cycles the layers; knobs default to `[`/`]`, the scroll wheel, and Undo/Redo.

## Flashing, as it actually went

1. The pad sat in the bootloader (`1EAF:0003`) whenever it was plugged in **through a USB hub**, and dfu-util failed every time with `Cannot set alternate interface: LIBUSB_ERROR_IO` and "Failed to retrieve language identifiers". QMK Toolbox still printed "Flash complete", because it reports dfu-util's exit, not success. Check for the "Download [====] 100%" lines.
2. Plugged into a **motherboard USB 2.0 port**, it booted straight to `D010:1601`. So use a direct port for flashing and for use.
3. QMK Toolbox must run **as administrator** to install the bootloader driver; otherwise it loops on "This action requires administrator rights".
4. dfu-util (bundled by QMK Toolbox in `%LOCALAPPDATA%\QMK\Toolbox\`) works without admin once the driver is in: `dfu-util -a 2 -d 1EAF:0003 -R -D firmware.bin`. Alt 2 is flash at `0x08002000`.
5. To get back into the bootloader: the **S1 reset button** under the bottom plate, or a `QK_BOOT` key assigned in VIA.

## Flashing the companion firmware (30 November 2026)

- KeebMonkey's VIA firmware **doesn't support VIA's bootloader-jump command** (`0x0B` answers `0xFF`, unhandled). Instead, VIA `set_keycode` put `QK_BOOT` (`0x7C00`) on the large knob press (`[2,4]`) on **all four layers**; layer 0 alone didn't work, as the pad was on another layer.
- dfu-util flashed 39,060 bytes at 100%, but after its reset the pad **stayed in the bootloader** (`1EAF:0003`). Unplug and replug starts the firmware. The same happened once more later; a replug fixed it again.
- The pad was behind a hub (possibly the motherboard's own) at the time. It was then moved to a rear port.
- On companion firmware 1.x it enumerates as `D010:1601` "KB16-01", release 0.0.2, with the STM32 unique ID (32 hex digits) as its serial, and with the raw-HID interface on `0xFF4B`/`0x61`. Firmware 2.0 has VIA on: the product name is "KB16 Companion" and the raw-HID interface is VIA's `0xFF60`/`0x61`.
- To flash again: in standalone mode, hold the bottom-left key (`MO(_FN2)`) and press the fourth key on the top row (`QK_BOOT`), or use S1.

## Companion gotchas

Moved to [Troubleshooting](../README.md#troubleshooting) in the README: the disabled-surface trap when auto-enable is off, the integration toggle that disables the whole module, and where Companion's log is.

## Board revision and layout

From QMK's `doio/kb16` definitions, read-only VIA queries and a press/turn capture on the developer's pad (30 November 2026).

- **QMK revision: `doio/kb16/rev2`** (STM32F103, stm32duino bootloader). `rev1` is the ATmega32U4 board.
- **USB, on the stock VIA firmware:** no serial number (empty string; the companion firmware reports the STM32 unique ID); device release `0x0003` (QMK's rev2 says 0.0.2, so KeebMonkey's build bumped it). VIA firmware version 0, layout options 0, 4 layers.
- **Matrix 4×5, `COL2ROW`.** Rows `B3 B4 B9 B8`, columns `B14 B13 B12 B0 A7` (rev2).
- **Keys:** `[row, col]` for rows 0–3, columns 0–3, in physical order row by row from the top left. **Confirmed by capture.**
- **Knob presses (column 4), confirmed by capture:**

  | Matrix  | Knob         | QMK layout position |
  | ------- | ------------ | ------------------- |
  | `[0,4]` | top left     | x 4.75, y 0         |
  | `[1,4]` | top right    | x 6, y 0            |
  | `[2,4]` | large, lower | x 5.375, y 2.5      |
  | `[3,4]` | (none)       |                     |

- **Encoders** (rev2 pins `B5/B6`, `A1/A2`, `A3/A4`):
  - Encoder 2 is the **large knob**. **Confirmed:** anticlockwise sent Ctrl+Z and clockwise Ctrl+Shift+Z, as VIA's encoder 2 map says, so VIA direction 0 is anticlockwise.
  - Encoder 0 is the top-left knob and encoder 1 the top-right: **confirmed** with the companion firmware in Companion (30 November 2026): turning the top-left knob ran the rotate actions on 0/4 (before 1.2.0; now 4/5). (The VIA capture couldn't show it: one sends mouse wheel, the other's taps were too short.)
  - KeebMonkey's VIA map on layer 0: encoder 0 `[`/`]`, encoder 1 wheel down/up, encoder 2 undo/redo.
- **LEDs:** RGB Matrix, 16 WS2812 on `A10`, one per key, in key order (LED _n_ = key _n_, row by row). `max_brightness` 200.
  - Driven by QMK's bit-bang driver. Its delay loop runs at 183 ns a pass on this chip (measured with the cycle counter, 3 December 2026), so QMK's default timing made a "0" pulse about 0.5–0.6 µs long, on the LEDs' 0/1 threshold. With the LEDs dark or dim, random keys flashed. KeebMonkey's stock firmware doesn't. The companion firmware sets `WS2812_T0H 200` and `WS2812_T1H 800`; see [firmware/README.md](../firmware/README.md#led-timing).
  - No pull-up on the data line: driven open-drain, the LEDs stay dark (tested 3 December 2026).
- **OLED:** SSD1306 128×32 (QMK's default size; the board sets none), on I2C2 (`B10` SCL, `B11` SDA). Custom font in `lib/glcdfont.c`. 4 lines × 21 characters with the 6×8 font. The board code shows a logo for 5 s at boot.
