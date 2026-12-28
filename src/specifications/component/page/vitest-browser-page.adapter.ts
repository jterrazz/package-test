import type { PagePort } from '../render/page.port.js';
import type { ComponentUi } from '../render/scenario.js';
import { afterThisTest, projectWrapper } from './page-runtime.js';
import { ariaTree, componentVerbs, mountDom, mountReact } from './vitest-browser-dom.js';

export const vitestBrowserPage: PagePort = {
    afterThisTest,
    ariaTree,
    mountDom: async (mount) => mountDom(mount),
    mountReact,
    projectWrapper: () => projectWrapper<ComponentUi>(),
    visitor: async (surface) => componentVerbs(surface),
};
