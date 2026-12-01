import { isRecord } from '../../../lint/kit/project/json-shape.js';

/** The member `name` of a loaded module, or `undefined` when what was loaded is no module. */
export function memberOf(loaded: unknown, name: string): unknown {
    return isRecord(loaded) ? loaded[name] : undefined;
}

/** Whether a loaded module carries a function at each of `names`, the members its reader takes off it. */
export function carriesFunctions<Module>(
    loaded: unknown,
    names: readonly [keyof Module & string, ...(keyof Module & string)[]],
): loaded is Module {
    return isRecord(loaded) && names.every((name) => typeof loaded[name] === 'function');
}
