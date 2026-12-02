import { KEY_COUNT } from './protocol.js'

export const KEY_ROWS = 4
export const KEY_COLUMNS = 4

/**
 * Where each knob sits on Companion's grid (row/column), indexed by knob 0..2
 * (firmware encoder and knob-press index 16 + n): 0 = top left, 1 = top right, 2 = large lower knob.
 * Placed in row 4, below the keys, so they use a spare row of the page (1 December 2026).
 * The grid is frozen (2 December 2026): moving a control orphans the buttons users have set up on it.
 * Before 1.2.0 they followed the physical layout at 0/4, 0/5 and 2/5. See docs/hardware.md.
 */
export const KNOB_POSITIONS: ReadonlyArray<{ row: number; column: number }> = [
	{ row: 4, column: 5 },
	{ row: 4, column: 6 },
	{ row: 4, column: 7 },
]

export function createControlId(row: number, column: number): string {
	return `${row}/${column}`
}

export function parseControlId(controlId: string): { row: number; column: number } {
	const [rowStr, columnStr] = controlId.split('/')
	return { row: parseInt(rowStr, 10), column: parseInt(columnStr, 10) }
}

/** Firmware control index (keys 0..15, knob presses 16..18) to Companion control id. */
export function controlIdForIndex(index: number): string | null {
	if (index < KEY_COUNT) return createControlId(Math.floor(index / KEY_COLUMNS), index % KEY_COLUMNS)
	const knob = KNOB_POSITIONS[index - KEY_COUNT]
	return knob ? createControlId(knob.row, knob.column) : null
}

export function controlIdForKnob(knob: number): string | null {
	const pos = KNOB_POSITIONS[knob]
	return pos ? createControlId(pos.row, pos.column) : null
}

/** Companion control id to key index, or null for knobs (which have no LED). */
export function keyIndexForControlId(controlId: string): number | null {
	const { row, column } = parseControlId(controlId)
	if (row < KEY_ROWS && column < KEY_COLUMNS) return row * KEY_COLUMNS + column
	return null
}
