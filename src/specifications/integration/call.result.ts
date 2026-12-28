import { BaseResult } from '../../expectations/result.js';
import type { BaseResultOptions } from '../../expectations/result.js';
import { JsonAccessor } from '../../expectations/text/json.js';
import { TextAccessor } from '../../expectations/text/text.js';

export type CallOutcome = {
    error: unknown;
    threw: boolean;
    value: unknown;
};

export type CallResultOptions = BaseResultOptions & {
    outcome: CallOutcome;
};

/** Exactly a string gives a `TextAccessor`, never a string a `JsonAccessor`, maybe a string the union. Built from `JSON.stringify`: a `Map` or `Date` arrives as its JSON. */
export type CallValue<Returned> = [Returned] extends [string]
    ? TextAccessor
    : [Extract<Returned, string>] extends [never]
      ? JsonAccessor<Returned>
      : JsonAccessor<Exclude<Returned, string>> | TextAccessor;

/** The result of an in-process call: `value` is what it returned, `error` what it threw. */
export class CallResult<Returned = unknown> extends BaseResult {
    private readonly outcome: CallOutcome;

    constructor(options: CallResultOptions) {
        super(options);
        this.outcome = options.outcome;
    }

    /** What the call threw, as text; empty when it returned. */
    get error(): TextAccessor {
        return new TextAccessor(describeError(this.outcome), 'error', this.testDir, {
            captures: this.captures,
        });
    }

    /** What the call returned; `null` as JSON when it threw. */
    get value(): CallValue<Returned> {
        return this.readValue();
    }

    // invariant: the conditional type describes the two representations of a returned value. A thrown call has a separate error and leaves JSON null.
    private readValue(): CallValue<Returned>;
    private readValue(): JsonAccessor | TextAccessor {
        const produced = this.outcome.threw ? null : this.outcome.value;
        const { captures, testDir } = this;
        if (typeof produced === 'string') {
            return new TextAccessor(produced, 'value', testDir, { captures });
        }
        // Stryker disable next-line StringLiteral: a JSON accessor names its stream only when its text is no JSON, and a stringified value always is
        return new JsonAccessor(JSON.stringify(produced ?? null), 'value', testDir, {
            captures,
            thrown: this.outcome.threw ? describeError(this.outcome) : undefined,
        });
    }
}

function describeError(outcome: CallOutcome): string {
    if (!outcome.threw) {
        return '';
    }
    const { error } = outcome;
    return error instanceof Error ? error.message : String(error);
}
