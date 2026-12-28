import type { MatrixRow } from '../../chain/capability.js';
import type { ActionsOf, SetupsOf } from '../../chain/chain.js';
import type { Started } from '../../chain/config.js';
import { defineSpecification } from '../../chain/define-specification.js';
import { getCallerDir } from '../../chain/paths/caller.js';
import { stubBackend } from '../../stubs/delivery/other-process/stub-backend.adapter.js';
import { intercept } from '../../stubs/intercept/intercept.capability.js';
import type { MobileConfig, MobileSpecificationOptions } from './mobile.handle.js';
import { appiumApp } from './screen/appium-app.adapter.js';
import { open } from './screen/open.action.js';

const composition = {
    actions: [open],
    capabilities: [intercept],
    options: {
        app: { group: 'Constructor option', name: 'app', probe: 'app:' },
        appium: { group: 'Constructor option', name: 'appium', probe: 'appium:' },
        backend: { group: 'Constructor option', name: 'backend', probe: 'backend:' },
        device: { group: 'Constructor option', name: 'device', probe: 'device:' },
        root: { group: 'Constructor option', name: 'root', probe: 'root:' },
        services: { group: 'Constructor option', name: 'services', probe: 'services:' },
        timeouts: { group: 'Constructor option', name: 'timeouts', probe: 'timeouts:' },
    } satisfies Record<keyof MobileSpecificationOptions, MatrixRow>,
} as const;

/** The chain `specification.mobile()` hands out: the app runs on a device, its network the declared stub backend. */
export interface MobileSpecification
    extends ActionsOf<typeof composition>, SetupsOf<typeof composition, MobileSpecification> {}

export const mobileDefinition = defineSpecification<
    MobileSpecification,
    Started<MobileConfig, 'bundleId' | 'device'>
>()({
    ...composition,
    adapters: (config: Started<MobileConfig, 'bundleId' | 'device'>) => ({
        app: appiumApp(config),
        network: stubBackend(config.backend, 'mobile'),
    }),
    locate: getCallerDir,
});
