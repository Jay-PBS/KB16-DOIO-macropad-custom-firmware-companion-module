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

**It needs the companion firmware from this module's repository.** The pad's stock VIA firmware sends ordinary keystrokes, which Companion can't read. With the companion firmware, the pad sends its presses and turns to Companion only, so nothing is typed.

Only the wired STM32 version is supported. Do not flash the wireless KB16-02 or the older ATmega32U4 units.

Flashing steps: https://github.com/Jay-PBS/KB16-DOIO-macropad-custom-firmware-companion-module/blob/main/firmware/README.md#flashing-for-users

This module needs companion firmware 1.0. If the OLED shows **Update firmware**, flash the firmware that matches this module version.

> Status: 1.0, signed off on hardware. Download the firmware from the repository's Releases: https://github.com/Jay-PBS/KB16-DOIO-macropad-custom-firmware-companion-module/releases
