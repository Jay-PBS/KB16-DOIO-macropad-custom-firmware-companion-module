## DOIO KB16 / Megalodon Triple Knob Macro Pad

Turns the DOIO KB16 (sold by KeebMonkey as the Megalodon Triple Knob Macro Pad) into a Companion surface:

- 16 keys, each lit in its button's background colour. The surface brightness setting dims all keys together; to dim one key, give its button a darker colour
- 3 knobs: turning each runs the rotate actions on its button
- the OLED shows the current page in large text, and the text of the last button pressed
- without Companion (or if Companion stops), the pad works as a normal keyboard

### Knobs

| Knob      | Button | Turn           | Press                            |
| --------- | ------ | -------------- | -------------------------------- |
| Top left  | `4/5`  | rotate actions | presses the button, like any key |
| Top right | `4/6`  | rotate actions | presses the button, like any key |
| Large     | `4/7`  | rotate actions | presses the button, like any key |

The knobs sit in row 4, below the keys, so your page needs at least 5 rows and 8 columns. Modules before 1.2.0 put them on `0/4`, `0/5` and `2/5`; copy any buttons from there.

Turning a knob only runs rotate actions if its button has **Enable rotary actions** ticked. To change page from a knob press, give its button Companion's page up or page down action.

### Lighting effect

In the pad's settings on the **Surfaces** page, **Lighting effect** picks one of the board's 29 RGB effects (breathing, cycles, raindrops, reactive and so on) to show on keys whose button is black. Buttons with a colour still show their own colour. **Off**, the default, leaves black keys dark. Speed, colour (for effects with a base colour) and brightness are set there too; the effect brightness is separate from the button brightness. It needs firmware 1.1 or later; firmware 1.0 ignores it.

**It needs the companion firmware from this module's repository.** The pad's stock VIA firmware sends ordinary keystrokes, which Companion can't read. With the companion firmware, the pad sends its presses and turns to Companion only, so nothing is typed.

Firmware 2.0 keeps VIA, so the pad's keymap for use without Companion can still be changed in usevia.app. **Don't have usevia.app open while Companion uses the pad:** both talk to it over the same connection and fight over it, as the Stream Deck software and Companion do over a Stream Deck.

Only the wired STM32 version is supported. Do not flash the wireless KB16-02 or the older ATmega32U4 units.

Flashing steps: https://github.com/Jay-PBS/KB16-DOIO-macropad-custom-firmware-companion-module/blob/main/firmware/README.md#flashing-for-users

This module works with companion firmware 1.0, 1.1 or 2.0. Firmware 1.1 adds the lighting effect and fixes random LED flashes when the keys are dark; 2.0 adds VIA support. If the OLED shows **Update firmware**, flash the firmware from the same release as this module.

> Status: 1.0, signed off on hardware. Download the firmware from the repository's Releases: https://github.com/Jay-PBS/KB16-DOIO-macropad-custom-firmware-companion-module/releases
