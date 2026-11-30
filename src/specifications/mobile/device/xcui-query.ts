import { refusal } from '../../../chain/refusals/refusal.js';
import { MAX_REPORTED_MATCHES, shortened } from '../../../visitor/matching/candidates.js';
import { asWritten } from '../../../visitor/targets/as-written.js';
import type { Target } from '../../../visitor/targets/target.js';
import type { Driver } from '../session/driver-session.js';
import type { MobileElementKind, MobileElementMatch } from './device.port.js';

export type ElementList = Awaited<ReturnType<Driver['$$']>>;

export type DriverElement = ElementList[number];

export type MatchScope = Driver | DriverElement;

function escapePredicate(value: string): string {
    return value.replaceAll('\\', String.raw`\\`).replaceAll("'", String.raw`\'`);
}

type PredicateParts = {
    contains: (attribute: string) => string;
    name: string;
    visible: string;
};

const PREDICATES: Record<MobileElementKind, (parts: PredicateParts) => string> = {
    button: ({ contains, visible }) =>
        `type == 'XCUIElementTypeButton' AND ${contains('label')} AND ${visible}`,
    field: ({ contains, visible }) =>
        `type IN {'XCUIElementTypeTextField','XCUIElementTypeSecureTextField'}` +
        ` AND (${contains('label')} OR ${contains('value')}) AND ${visible}`,
    testId: ({ name, visible }) => `name == '${name}' AND ${visible}`,
    text: ({ contains, visible }) =>
        `(${contains('label')} OR ${contains('value')}) AND ${visible}`,
};

// invariant: every kind a device does not declare, true for a landmark and false for a browser role, each refused under the boundary it crosses.
const IS_LANDMARK: Record<Exclude<Target['kind'], MobileElementKind>, boolean> = {
    alertdialog: false,
    banner: true,
    complementary: true,
    contentinfo: true,
    dialog: false,
    form: true,
    heading: false,
    link: false,
    listitem: false,
    main: true,
    navigation: true,
    option: false,
    region: true,
    row: false,
    search: true,
    status: false,
    table: false,
};

function isMobileKind(kind: Target['kind']): kind is MobileElementKind {
    return Object.hasOwn(PREDICATES, kind);
}

function browserOnly(target: Target, kind: keyof typeof IS_LANDMARK): Error {
    if (IS_LANDMARK[kind]) {
        return new Error(
            refusal('no-landmark-on-mobile', {
                fix: `scope with within(testId('...'), ...): any target works as the scope`,
                found: `${asWritten(target)}, a landmark: an iOS screen has no '${kind}' region`,
            }),
        );
    }
    return new Error(
        refusal({
            fix: 'name it by what the screen carries: button(), field(), content() or testId()',
            found: `${asWritten(target)}, a browser role: an iOS screen has no '${kind}' element`,
            read: 'docs/reference/visitor.md#the-per-specification-matrix',
            why: 'A word the mobile specification does not declare is refused at runtime, never approximated: XCUITest has no element type to compile it to.',
        }),
    );
}

/** Landmarks, browser roles and descriptions have no XCUITest analog: the boundary is refused, not approximated. */
export function compilePredicate(target: Target, options?: { anyVisibility?: boolean }): string {
    if (!isMobileKind(target.kind)) {
        throw browserOnly(target, target.kind);
    }
    if (target.description !== undefined) {
        throw new Error(
            refusal({
                fix: 'read what the screen shows with content(...), or name the element by its label',
                found: `described(${asWritten(target)}, ${JSON.stringify(target.description)}) on a device: an XCUITest element carries no accessible description`,
                read: 'docs/reference/visitor.md#the-per-specification-matrix',
                why: 'A modifier a surface cannot answer is refused at runtime, never ignored: dropped, it would let the verb pass on the bare target.',
            }),
        );
    }
    const name = escapePredicate(target.name ?? '');
    return PREDICATES[target.kind]({
        contains: (attribute) =>
            target.exact === false
                ? `${attribute} CONTAINS '${name}'`
                : `${attribute} == '${name}'`,
        name,
        visible: options?.anyVisibility === true ? '1 == 1' : 'visible == 1',
    });
}

/** `$$` answers a chainable typed as its array: the one await of it lives here. */
export async function matching(
    scope: MatchScope,
    target: Target,
    options?: { anyVisibility?: boolean },
): Promise<ElementList> {
    /* oxlint-disable typescript/await-thenable -- webdriverio's chainable is TYPED as the array it resolves to and is a promise at runtime: the await is what runs the query */
    /* oxlint-disable typescript/return-await -- same reason: the value returned is a promise, whatever its type says */
    return await scope.$$(`-ios predicate string:${compilePredicate(target, options)}`);
    /* oxlint-enable typescript/return-await */
    /* oxlint-enable typescript/await-thenable */
}

// outside: read by its shape, not as webdriverio's element: webdriverio 10 binds `getAttribute` to `this: Element`, which a picked member no longer satisfies.
async function captureMatch(element: {
    readonly getAttribute: (name: string) => Promise<null | string>;
}): Promise<MobileElementMatch> {
    const [type, label, value, identifier] = await Promise.all([
        element.getAttribute('type'),
        element.getAttribute('label'),
        element.getAttribute('value'),
        element.getAttribute('name'),
    ]);
    const shortLabel = label === null || label === '' ? undefined : shortened(label);
    return {
        // Stryker disable next-line Regex: an XCUITest type names itself once, at its start
        type: (type ?? 'Unknown').replace(/^XCUIElementType/u, ''),
        ...(shortLabel === undefined ? {} : { label: shortLabel }),
        ...(value === null || value === '' || value === label ? {} : { value }),
        ...(identifier === null || identifier === '' || identifier === label ? {} : { identifier }),
    };
}

export async function captureMatches(matches: ElementList): Promise<MobileElementMatch[]> {
    return await Promise.all(
        [...matches].slice(0, MAX_REPORTED_MATCHES).map(async (match) => await captureMatch(match)),
    );
}

/** invariant: actionability includes scroll-into-view: the next pass re-resolves the element as visible. */
export async function scrollToOffscreen(
    driver: Driver,
    scope: MatchScope,
    level: Target,
): Promise<void> {
    const offscreen = await matching(scope, level, { anyVisibility: true });
    const elementId = offscreen[0]?.elementId;
    if (elementId === undefined) {
        return;
    }
    try {
        // outside: `mobile: scroll`'s `toVisible` is for table and collection views: scroll the found element by id.
        await driver.executeScript('mobile: scrollToElement', [{ elementId }]);
    } catch {
        // invariant: not scrollable (or already settling); keep polling.
    }
}

const LABEL_WIDTH = 60;

// invariant: a long accessible name is the evidence that matters most, so it is shortened where it would have been dropped.
const labelShortened = (label: string): string =>
    label.length > LABEL_WIDTH ? `${label.slice(0, LABEL_WIDTH - 3)}...` : label;

/** The labels a page source shows, each at most 60 characters, for a timeout's evidence. */
export function onScreenLabels(source: string): string[] {
    return [
        ...new Set(
            [...source.matchAll(/label="(?<label>[^"]{2,})"/gu)].map(([, label]) =>
                labelShortened(String(label)),
            ),
        ),
    ].slice(0, 15);
}
