# companion-surface-doio-kb16

A [Bitfocus Companion](https://bitfocus.io/companion) surface module for the **DOIO KB16**, also sold by KeebMonkey as the **Megalodon Triple Knob Macro Pad KB16**: 16 keys, 3 clickable knobs, per-key RGB and a small OLED.

> **Status: 1.0 "basic control", signed off on hardware (1 December 2026).** Module 1.3.0 and firmware 2.0 (protocol 3). Download the firmware `.bin` and the module `.tgz` from [Releases](https://github.com/Jay-PBS/KB16-DOIO-macropad-custom-firmware-companion-module/releases).

## Getting started

1. **Download** the firmware (`doio-kb16-firmware-2.0.bin`) and the module (`doio-kb16-1.3.0.tgz`) from the [latest release](https://github.com/Jay-PBS/KB16-DOIO-macropad-custom-firmware-companion-module/releases/latest). Always use the pair from the same release, because the module checks the firmware's protocol version.
2. **Flash the firmware** onto the pad: see [Flashing (for users)](firmware/README.md#flashing-for-users). After flashing, the pad still works as a normal keyboard until Companion takes it over, and its keymap and lighting can still be changed in [usevia.app](https://usevia.app) (see the warning below).
3. **Import the module** into Companion 5.1 or later: on the **Modules** page, choose **Import module package** and pick the `.tgz`. The integration then appears on the **Surfaces** page.
4. **Turn on Auto-enable newly discovered surfaces** in Companion's surface settings, then plug in the pad, or rescan if it's already plugged in. The OLED shows the page number once Companion has it.
5. **Make the page grid at least 5 rows × 8 columns** (Companion's button grid size setting), because the knobs sit outside the 4×4 key area.
6. **Set up buttons:**

   | Control        | Buttons                                     |
   | -------------- | ------------------------------------------- |
   | The 16 keys    | `0/0`–`3/3` (row/column, from the top left) |
   | Top-left knob  | `4/5`                                       |
   | Top-right knob | `4/6`                                       |
   | Large knob     | `4/7`                                       |

   Pressing a knob presses its button. Turning a knob runs the button's rotate-left and rotate-right actions, which only happens when the button has **Enable rotary actions** ticked. Each key lights in its button's background colour, and the OLED shows the text of the last button pressed.

7. **Optional: a lighting effect.** In the pad's settings on the **Surfaces** page, **Lighting effect** shows one of the board's RGB effects (breathing, raindrops, reactive and so on) on keys whose button is black, with its own speed, colour and brightness. It's off by default.

> **Warning: don't run usevia.app and Companion at the same time.** Both talk to the pad over the same USB interface, so each sees the other's messages and they fight over the pad, the same clash as the Stream Deck software and Companion both trying to drive a Stream Deck. Quit Companion (or disable the pad's surface) before opening usevia.app, and close the usevia.app tab before Companion takes the pad back. VIA's keymap only applies when Companion isn't driving the pad.

> **Tip: keep clear of Companion's page buttons.** Each new Companion page has page up, page number and page down buttons in its left-hand column, which land on the pad's first column of keys. If you change pages another way (a knob, or buttons of your own), set the pad's **Horizontal Offset in grid** to `1` in its surface settings. The 16 keys then use columns 1–4, and the knobs move one column right as well, to `4/6`, `4/7` and `4/8`, so the page needs at least 9 columns. The module doesn't do this by default, because a pad without page buttons can leave you stuck on one page.

## Troubleshooting

- **The pad is listed as disabled and never lights up.** With **Auto-enable newly discovered surfaces** off, Companion adds a new pad as a disabled surface and never opens it, and the power icon can't enable it. Turn auto-enable on, delete the pad's entry and rescan.
- **Every pad stopped working at once.** The toggle on the Surfaces page's integrations list disables the **whole module**, not one pad. Switch it back on. If that doesn't help, remove and re-add the integration.
- **The OLED shows `Update firmware`.** The pad's firmware doesn't match the module. Flash the `.bin` from the same release as the module.
- **Flashing fails, or the pad keeps dropping out.** Plug the pad **directly into the computer**, not through a USB hub. Through a hub, flashing failed every time on the test pad.
- **After flashing, the pad stays in the bootloader** (QMK Toolbox still shows "Maple 003"). Unplug it and plug it back in.
- **usevia.app can't find the pad.** It needs firmware 2.0 or later; firmware 1.x hides the pad from VIA. Quit Companion first, as only one of them should use the pad at a time.
- **Keys, lights or VIA behave strangely.** Check that usevia.app isn't open while Companion is running (see the warning above).
- **Your VIA keymap went back to the default after flashing.** Each new firmware build resets it on its first boot. Save your layout in VIA (Configure → Save + Load) before flashing, and load it again afterwards.
- **The pad types keystrokes while Companion is running.** Companion isn't driving it. Check that both the integration and the pad's surface are enabled. When Companion disables the surface or exits, the pad goes back to being a normal keyboard; that's by design.
- **Logs:** look for the module's `firmware 2.0, protocol 3` line in Companion's log. On Windows the log files are in `%APPDATA%\companion\logs`.

## How it works

The pad's stock firmware (QMK with VIA) types keystrokes, which Companion can't read as a surface. This project has two parts:

- **Companion firmware** ([firmware/](firmware/)): QMK for the KB16 that sends every key press, knob turn and knob press to Companion over raw HID, and takes key colours and OLED text back. It keeps VIA, so the pad's standalone keymap can still be changed in usevia.app.
- **The surface module** ([src/](src/)): finds pads running that firmware and maps them onto a Companion page: a 4×4 grid of keys plus 3 knobs (on `4/5`, `4/6` and `4/7`, a row below the keys), each key lit in its button's colour.

Wire format: [docs/protocol.md](docs/protocol.md). Hardware notes: [docs/hardware.md](docs/hardware.md).

## Supported hardware

- DOIO KB16-01 / Megalodon Triple Knob Macro Pad, **wired, STM32** (USB `D010:1601`).
- Not the KB16-02 wireless model, nor the old ATmega32U4 units.
- **Tested on Windows only.** macOS is untested.
- **Linux is untested** and will likely need a udev rule so Companion can open the pad's raw-HID interface without root, for example in `/etc/udev/rules.d/50-doio-kb16.rules`:

  ```
  SUBSYSTEM=="hidraw", ATTRS{idVendor}=="d010", ATTRS{idProduct}=="1601", MODE="0666"
  ```

  Then run `sudo udevadm control --reload-rules && sudo udevadm trigger` and replug the pad.

## Development

```sh
corepack enable
yarn install
yarn build
yarn lint
yarn package   # builds a .tgz to import into Companion
```

Needs Node 22.22+ or 26.13+ to build, and Companion 5.1 or later.

## Licence

The module is MIT; see [LICENSE](LICENSE). The firmware in [firmware/](firmware/) is GPL-2.0-or-later, as part of QMK; see [firmware/LICENSE](firmware/LICENSE).
