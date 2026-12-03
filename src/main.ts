import type { DiscoveredSurfaceInfo, OpenSurfaceResult, SurfaceContext, SurfacePlugin } from '@companion-surface/base'
import HID from 'node-hid'
import { Kb16Wrapper } from './instance.js'
import { createLightingConfigFields } from './lighting.js'
import {
	KB16_PRODUCT,
	KB16_PRODUCT_ID,
	KB16_USAGE,
	KB16_USAGE_PAGE,
	KB16_USAGE_PAGE_LEGACY,
	KB16_VENDOR_ID,
} from './protocol.js'
import { createSurfaceSchema } from './surface-schema.js'

export interface Kb16Info {
	path: string
	/** Firmware 1.x: usage page 0xFF4B and protocol 2's device message ids. */
	legacy: boolean
}

/** Open pads, so destroy() can send each one Goodbye. */
const openPads = new Set<Kb16Wrapper>()

const Kb16Plugin: SurfacePlugin<Kb16Info> = {
	init: async (): Promise<void> => {
		// Nothing to do
	},
	destroy: async (): Promise<void> => {
		// The surface API asks plugins to close their surfaces here; a pad already closed is a no-op.
		await Promise.allSettled([...openPads].map(async (pad) => pad.close()))
	},

	checkSupportsHidDevice: (deviceInfo): DiscoveredSurfaceInfo<Kb16Info> | null => {
		if (
			deviceInfo.vendorId !== KB16_VENDOR_ID ||
			deviceInfo.productId !== KB16_PRODUCT_ID ||
			deviceInfo.usage !== KB16_USAGE
		) {
			return null
		}
		// Only the companion firmware's raw-HID interface. Firmware 2.0 shares VIA's page with KeebMonkey's stock
		// firmware, so a pad on that page must also carry the companion firmware's product name.
		const legacy = deviceInfo.usagePage === KB16_USAGE_PAGE_LEGACY
		const current = deviceInfo.usagePage === KB16_USAGE_PAGE && deviceInfo.product?.trim() === KB16_PRODUCT
		if (!legacy && !current) return null

		const serial = deviceInfo.serialNumber?.trim()
		return {
			surfaceId: `kb16:${serial || 'pad'}`,
			surfaceIdIsNotUnique: !serial,
			description: 'DOIO KB16',
			pluginInfo: { path: deviceInfo.path, legacy },
		}
	},

	openSurface: async (surfaceId: string, pluginInfo: Kb16Info, context: SurfaceContext): Promise<OpenSurfaceResult> => {
		const device = await HID.HIDAsync.open(pluginInfo.path)
		const pad = new Kb16Wrapper(surfaceId, device, context, pluginInfo.legacy, () => openPads.delete(pad))
		openPads.add(pad)

		return {
			surface: pad,
			registerProps: {
				brightness: true,
				surfaceLayout: createSurfaceSchema(),
				pincodeMap: null,
				configFields: createLightingConfigFields(),
				location: null,
			},
		}
	},
}
export default Kb16Plugin
