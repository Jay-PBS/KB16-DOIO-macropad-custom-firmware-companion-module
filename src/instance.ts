import {
	type CardGenerator,
	type ModuleLogger,
	type RgbColor,
	type SurfaceContext,
	type SurfaceDrawProps,
	type SurfaceInstance,
	createModuleLogger,
	parseColor,
} from '@companion-surface/base'
import type { HIDAsync } from 'node-hid'
import {
	DeviceMessage,
	HostMessage,
	KEEPALIVE_INTERVAL_MS,
	KEY_COUNT,
	LEGACY_DEVICE_MESSAGES,
	PROTOCOL_VERSION,
	PROTOCOL_VERSION_LEGACY,
	buildOledLine,
	buildReport,
} from './protocol.js'
import { DEFAULT_LIGHTING, type Lighting, buildLightingReport, parseLightingConfig } from './lighting.js'
import { controlIdForIndex, controlIdForKnob, keyIndexForControlId } from './util.js'

/** Gap between HID writes, so a full redraw doesn't flood the pad's raw-HID buffer. */
const WRITE_GAP_MS = 4

/** OLED layout: the page number at double size (rows 0 and 1), the last-pressed label on row 2. */
const OLED_PAGE_LINE = 0
const OLED_LABEL_LINE = 2
/** Shown at normal size, which every firmware version can draw. */
const FIRMWARE_MISMATCH_TEXT = 'Update firmware'

