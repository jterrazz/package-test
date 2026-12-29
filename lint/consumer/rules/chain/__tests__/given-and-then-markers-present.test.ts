import { ruleTester } from '@jterrazz/test';

import { givenAndThenMarkersPresent } from '../given-and-then-markers-present.js';

ruleTester().run('given-and-then-markers-present', givenAndThenMarkersPresent, {
    invalid: [
        {
            name: 'Named test options do not hide the callback behind them.',
            code: `const options = { timeout: 500 };
                function save() {
                    // Given - the editor submits an article
                    expect(read().title).toBe('March');
                }
                test('save', options, save);`,
            errors: [{ column: 16, line: 6, messageId: 'missing' }],
        },
        {
            name: 'An overload signature before the implementation does not hide a missing outcome.',
            filename: '/repo/src/__tests__/article.test.ts',
            code: `function load(title: string): void;
                function load(title: string) {
                    // Given - a saved post
                    expect(read().title).toBe(title);
                }
                test.each(['June'])('read %s', load);`,
            errors: [{ column: 16, line: 6, messageId: 'missing' }],
        },
        {
            name: 'A function declared after its registration still needs an outcome.',
            code: `test('save', save);
                function save() {
                    // Given - a saved post
                    expect(load().title).toBe('March');
                }`,
            errors: [{ column: 0, line: 1, messageId: 'missing' }],
        },
        {
            name: 'A const arrow in a table states its own outcome above the check.',
            code: `const save = (title) => {
                    // Given - an existing post
                    expect(load().title).toBe(title);
                    // Then - the title is restored
                };
                test.each(['March'])('save %s', save, 200);`,
            errors: [{ column: 16, line: 6, messageId: 'lateThen' }],
        },
        {
            name: 'A named function expression behind the test options is a callback.',
            code: `const save = function saving() {
                    // Then - the saved title is visible
                    expect(load().title).toBe('March');
                };
                it('save', { timeout: 500 }, save);`,
            errors: [{ column: 16, line: 5, messageId: 'missing' }],
        },
        {
            name: 'A callback declared in the suite shadows the module function.',
            code: `function load() {
                    // Given - a file
                    // Then - its title
                }
                describe('archive', () => {
                    const load = () => { expect(saved.title).toBe('March'); };
                    test('load', load);
                });`,
            errors: [
                { column: 20, line: 7, messageId: 'missing' },
                { column: 20, line: 7, messageId: 'missing' },
            ],
        },
        {
            name: 'Every assertion precedes the outcome the reader was promised.',
            code: `test("x", () => {
                // Given - a saved edit
                expect.soft(title).toBe('March');
                // Then - the edited title is visible
                cleanup();
            });`,
            errors: [{ column: 0, line: 1, messageId: 'lateThen' }],
        },
        {
            name: 'A trailing marker on the last assertion has no outcome below it.',
            code: `test("x", () => {
                // Given - a saved edit
                expect(title).toBe('March')// Then - the edited title is visible
            });`,
            errors: [{ column: 0, line: 1, messageId: 'lateThen' }],
        },
        {
            name: 'A table with all assertions before the first outcome.',
            code: `test.each(['June'])("x", (value) => {
                // Given - a saved edit
                expect(title).toBe(value);
                // Then - the edited title is visible
            });`,
            errors: [{ column: 0, line: 1, messageId: 'lateThen' }],
        },
        {
            name: 'An empty marker describes neither the starting condition nor the outcome.',
            code: `test("x", () => {
                // Given -
                // When -
                // Then -
            });`,
            errors: [
                { column: 16, line: 2, messageId: 'empty' },
                { column: 16, line: 3, messageId: 'empty' },
                { column: 16, line: 4, messageId: 'empty' },
            ],
        },
        {
            name: 'A new setup after an outcome starts a different scenario.',
            code: `test("x", () => {
                // Given - one account
                // Then - one owner
                // Given - another account
            });`,
            errors: [{ column: 0, line: 1, messageId: 'givenAfterThen' }],
        },
        {
            name: 'Missing Given.',
            code: `test("x", () => {
                // Then - it works
            });`,
            errors: [
                {
                    column: 0,
                    line: 1,
                    message: /^found: the test has no `\/\/ Given -` marker · /u,
                },
            ],
        },
        {
            name: 'Missing Then.',
            code: `test("x", () => {
                // Given - a thing
            });`,
            errors: [
                { column: 0, line: 1, message: /^found: the test has no `\/\/ Then -` marker · /u },
            ],
        },
        {
            name: 'Missing both.',
            code: 'test("x", () => {});',
            errors: [
                { column: 0, line: 1, messageId: 'missing' },
                { column: 0, line: 1, messageId: 'missing' },
            ],
        },
        {
            name: 'A table narrated nowhere — neither on the table nor in the callback.',
            code: `test.each([{ a: 1 }])("x $a", ({ a }) => {
                expect(a).toBe(1);
            });`,
            errors: [
                { column: 0, line: 1, messageId: 'missing' },
                { column: 0, line: 1, messageId: 'missing' },
            ],
        },
        {
            name: 'Given after Then — narrative order violated.',
            code: `test("x", () => {
                // Then - it works
                // Given - a thing
            });`,
            errors: [{ column: 0, line: 1, messageId: 'givenAfterThen' }],
        },
        {
            name: 'Wrapper form still enforced.',
            code: `test.skipIf(cond)("x", () => {
                // Given - a thing
            });`,
            errors: [{ column: 0, line: 1, messageId: 'missing' }],
        },
    ],
    valid: [
        {
            name: 'An ambient declaration describes an external body.',
            filename: '/repo/src/__tests__/article.test.ts',
            code: `declare function read(): void;
                test('read', read);`,
        },
        {
            name: 'A reassigned function declaration has no stable body.',
            code: `function save() { expect(read()).toBe(0); }
                save = other;
                test('save', save);`,
        },
        {
            name: 'A named option, callback and timeout in one registration.',
            code: `const options = { timeout: 10 };
                const saved = () => {
                    // Given - the editor submits an article
                    // Then - it appears in the feed
                    expect(feed()).toEqual(['March']);
                };
                test('saved', options, saved);`,
        },
        {
            name: 'A table with a separate callback follows the story in that function.',
            code: `function save(title) {
                    // Given - a saved post
                    saveTitle(title);
                    // Then - it survives reopening
                    expect(reopen().title).toBe(title);
                }
                test.each(['March'])('save %s', save);`,
        },
        {
            name: 'A const function can be registered inside a suite.',
            code: `const load = () => {
                    // Given - a saved post
                    // Then - the stored value is visible
                    expect(read()).toBe('March');
                };
                describe('archive', () => { test('load', load); });`,
        },
        {
            name: 'An imported, unresolved or computed callback has no local body to read.',
            code: `import { imported } from './elsewhere';
                test('load', imported);
                test('remote', unknown);
                const produced = factory();
                it('factory', produced);
                test('object', suite.load);`,
        },
        {
            name: 'A mutable callback can be reassigned before registration.',
            code: `let save = () => { expect(read()).toBe(0); };
                save = next;
                test('save', save);`,
        },
        {
            name: 'Parameters and constants that shadow a callback never borrow the outer body.',
            code: `function retry() { expect(read()).toBe(0); }
                function register(retry) { test('retry', retry); }
                const title = () => 'read';
                test(title, external);`,
        },
        {
            name: 'Both present.',
            code: `test("x", () => {
                // Given - a thing
                // Then - it works
            });`,
        },
        {
            name: 'When is optional.',
            code: `test("x", () => {
                // Given - a thing
                // When - the action runs
                // Then - it works
            });`,
        },
        {
            name: 'Wrapper form (skipIf) with both markers.',
            code: `test.skipIf(cond)("x", () => {
                // Given - a thing
                // Then - it works
            });`,
        },
        {
            name: 'Not a test call — untouched.',
            code: `helper("x", () => {
                doThing();
            });`,
        },
        {
            name: 'A table narrated ONCE, on the table — the form the Module tests page shows.',
            code: `test.each([
                { expected: "fresh", label: "a fresher post of equal score" },
            ])(
                // Given - $label
                // Then - it leads the ranking
                "ranks $label first",
                ({ expected }) => {
                    expect(rank(posts)[0].id).toBe(expected);
                },
            );`,
        },
        {
            name: 'A table narrated inside the callback is still narrated.',
            code: `test.each([{ a: 1 }])("x $a", ({ a }) => {
                // Given - a row
                // Then - it holds
                expect(a).toBe(1);
            });`,
        },
        {
            name: 'Correct order with an assertion under Then.',
            code: `test("x", () => {
                // Given - a thing
                // Then - it works
                expect(a).toBe(b);
            });`,
        },
        {
            name: 'Setup-phase assertion before Then is allowed (precondition check).',
            code: `test("x", () => {
                // Given - a seeded precondition
                expect(precondition).toBe(true);
                // Then - the action holds
                expect(a).toBe(b);
            });`,
        },
    ],
});
