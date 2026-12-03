import type { SomeCompanionInputField } from '@companion-surface/base'
import { HostMessage, LIGHTING_EFFECTS, buildReport } from './protocol.js'

/**
 * The pad's lighting effect, set in its surface settings in Companion. Black keys show the effect;
 * keys with a colour show that colour. Off (the default) leaves black keys dark.
 */

/** Base colour for effects that use one: QMK hue (0..255) and saturation. */
const COLOURS: ReadonlyArray<{ id: string; label: string; hue: number; saturation: number }> = [
	{ id: 'red', label: 'Red', hue: 0, saturation: 255 },
	{ id: 'orange', label: 'Orange', hue: 21, saturation: 255 },
	{ id: 'yellow', label: 'Yellow', hue: 43, saturation: 255 },
	{ id: 'green', label: 'Green', hue: 85, saturation: 255 },
	{ id: 'cyan', label: 'Cyan', hue: 128, saturation: 255 },
	{ id: 'blue', label: 'Blue', hue: 170, saturation: 255 },
	{ id: 'purple', label: 'Purple', hue: 191, saturation: 255 },
	{ id: 'pink', label: 'Pink', hue: 234, saturation: 255 },
	{ id: 'white', label: 'White', hue: 0, saturation: 0 },
]

const DEFAULTS = { effect: 'off', speed: 50, colour: 'red', brightness: 50 }

const SHOWN_WHEN_ON = `$(options:lighting_effect) != 'off'`

export function createLightingConfigFields(): SomeCompanionInputField[] {
	return [
		{
			id: 'lighting_effect',
			type: 'dropdown',
			label: 'Lighting effect',
			description: 'Shown on keys whose button is black. Buttons with a colour show their own colour.',
			choices: LIGHTING_EFFECTS.map(({ id, label }) => ({ id, label })),
			default: DEFAULTS.effect,
		},
		{
			id: 'lighting_speed',
			type: 'number',
			label: 'Effect speed (%)',
			min: 0,
			max: 100,
			step: 1,
			default: DEFAULTS.speed,
			isVisibleExpression: SHOWN_WHEN_ON,
		},
		{
			id: 'lighting_colour',
			type: 'dropdown',
			label: 'Effect colour',
			tooltip: 'For effects with a base colour, such as Solid colour, Breathing and Raindrops',
			choices: COLOURS.map(({ id, label }) => ({ id, label })),
			default: DEFAULTS.colour,
			isVisibleExpression: SHOWN_WHEN_ON,
		},
		{
			id: 'lighting_brightness',
			type: 'number',
			label: 'Effect brightness (%)',
			tooltip: 'Separate from the button brightness',
			min: 0,
			max: 100,
			step: 1,
			default: DEFAULTS.brightness,
			isVisibleExpression: SHOWN_WHEN_ON,
		},
	]
}

export interface Lighting {
	effect: number
	speed: number
	hue: number
	saturation: number
	brightness: number
}

const percent = (value: unknown, fallback: number): number => {
	const n = Number(value)
	return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback
}

/** The pad's surface settings as SetLighting values. Unknown or missing values fall back to the defaults. */
export function parseLightingConfig(config: Record<string, unknown>): Lighting {
	const effect = LIGHTING_EFFECTS.findIndex(({ id }) => id === config.lighting_effect)
	const colour =
		COLOURS.find(({ id }) => id === config.lighting_colour) ?? COLOURS.find(({ id }) => id === DEFAULTS.colour)!
	return {
		effect: Math.max(0, effect),
		speed: Math.round((percent(config.lighting_speed, DEFAULTS.speed) * 255) / 100),
		hue: colour.hue,
		saturation: colour.saturation,
		brightness: percent(config.lighting_brightness, DEFAULTS.brightness),
	}
}

export const DEFAULT_LIGHTING: Lighting = parseLightingConfig({})

export function buildLightingReport(lighting: Lighting): Buffer {
	return buildReport([
		HostMessage.SetLighting,
		lighting.effect,
		lighting.speed,
		lighting.hue,
		lighting.saturation,
		lighting.brightness,
	])
}
