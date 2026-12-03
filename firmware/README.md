# Companion firmware for the KB16

A QMK keymap that turns the KB16 (rev2, STM32) into a Companion surface, as described in [docs/protocol.md](../docs/protocol.md).

> **Status: version 2.0 (protocol 3), built against QMK 0.34.8.** 2.0 is 1.1 with VIA turned on, so the pad can be set up in [usevia.app](https://usevia.app) when Companion isn't using it. 1.1 added the lighting effect behind black keys (set from the module) and corrected LED timing, which stops random LED flashes when the LEDs are dark; 1.0 was signed off on hardware on 1 December 2026. Firmware 2.0 needs module 1.3.0 or later, which also works with 1.0 and 1.1; with older firmware the OLED shows `Update firmware`.

## Files

`keymaps/companion/` is copied into QMK's `keyboards/doio/kb16/keymaps/` at build time:

- `keymap.c`: QMK's default KB16 keymap for standalone use, plus the raw-HID surface mode.
- `config.h`: the USB product name `KB16 Companion` (which tells the module this firmware from the stock firmware, as both have VIA's raw-HID interface), the STM32 unique ID as the USB serial, the OLED kept on, a 10 ms hold for knob turns, and the LED pulse timing (see below).
- `rules.mk`: VIA on (which brings raw HID), and the encoder map on, so VIA can remap the knobs.

## How it behaves

- **Standalone** (power-on, after Goodbye, or 3 s without a host message): QMK's default keymap, until it's changed in VIA (see below).
  - Keys type `1`–`0`, arrows and Enter; the bottom-left key holds the RGB/boot layer (`QK_BOOT` is its top-right key).
  - Knob presses are play/pause, layer step and mute; turns are previous/next track, page down/up and volume, through QMK's encoder map (each turn's key held 10 ms).
  - The OLED shows the layer.
- **Surface** (after host Hello or KeepAlive):
  - Nothing is typed, whatever the VIA keymap says. Every key and knob press, release and turn goes to the host: keys are indices 0–15 row by row, knob presses 16–18 (matrix `[0,4]`, `[1,4]`, `[2,4]`), and turns knobs 0–2 as ±1 steps.
  - Key LEDs show the host's colours, scaled by the host's brightness and by the board's own LED cap (200/255), so full white never draws more than the stock firmware. RGB is switched on for surface mode if it was off, and restored afterwards.
  - Black keys show the lighting effect the host picks (SetLighting), or stay dark when it's off, the default. The standalone effect, colour and speed are put back on leaving surface mode and are never written to EEPROM.
  - The OLED shows the host's 4 lines of 21 characters; a line can be double size (10 characters across two rows), drawn from the board's font at 2×.
  - The pad sends Hello each time it enters surface mode, and a Hello from the host while already in it is answered, so the module redraws.

## VIA

usevia.app recognises a pad running this firmware from its USB ids and uses VIA's own KB16-01 definition, as it does for the stock firmware. The keymap, the knobs (on all four layers) and the Lighting tab work, and VIA saves its changes on the pad as usual. They apply in standalone only: in surface mode the keys and knobs go to Companion.

- **Don't run usevia.app and Companion at the same time.** Both talk to the pad over the same raw-HID interface and each would see the other's messages, the same clash as the Stream Deck software and Companion both trying to drive a Stream Deck. Quit Companion (or disable the pad's surface) before opening usevia.app, and close the usevia.app tab before Companion takes the pad over.
- **Each new firmware build resets the VIA keymap** to the default on its first boot, because QMK's VIA ties its saved keymap to the build date. Save your layout in VIA (Configure → Save + Load) before flashing a new release, and load it again afterwards.
- VIA's KB16 definition drives lighting through QMK's rgblight settings, but the board uses RGB Matrix; the firmware passes those requests to RGB Matrix, which numbers its settings the same way.
- VIA's effect list was made for an older QMK, so its **Pixel Rain** and **Pixel Fractal** entries are swapped: each shows the other's effect.

## LED timing

QMK drives this board's 16 WS2812 LEDs by bit-banging pin `A10`, timing each pulse with a delay loop. Measured on the pad with the Cortex-M3 cycle counter (3 December 2026), one pass of that loop takes 183 ns, not the 208 ns QMK assumes for an STM32F1. With QMK's default timing, a "0" bit was high for about 0.5–0.6 µs, right on the LEDs' 0/1 threshold. When the LEDs were dark or dim (an all-black page, or Breathing at the bottom of its fade), some 0s were read as 1s and random keys flashed bright colours, in standalone as well as under Companion. Firmware 1.0 has the same fault, and KeebMonkey's stock firmware doesn't.

`config.h` sets `WS2812_T0H 200` and `WS2812_T1H 800`, which give one loop pass for a 0 (about 0.25–0.35 µs) and four for a 1 (about 0.85 µs), well inside the WS2812 specification. The board has no pull-up on the LED data line, so the pin must stay push-pull.

## Building

**Locally (Windows):** `.\firmware\build.ps1` writes `firmware/build/doio_kb16_rev2_companion.bin` (gitignored) in about a minute, with the full compiler output.

- Needs [QMK MSYS](https://msys.qmk.fm) in `C:\QMK_MSYS`, and a QMK checkout at the release the workflow pins (`QMK_REF`), next to this repo by default (`..\qmk_firmware`, or pass `-QmkHome`):
  `git clone --depth 1 --branch 0.34.8 --recurse-submodules --shallow-submodules https://github.com/qmk/qmk_firmware.git`
- The script copies `keymaps/companion` into the checkout and runs `qmk compile -kb doio/kb16/rev2 -km companion` (see `build.sh`). It doesn't need `qmk setup`.
- QMK builds with `-Werror`, so any warning fails the build.

**GitHub Actions:** the [Firmware workflow](../.github/workflows/firmware.yaml) builds on every push that touches `firmware/`, and can be run by hand (Actions → Firmware → Run workflow).

- It clones QMK at `QMK_REF`, copies the keymap in, and compiles in QMK's `qmk_cli` container.
- Download the `.bin` from the run's **kb16-companion-firmware** artifact.

Keep `QMK_REF` and the local checkout on the same release. Release builds go on GitHub Releases, not in git.

## Licence

The firmware is built from QMK and includes QMK's default KB16 keymap, so this folder is **GPL-2.0-or-later**; the licence text is in [LICENSE](LICENSE). The Companion module (`src/`) is MIT.

## Flashing (for users)

Flashing is at your own risk. The S1 button under the bottom plate always reaches the bootloader, so a failed flash can be retried.

**Check you have a supported unit:** the wired KB16-01, with USB-C and no battery. Plugged in with its stock firmware, it shows as USB `D010:1601`: in Windows Device Manager, look at a device's Details → Hardware Ids for `VID_D010&PID_1601`. The wireless KB16-02 (with a battery) and the older ATmega32U4 units must not be flashed with this firmware.

1. Wired STM32 KB16-01 only (see above).
2. Plug the pad **directly into the computer**, not through a hub.
3. Run [QMK Toolbox](https://github.com/qmk/qmk_toolbox/releases) **as administrator** and let it install drivers.
4. Enter the bootloader:
   - **Companion firmware already on the pad:** with Companion closed or the surface disabled (so the pad is a normal keyboard), hold the **bottom-left key** and press the **fourth key on the top row**.
   - **First flash from KeebMonkey's VIA firmware:** there's no key combination, so use the S1 button under the bottom plate, or assign `QK_BOOT` to a key in VIA on **all four layers**.

   QMK Toolbox shows "STM32Duino device connected (WinUSB): Maple 003".

5. Open the `.bin` and click Flash. Check the log shows "Download [====] 100%", not just "Flash complete".
6. If the pad stays in the bootloader after flashing (still "Maple 003"), unplug it and plug it back in.

### Alternative: flashing from the command line

QMK Toolbox runs `dfu-util` underneath. You can run it directly instead, which suits scripts and AI coding assistants (LLM agents such as Claude Code) that can run commands but can't click through a GUI:

1. Follow steps 1, 2 and 4 above. The bootloader driver must already be installed, which QMK Toolbox does the first time it runs as administrator.
2. Run `dfu-util -a 2 -d 1EAF:0003 -R -D doio-kb16-firmware-2.0.bin`. Alt 2 is the flash area after the bootloader. On Windows, `dfu-util.exe` comes with QMK Toolbox in `%LOCALAPPDATA%\QMK\Toolbox\`.
3. Check for "Download done" and 100%. If the pad stays in the bootloader (`1EAF:0003`), unplug it and plug it back in.

Tested with the v1.2.0 release file, flashed this way from an AI coding assistant.

VIA works with this firmware (2.0 and later), so there's no need to go back to the stock firmware for it. To go back anyway, flash [KeebMonkey's VIA firmware](https://wiki.keebmonkey.com/megalodon_triple_knob_macro_pad.bin) the same way.
