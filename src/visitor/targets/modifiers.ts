import { refusal } from '../../chain/refusals/refusal.js';
import { asWritten } from './as-written.js';
import type { Target } from './target.js';

/** Where the keyboard is: `see(focused(button('Open')))`. */
export const focused = (target: Target): Target => ({ ...target, focused: true });

/** The element refuses input: `see(disabled(button('Delete')))`. */
export const disabled = (target: Target): Target => ({ ...target, disabled: true });

/** The other direction of {@link disabled}: the element takes input. */
export const enabled = (target: Target): Target => ({ ...target, disabled: false });

/** The option the field is on: `see(selected(option('LinkedIn')))`. */
export const selected = (target: Target): Target => ({ ...target, selected: true });

// invariant: a verb waits for one reading, so a target carrying both would have one dropped.
function oneReading(target: Target): Target {
    if (target.value !== undefined && target.description !== undefined) {
        throw new Error(
            refusal({
                fix: 'write two verbs, one reading each: see(valued(...)) and see(described(...))',
                found: `${asWritten(target)} states both a value and a description`,
                read: 'docs/reference/visitor.md#modifiers',
                why: 'A target states one reading: a verb waits for one condition, and would drop the other.',
            }),
        );
    }
    return target;
}

/** What the field holds, read from its live value: `see(valued(field('Title'), '...'))`. */
export const valued = (target: Target, value: string): Target => oneReading({ ...target, value });

/** What the element is described as, whole, read from what its `aria-describedby` points at: `see(described(alertdialog('Delete?'), '...'))`. */
export const described = (target: Target, description: string): Target =>
    oneReading({ ...target, description });
