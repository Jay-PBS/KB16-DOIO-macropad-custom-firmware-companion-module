# companion-surface-doio-kb16

A [Bitfocus Companion](https://bitfocus.io/companion) surface module for the **DOIO KB16**, also sold by KeebMonkey as the **Megalodon Triple Knob Macro Pad KB16**: 16 keys, 3 clickable knobs, per-key RGB and a small OLED.

> **Status: 1.0 "basic control", signed off on hardware (1 December 2026).** Module 1.2.0 and firmware 1.0 (protocol 2). Download the firmware `.bin` and the module `.tgz` from [Releases](https://github.com/Jay-PBS/KB16-DOIO-macropad-custom-firmware-companion-module/releases).

## How it works

The pad's stock firmware (QMK with VIA) types keystrokes, which Companion can't read as a surface. This project has two parts:

- **Companion firmware** ([firmware/](firmware/)): QMK for the KB16 that sends every key press, knob turn and knob press to Companion over raw HID, and takes key colours and OLED text back.
- **The surface module** ([src/](src/)): finds pads running that firmware and maps them onto a Companion page: a 4×4 grid of keys plus 3 knobs (on `4/5`, `4/6` and `4/7`, a row below the keys), each key lit in its button's colour.

Wire format: [docs/protocol.md](docs/protocol.md). Hardware notes: [docs/hardware.md](docs/hardware.md).

## Supported hardware

- DOIO KB16-01 / Megalodon Triple Knob Macro Pad, **wired, STM32** (USB `D010:1601`).
- Not the KB16-02 wireless model, nor the old ATmega32U4 units.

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
