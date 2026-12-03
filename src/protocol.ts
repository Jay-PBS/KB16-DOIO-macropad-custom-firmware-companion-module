/**
 * Wire format between this module and the companion firmware on the KB16.
 * See docs/protocol.md. Keep this file and that doc in step.
 *
 * Every report is 32 bytes on the firmware's raw-HID interface.
 * Byte 0 is the message id; unused bytes are zero.
 */

/** DOIO's USB ids, as used by QMK's doio/kb16. */
export const KB16_VENDOR_ID = 0xd010
export const KB16_PRODUCT_ID = 0x1601

/**
 * Raw-HID interfaces of the companion firmware:
 * - firmware 2.0 and later have VIA on, so they use VIA's usage page 0xFF60, as KeebMonkey's stock firmware does.
 *   The USB product name (KB16_PRODUCT) tells them apart, so this module never claims a stock pad.
 * - firmware 0.1 to 1.x used their own page, 0xFF4B, and the protocol 1/2 device message ids.
 */
export const KB16_USAGE_PAGE = 0xff60
export const KB16_USAGE_PAGE_LEGACY = 0xff4b
export const KB16_USAGE = 0x61
/** USB product name of companion firmware 2.0 and later (config.h). Stock firmware reports KB16-01. */
export const KB16_PRODUCT = 'KB16 Companion'

export const REPORT_LENGTH = 32
/** 3: device message ids moved to 0xA1..0xA3, clear of VIA's (firmware 2.0). */
export const PROTOCOL_VERSION = 3
/** 2: SetOledLine's double-size flag (firmware 1.x, on usage page 0xFF4B). Still supported. */
export const PROTOCOL_VERSION_LEGACY = 2

/** The module sends KeepAlive this often while a pad is open; the firmware falls back to standalone after 3 s without a host message. */
export const KEEPALIVE_INTERVAL_MS = 1000

/** OLED text: 4 lines (0..3) of 21 characters (128x32, 6x8 font). */
export const OLED_LINE_CHARS = 21
/** OR'd into SetOledLine's line byte: draw at double size, across that row and the one below. */
export const OLED_LARGE_FLAG = 0x80
/** Characters per double-size line (12 px each). */
export const OLED_LARGE_CHARS = 10

/** Physical controls, as numbered by the firmware: keys 0..15 row by row from the top left; the 3 knob presses are 16..18. */
export const KEY_COUNT = 16

/** Device to host (protocol 3). Clear of VIA's ids (0x01..0x15, 0xFF): VIA's replies reach every program reading the interface. */
export enum DeviceMessage {
	/**
	 * [id, protocol version, firmware major, firmware minor]
	 * Sent when the device enters surface mode: after a host Hello, or after a KeepAlive
	 * while in standalone (it had timed out). The host then redraws everything.
	 */
	Hello = 0xa1,
	/** [id, control index 0..18, pressed 0|1] */
	Key = 0xa2,
	/** [id, knob 0..2, signed int8 steps (negative = left)] */
	Rotate = 0xa3,
}

/** Device to host on firmware 1.x (protocol 2, usage page 0xFF4B): the same messages as DeviceMessage, with these ids. */
export const LEGACY_DEVICE_MESSAGES: Readonly<Record<number, DeviceMessage>> = {
	0x01: DeviceMessage.Hello,
	0x02: DeviceMessage.Key,
	0x03: DeviceMessage.Rotate,
}

