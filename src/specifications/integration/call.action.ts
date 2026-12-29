import { defineAction } from '../../chain/action.js';
import type { ChainSignature, SpecificationParams } from '../../chain/capability.js';
import { CallResult } from './call.result.js';
import type { CallOutcome } from './call.result.js';

type Needs = { services: Readonly<Record<string, unknown>> };

type Subject = (services: Needs['services']) => unknown;

type CallChain<P extends SpecificationParams> = {
    /** invariant: The module receives the started services and its result is the value of the call. */
    call: <T>(subject: (services: P['services']) => Promise<T> | T) => Promise<CallResult<T>>;
};

export interface CallSignature extends ChainSignature {
    readonly chain: CallChain<this['params']>;
}

/** A refusal is a reading, never a rejection: `result.error` carries it. */
export const call = defineAction<'call', [subject: Subject], CallResult, CallSignature, Needs>({
    accessors: [
        { group: 'Result accessor', name: '.value', probe: 'result.value' },
        { group: 'Result accessor', name: '.error', probe: 'result.error' },
        { group: 'Result accessor', member: 'table', name: '.table()', probe: 'result.table(' },
        { group: 'Result accessor', member: 'file', name: '.file()', probe: '.file(' },
        {
            group: 'Result accessor',
            member: 'directory',
            name: '.directory()',
            probe: '.directory(',
        },
    ],
    name: 'call',
    perform: async ([subject], _read, { services }, { config, testDir }) => {
        let outcome: CallOutcome;
        try {
            outcome = { error: null, threw: false, value: await subject(services) };
        } catch (error) {
            outcome = { error, threw: true, value: null };
        }
        return new CallResult({ config, outcome, testDir });
    },
    row: { group: 'Terminal action', name: '.call()', probe: '.call(' },
});
