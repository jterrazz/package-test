import { mock, mockDeep } from 'vitest-mock-extended';
import type { DeepMockProxy, MockProxy } from 'vitest-mock-extended';

import type { MockOfOptions } from './mock-of.js';

/** The page's `mockOf()`: a page runs under Vitest alone. */
export function mockOf<T extends object>(options: { deep: false }): MockProxy<T>;
export function mockOf<T extends object>(options?: MockOfOptions): DeepMockProxy<T>;
export function mockOf<T extends object>(options?: MockOfOptions): DeepMockProxy<T> | MockProxy<T> {
    return options?.deep === false ? mock<T>() : mockDeep<T>();
}
