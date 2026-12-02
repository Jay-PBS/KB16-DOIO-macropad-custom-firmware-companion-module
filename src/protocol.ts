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
 * Raw-HID usage page of the companion firmware (decided 30 November 2026).
 * VIA firmware uses 0xFF60; a different page means this module never claims a pad
 * running stock VIA firmware.
 */
export const KB16_USAGE_PAGE = 0xff4b
export const KB16_USAGE = 0x61

export const REPORT_LENGTH = 32
/** 2: SetOledLine's double-size flag (firmware 1.0). */
export const PROTOCOL_VERSION = 2

/** The module sends KeepAlive this often while a pad is open. */
export const KEEPALIVE_INTERVAL_MS = 1000
/** The firmware falls back to standalone after this long with no host message. */
export const HOST_TIMEOUT_MS = 3000

/** OLED text: 4 lines of 21 characters (128x32, 6x8 font). */
export const OLED_LINES = 4
export const OLED_LINE_CHARS = 21
/** OR'd into SetOledLine's line byte: draw at double size, across that row and the one below. */
export const OLED_LARGE_FLAG = 0x80
/** Characters per double-size line (12 px each). */
export const OLED_LARGE_CHARS = 10

/** Physical controls, as numbered by the firmware. */
export const KEY_COUNT = 16 // indices 0..15, row by row from top left
export const KNOB_COUNT = 3 // knob presses are reported as indices 16..18

/** Device to host. */
export enum DeviceMessage {
	/**
	 * [id, protocol version, firmware major, firmware minor]
	 * Sent when the device enters surface mode: after a host Hello, or after a KeepAlive
	 * while in standalone (it had timed out). The host then redraws everything.
	 */
	Hello = 0x01,
	/** [id, control index 0..18, pressed 0|1] */
	Key = 0x02,
	/** [id, knob 0..2, signed int8 steps (negative = left)] */
	Rotate = 0x03,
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
}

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