const BLACK: RgbColor = { r: 0, g: 0, b: 0 }
const sleep = async (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

interface OledLine {
	text: string
	large: boolean
}

/**
 * One connected KB16 running the companion firmware.
 *
 * All writes go through a queue keyed by what they set (one LED, one OLED line, ...), so a
 * newer write replaces an older one still waiting, and writes are spaced by WRITE_GAP_MS.
 */
export class Kb16Wrapper implements SurfaceInstance {
	readonly #logger: ModuleLogger
	readonly #device: HIDAsync
	readonly #surfaceId: string
	readonly #context: SurfaceContext
	readonly #onClosed: (() => void) | undefined
	/** Firmware 1.x (usage page 0xFF4B): protocol 2's device message ids. */
	readonly #legacy: boolean

	/** Last colour per key, to redraw after the pad re-enters surface mode. */
	readonly #colours: RgbColor[] = Array.from({ length: KEY_COUNT }, () => BLACK)
	/** Last text per control id (keys and knobs), for the OLED's last-pressed line. */
	readonly #texts = new Map<string, string>()
	/** Last OLED content per line, to redraw after the pad re-enters surface mode. */
	readonly #oled = new Map<number, OledLine>()
	#brightness = 100
	/** The lighting effect from the pad's surface settings, shown on black keys. */
	#lighting: Lighting = DEFAULT_LIGHTING
	#page: number | undefined
	/** The pad's firmware speaks a different protocol version: it needs reflashing. */
	#firmwareMismatch = false

	readonly #pending = new Map<string, () => Buffer>()
	#draining: Promise<void> | null = null
	#keepAlive: NodeJS.Timeout | null = null
	#closing = false
	#closed: Promise<void> | null = null
	/** The device reported an error (e.g. unplugged), so its handle is dead. */
	#failed = false

	public get surfaceId(): string {
		return this.#surfaceId
	}
	public get productName(): string {
		return 'DOIO KB16'
	}

	public constructor(
		surfaceId: string,
		device: HIDAsync,
		context: SurfaceContext,
		legacy = false,
		onClosed?: () => void,
	) {
		this.#logger = createModuleLogger(`KB16/${surfaceId}`)
		this.#device = device
		this.#surfaceId = surfaceId
		this.#context = context
		this.#onClosed = onClosed
		this.#legacy = legacy

		this.#device.on('error', (e) => {
			this.#failed = true
			if (!this.#closing) context.disconnect(e instanceof Error ? e : new Error(String(e)))
		})
		this.#device.on('data', (data: Buffer) => this.#onData(data))
	}

	async init(): Promise<void> {
		this.#enqueue('hello', () =>
			buildReport([HostMessage.Hello, this.#legacy ? PROTOCOL_VERSION_LEGACY : PROTOCOL_VERSION]),
		)
		this.#keepAlive = setInterval(
			() => this.#enqueue('keepalive', () => buildReport([HostMessage.KeepAlive])),
			KEEPALIVE_INTERVAL_MS,
		)
		await this.blank()
	}

	/** Safe to call more than once: Companion and the plugin's destroy() may both close a pad. */
	async close(): Promise<void> {
		this.#closed ??= this.#close()
		return this.#closed
	}

	async #close(): Promise<void> {
		this.#closing = true
		if (this.#keepAlive) clearInterval(this.#keepAlive)
		this.#keepAlive = null
		this.#pending.clear()
		await this.#draining
		// After a device error (e.g. unplugged) the handle is dead: skip Goodbye rather than log a failed write.
		if (!this.#failed) await this.#write(buildReport([HostMessage.Goodbye]))
		try {
			await this.#device.close()
		} catch (e) {
			this.#logger.debug(`close failed: ${e}`)
		} finally {
			this.#onClosed?.()
		}
	}

	/** Companion calls this just before ready(), and again whenever the pad's settings change. */
	async updateConfig(config: Record<string, unknown>): Promise<void> {
		this.#lighting = parseLightingConfig(config)
		this.#sendLighting()
	}

	async ready(): Promise<void> {}

	async setBrightness(percent: number): Promise<void> {
		this.#brightness = Math.max(0, Math.min(100, Math.round(percent)))
		this.#enqueue('brightness', () => buildReport([HostMessage.SetBrightness, this.#brightness]))
	}

	async blank(): Promise<void> {
		this.#colours.fill(BLACK)
		this.#texts.clear()
		this.#page = undefined
		this.#oled.clear()
		// Blank supersedes any key colour or OLED line still waiting.
		this.#pending.forEach((_fn, key) => {
			if (key.startsWith('key:') || key.startsWith('oled:')) this.#pending.delete(key)
		})
		this.#enqueue('blank', () => buildReport([HostMessage.Blank]))
	}

	async draw(_signal: AbortSignal, drawProps: SurfaceDrawProps): Promise<void> {
		if (drawProps.pageNumber !== undefined && drawProps.pageNumber !== this.#page) {
			this.#changePage(drawProps.pageNumber)
		}

		this.#texts.set(drawProps.controlId, drawProps.text ?? '')

		const key = keyIndexForControlId(drawProps.controlId)
		if (key === null) return // knobs have no LED

		this.#setKeyColour(key, drawProps.color ? parseColor(drawProps.color) : BLACK)
	}

	async showStatus(_signal: AbortSignal, _cardGenerator: CardGenerator, statusMessage: string): Promise<void> {
		// The next draw puts the page number back.
		this.#page = undefined
		this.#setOledLine(OLED_PAGE_LINE, statusMessage)
		this.#setOledLine(OLED_LABEL_LINE, '')
	}

	// ---------------------------------------------------------------- input

	#onData(data: Buffer): void {
		if (this.#closing) return
		// Anything else on the interface (VIA's replies, when usevia.app is open too) is ignored.
		const message = this.#legacy ? LEGACY_DEVICE_MESSAGES[data[0]] : (data[0] as DeviceMessage)
		switch (message) {
			case DeviceMessage.Hello: {
				// The pad has (re-)entered surface mode, e.g. after timing out: restore everything.
				const protocol = data[1]
				this.#logger.info(`firmware ${data[2]}.${data[3]}, protocol ${protocol}`)
				const expected = this.#legacy ? PROTOCOL_VERSION_LEGACY : PROTOCOL_VERSION
				this.#firmwareMismatch = protocol !== expected
				if (this.#firmwareMismatch) {
					this.#logger.warn(
						`the pad's firmware speaks protocol ${protocol}, but this module needs ${expected}: flash the matching firmware`,
					)
				}
				this.#redrawAll()
				break
			}
			case DeviceMessage.Key: {
				const index = data[1]
				const pressed = data[2] !== 0
				const controlId = controlIdForIndex(index)
				if (!controlId) break
				if (pressed) {
					this.#showPressed(controlId)
					this.#context.keyDownById(controlId)
				} else {
					this.#context.keyUpById(controlId)
				}
				break
			}
			case DeviceMessage.Rotate: {
				const controlId = controlIdForKnob(data[1])
				const steps = data.readInt8(2)
				if (!controlId || steps === 0) break
				for (let i = 0; i < Math.abs(steps); i++) {
					if (steps > 0) this.#context.rotateRightById(controlId)
					else this.#context.rotateLeftById(controlId)
				}
				break
			}
		}
	}

	// ---------------------------------------------------------------- display state

	#changePage(page: number): void {
		this.#page = page
		this.#setOledLine(OLED_PAGE_LINE, `Page ${page}`, true)
		this.#setOledLine(OLED_LABEL_LINE, '')
		// Companion may not redraw empty buttons on a page change: clear every key first.
		// A draw for the new page replaces the clear while it is still queued.
		this.#texts.clear()
		for (let key = 0; key < KEY_COUNT; key++) this.#setKeyColour(key, BLACK)
	}

	/** OLED label line: the text of the button just pressed. */
	#showPressed(controlId: string): void {
		const label = (this.#texts.get(controlId) ?? '').replace(/\s+/g, ' ').trim()
		this.#setOledLine(OLED_LABEL_LINE, label)
	}

	#setKeyColour(key: number, colour: RgbColor): void {
		this.#colours[key] = colour
		this.#enqueue(`key:${key}`, () => buildReport([HostMessage.SetKeyColour, key, colour.r, colour.g, colour.b]))
	}

	#setOledLine(line: number, text: string, large = false): void {
		// With mismatched firmware the page line warns instead; other lines carry on.
		if (line === OLED_PAGE_LINE && this.#firmwareMismatch) {
			text = FIRMWARE_MISMATCH_TEXT
			large = false
		}
		this.#oled.set(line, { text, large })
		this.#enqueue(`oled:${line}`, () => buildOledLine(line, text, large))
	}

	#sendLighting(): void {
		this.#enqueue('lighting', () => buildLightingReport(this.#lighting))
	}

	#redrawAll(): void {
		this.#enqueue('brightness', () => buildReport([HostMessage.SetBrightness, this.#brightness]))
		// The pad starts every surface session with lighting off.
		this.#sendLighting()
		this.#colours.forEach((colour, key) => this.#setKeyColour(key, colour))
		if (this.#firmwareMismatch) this.#setOledLine(OLED_PAGE_LINE, '')
		this.#oled.forEach(({ text, large }, line) => this.#setOledLine(line, text, large))
	}

	// ---------------------------------------------------------------- wire

	#enqueue(key: string, build: () => Buffer): void {
		if (this.#closing) return
		this.#pending.set(key, build)
		this.#startDrain()
	}

	#startDrain(): void {
		this.#draining ??= this.#drain().finally(() => {
			this.#draining = null
			// A write queued after the drain's last check but before this ran would otherwise wait for the next enqueue.
			if (this.#pending.size && !this.#closing) this.#startDrain()
		})
	}

	async #drain(): Promise<void> {
		while (this.#pending.size && !this.#closing) {
			const [key, build] = this.#pending.entries().next().value as [string, () => Buffer]
			this.#pending.delete(key)
			await this.#write(build())
			await sleep(WRITE_GAP_MS)
		}
	}

	async #write(report: Buffer): Promise<void> {
		try {
			// hidapi needs a leading report-id byte (0 for this device) on every OS, not just Windows.
			await this.#device.write(Buffer.concat([Buffer.from([0]), report]))
		} catch (e) {
			this.#logger.error(`write failed: ${e}`)
		}
	}
}
