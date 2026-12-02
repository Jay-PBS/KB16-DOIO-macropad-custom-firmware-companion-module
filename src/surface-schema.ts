import type { SurfaceSchemaLayoutDefinition } from '@companion-surface/base'
import { createControlId, KEY_COLUMNS, KEY_ROWS, KNOB_POSITIONS } from './util.js'

export function createSurfaceSchema(): SurfaceSchemaLayoutDefinition {
	const surfaceLayout: SurfaceSchemaLayoutDefinition = {
		stylePresets: {
			default: { colors: 'hex', text: true },
			knob: { text: true },
		},
		controls: {},
	}

	for (let row = 0; row < KEY_ROWS; row++) {
		for (let column = 0; column < KEY_COLUMNS; column++) {
			surfaceLayout.controls[createControlId(row, column)] = { row, column }
		}
	}

	for (const { row, column } of KNOB_POSITIONS) {
		surfaceLayout.controls[createControlId(row, column)] = { row, column, stylePreset: 'knob' }
	}

	return surfaceLayout
}
