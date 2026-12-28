import type { MatrixRow } from '../../chain/capability.js';
import type { ActionsOf, SetupsOf } from '../../chain/chain.js';
import type { ChainConfig } from '../../chain/config.js';
import { defineSpecification } from '../../chain/define-specification.js';
import { clock } from '../../clock/clock.capability.js';
import { mswWorker } from '../../stubs/delivery/browser-page/msw-worker.adapter.js';
import { intercept } from '../../stubs/intercept/intercept.capability.js';
import type { ComponentOptions } from './component.project.js';
import { pageClock } from './page/page-clock.adapter.js';
import { afterThisTest, pageDirectory } from './page/page-runtime.js';
import type { PagePort } from './render/page.port.js';
import { render } from './render/render.action.js';
import { wrap } from './render/wrap.capability.js';
import { pageViewport } from './viewport/page-viewport.adapter.js';
import { viewport } from './viewport/viewport.capability.js';

const composition = {
    actions: [render],
    capabilities: [clock, intercept, viewport, wrap],
    options: {
        clock: { group: 'Constructor option', name: 'clock', probe: 'clock:' },
        locale: { group: 'Constructor option', name: 'locale', probe: 'locale:' },
        root: { group: 'Constructor option', name: 'root', probe: 'root:' },
        timezone: { group: 'Constructor option', name: 'timezone', probe: 'timezone:' },
        viewport: { group: 'Constructor option', name: 'viewport', probe: 'viewport:' },
        vite: { group: 'Constructor option', name: 'vite', probe: 'vite:' },
        wrap: { group: 'Constructor option', name: 'wrap', probe: 'wrap:' },
    } satisfies Record<keyof ComponentOptions, MatrixRow>,
} as const;

/** The chain a rendered unit is specified through; the one specification with no constructor, its shared setup the project's. */
export interface ComponentChain
    extends ActionsOf<typeof composition>, SetupsOf<typeof composition, ComponentChain> {}

// invariant: the browser entry supplies the page before interception begins. The Node catalogue only reads the composition.
interface ComponentConfig extends ChainConfig {
    readonly page: PagePort;
}

export const componentDefinition = defineSpecification<ComponentChain, ComponentConfig>()({
    ...composition,
    adapters: (config: ComponentConfig) => ({
        clock: pageClock,
        network: mswWorker(afterThisTest),
        page: config.page,
        viewport: pageViewport,
    }),
    locate: pageDirectory,
});