/** Host to device. */
export enum HostMessage {
	/** [id, protocol version]: device answers with Hello and stops typing keystrokes */
	Hello = 0x81,
	/** [id, key index, r, g, b] */
	SetKeyColour = 0x82,
	/** [id, brightness 0..100] */
	SetBrightness = 0x83,
	/**
	 * [id, line 0..3 (| OLED_LARGE_FLAG for double size), up to 21 ASCII characters (10 at double size)].
	 * A double-size line also covers the row below it; line 3 is always normal size.
	 */
	SetOledLine = 0x84,
	/** [id]: all LEDs off, OLED cleared */
	Blank = 0x85,
	/** [id]: host is closing; device goes back to its standalone keymap */
	Goodbye = 0x86,
	/**
	 * [id]: sent every KEEPALIVE_INTERVAL_MS. In surface mode it resets the host timeout;
	 * in standalone it acts as Hello (the device re-enters surface mode and answers Hello).
	 */
	KeepAlive = 0x87,
	/**
	 * [id, effect (index into LIGHTING_EFFECTS), speed 0..255, hue 0..255, saturation 0..255, brightness 0..100]
	 * Black keys show the effect; keys with a colour show that colour. Firmware 1.1 and later; 1.0 ignores it.
	 */
	SetLighting = 0x88,
}

/**
 * SetLighting's effects, in wire order: the index is the effect byte. The firmware maps each to its QMK effect
 * (lighting_modes in keymap.c), so the two lists must stay in step. The ids are what Companion saves in the pad's settings.
 */
export const LIGHTING_EFFECTS: ReadonlyArray<{ id: string; label: string }> = [
	{ id: 'off', label: 'Off' },
	{ id: 'solid_color', label: 'Solid colour' },
	{ id: 'alphas_mods', label: 'Alphas and mods' },
	{ id: 'gradient_up_down', label: 'Gradient up/down' },
	{ id: 'breathing', label: 'Breathing' },
	{ id: 'band_sat', label: 'Band (saturation)' },
	{ id: 'band_val', label: 'Band (brightness)' },
	{ id: 'band_pinwheel_sat', label: 'Pinwheel band (saturation)' },
	{ id: 'band_pinwheel_val', label: 'Pinwheel band (brightness)' },
	{ id: 'cycle_all', label: 'Cycle all' },
	{ id: 'cycle_up_down', label: 'Cycle up/down' },
	{ id: 'cycle_out_in', label: 'Cycle out/in' },
	{ id: 'cycle_pinwheel', label: 'Cycle pinwheel' },
	{ id: 'dual_beacon', label: 'Dual beacon' },
	{ id: 'rainbow_pinwheels', label: 'Rainbow pinwheels' },
	{ id: 'raindrops', label: 'Raindrops' },
	{ id: 'jellybean_raindrops', label: 'Jellybean raindrops' },
	{ id: 'hue_breathing', label: 'Hue breathing' },
	{ id: 'hue_pendulum', label: 'Hue pendulum' },
	{ id: 'hue_wave', label: 'Hue wave' },
	{ id: 'pixel_fractal', label: 'Pixel fractal' },
	{ id: 'pixel_flow', label: 'Pixel flow' },
	{ id: 'pixel_rain', label: 'Pixel rain' },
	{ id: 'solid_reactive_simple', label: 'Reactive (simple)' },
	{ id: 'solid_reactive', label: 'Reactive' },
	{ id: 'solid_reactive_multiwide', label: 'Reactive wide' },
	{ id: 'solid_reactive_multicross', label: 'Reactive cross' },
	{ id: 'solid_reactive_multinexus', label: 'Reactive nexus' },
	{ id: 'multisplash', label: 'Splash' },
	{ id: 'solid_multisplash', label: 'Solid splash' },
]

export function buildReport(bytes: number[]): Buffer {
	const report = Buffer.alloc(REPORT_LENGTH)
	bytes.slice(0, REPORT_LENGTH).forEach((b, i) => report.writeUInt8(b & 0xff, i))
	return report
}

export function buildOledLine(line: number, text: string, large = false): Buffer {
	const ascii = text.replace(/[^\x20-\x7e]/g, '?').slice(0, large ? OLED_LARGE_CHARS : OLED_LINE_CHARS)
	const lineByte = large ? line | OLED_LARGE_FLAG : line
	return buildReport([HostMessage.SetOledLine, lineByte, ...Array.from(ascii, (c) => c.charCodeAt(0))])
}
