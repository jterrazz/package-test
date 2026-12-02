import { ruleTester } from '@jterrazz/test';

import { checkoutUnder } from '../../../../__tests__/package-tree.fixtures.js';
import { noModuleMock } from '../no-module-mock.js';

const SRC_TEST = '/repo/src/specification/matching/match.test.ts';
const SPEC = '/repo/specs/cli/exec/exec.spec.ts';

const DOUBLES = '`mockOf<Port>()`, `vi.fn()`, `vi.spyOn`';

const UNDER_MOCKS = checkoutUnder('__mocks__', ['src']);

const STORAGE = {
    module: '@react-native-async-storage/async-storage',
    reason: 'a native module no consumer can inject',
};

ruleTester().run('no-module-mock', noModuleMock, {
    invalid: [
        {
            name: 'A double of a module named by no literal is refused.',
            code: 'vi.mock(target);',
            errors: [{ column: 0, line: 1, messageId: 'viMock' }],
            filename: SRC_TEST,
        },
        {
            name: "A data asset a banned folder holds is the folder's finding alone: only a module test imports one wrongly.",
            code: 'import data from "./payload.json";',
            errors: [{ column: 0, line: 1, messageId: 'bannedDir' }],
            filename: '/repo/src/specification/__mocks__/data.ts',
        },
        {
            name: 'Module mocking is banned under src/.',
            code: 'vi.mock("../../../rules/mocks/match.js");',
            errors: [{ column: 0, line: 1, messageId: 'viMock' }],
            filename: SRC_TEST,
        },
        {
            code: 'vi.doMock("./match.js");',
            errors: [{ column: 0, line: 1, messageId: 'viMock' }],
            filename: SRC_TEST,
        },
        {
            name: 'The module doubles of jest and of bun:test are the same double under another name.',
            code: 'jest.mock("./match.js");\njest.doMock("./match.js");\nmock.module("./match.js", () => ({}));',
            errors: [
                {
                    column: 0,
                    data: { call: 'jest.mock', doubles: DOUBLES },
                    line: 1,
                    messageId: 'viMock',
                },
                {
                    column: 0,
                    data: { call: 'jest.doMock', doubles: DOUBLES },
                    line: 2,
                    messageId: 'viMock',
                },
                {
                    column: 0,
                    data: { call: 'mock.module', doubles: DOUBLES },
                    line: 3,
                    messageId: 'viMock',
                },
            ],
            filename: SRC_TEST,
        },
        {
            name: 'On the vitest runner the doubles named are mockOf, vi.fn and vi.spyOn.',
            code: 'vi.mock("./match.js");',
            errors: [
                {
                    column: 0,
                    data: { call: 'vi.mock', doubles: DOUBLES },
                    line: 1,
                    messageId: 'viMock',
                },
            ],
            filename: SRC_TEST,
            settings: { jterrazz: { runner: 'vitest' } },
        },
        {
            name: 'On the bun runner mockOf is not named, since it refuses there: vi.fn and vi.spyOn alone.',
            code: 'vi.mock("./match.js");',
            errors: [
                {
                    column: 0,
                    data: { call: 'vi.mock', doubles: '`vi.fn()`, `vi.spyOn`' },
                    line: 1,
                    messageId: 'viMock',
                },
            ],
            filename: SRC_TEST,
            settings: { jterrazz: { runner: 'bun' } },
        },
        {
            name: 'A banned folder names vi.fn alone on bun.',
            code: 'export {};',
            errors: [
                {
                    column: 0,
                    data: { dir: '__mocks__', inline: '`vi.fn()`' },
                    line: 1,
                    messageId: 'bannedDir',
                },
            ],
            filename: '/repo/src/specification/__mocks__/match.ts',
            settings: { jterrazz: { runner: 'bun' } },
        },
        {
            name: 'Data assets are code, not files.',
            code: 'import data from "./payload.json";',
            errors: [{ column: 17, line: 1, messageId: 'assetImport' }],
            filename: SRC_TEST,
        },
        {
            code: 'import sql from "./seed.sql";',
            errors: [{ column: 16, line: 1, messageId: 'assetImport' }],
            filename: SRC_TEST,
        },
        {
            code: 'import config from "./compose.test.yaml";',
            errors: [{ column: 19, line: 1, messageId: 'assetImport' }],
            filename: SRC_TEST,
        },
        {
            name: 'A JSON import with no attribute, or with an attribute that is not json, is still a data asset.',
            code: [
                'import one from "./one.json" with { type: "css" };',
                'import two from "./two.json" with { kind: "json" };',
                'import three from "./three.sql" with { type: "json" };',
            ].join('\n'),
            errors: [
                { column: 16, line: 1, messageId: 'assetImport' },
                { column: 16, line: 2, messageId: 'assetImport' },
                { column: 18, line: 3, messageId: 'assetImport' },
            ],
            filename: SRC_TEST,
        },
        {
            name: 'A bundler suffix does not launder a data asset.',
            code: 'import raw from "./payload.json?raw";',
            errors: [{ column: 16, line: 1, messageId: 'assetImport' }],
            filename: SRC_TEST,
        },
        {
            name: 'A spec under specs/ is a test too: module mocking is banned there as well — the reach is every test file, not the src/ tree.',
            code: 'vi.mock("../../../rules/mocks/x.js");',
            errors: [{ column: 0, line: 1, messageId: 'viMock' }],
            filename: SPEC,
        },
        {
            name: 'The dynamic-import spelling is the same double, and an allow-list that does not name it does not clear it.',
            code: 'vi.mock(import("./match.js"), () => ({}));',
            errors: [{ column: 0, line: 1, messageId: 'viMock' }],
            filename: SRC_TEST,
        },
        {
            code: 'vi.mock(import("expo-secure-store"), () => ({}));',
            errors: [{ column: 0, line: 1, messageId: 'viMock' }],
            filename: SRC_TEST,
            options: [{ modules: [STORAGE] }],
        },
        {
            code: 'vi.mock("@react-native-async-storage/async-storage", () => ({}));',
            errors: [{ column: 0, line: 1, messageId: 'unreasoned' }],
            filename: SRC_TEST,
            options: [{ modules: [{ ...STORAGE, reason: ' ' }] }],
        },
        {
            code: 'vi.mock(import("@react-native-async-storage/async-storage"), () => ({}));',
            errors: [{ column: 0, line: 1, messageId: 'unreasoned' }],
            filename: SRC_TEST,
            options: [{ modules: [STORAGE.module] }],
        },
        {
            name: 'Banned directories name mockOf on vitest.',
            code: 'export {};',
            errors: [
                {
                    column: 0,
                    data: { dir: '__mocks__', inline: '`mockOf<Port>()`' },
                    line: 1,
                    messageId: 'bannedDir',
                },
            ],
            filename: '/repo/src/specification/__mocks__/match.ts',
        },
    ],
    valid: [
        {
            name: 'A JSON file imported as JSON is data the product itself reads: a guard test may import it.',
            code: [
                'import messages from "./messages.json" with { type: "json" };',
                'import other from "./other.json?raw" with { "type": "json" };',
            ].join('\n'),
            filename: SRC_TEST,
        },
        {
            name: 'A computed `vi[…]`, another object, another method, a bare `mock()`, or production code, double nothing here.',
            code: 'vi[mock]("./x.js");\nvi["mock"]("./x.js");\nchai.mock("./x.js");\nvi.spyOn(a, "b");\nmock("./x.js");\nmock.restore();',
            filename: SRC_TEST,
        },
        {
            code: 'vi.mock("./x.js");',
            filename: '/repo/src/specification/config.ts',
        },
        {
            name: "A module test's ground is a special folder, never a mock: its `__tests__/__fixtures__/` holds data the test reads.",
            code: 'export {};',
            filename: '/repo/src/specification/__tests__/__fixtures__/data.ts',
        },
        {
            name: 'A file named like a banned folder is no folder.',
            code: 'export {};',
            filename: '/repo/src/specification/__mocks__',
        },
        {
            name: "A `__mocks__` folder above the package is the machine's: the checkout's module is its own code.",
            code: 'export {};',
            filename: `${UNDER_MOCKS}/src/widget.ts`,
        },
        {
            name: 'The sanctioned tools.',
            code: 'const port = mockOf<DatabasePort>();',
            filename: SRC_TEST,
        },
        {
            name: 'Code imports are fine, with or without extension.',
            code: 'import { match } from "./match.js";',
            filename: SRC_TEST,
        },
        { code: 'import { helper } from "./helper";', filename: SRC_TEST },
        {
            name: 'A dotted `<subject>.<role>` module name is CODE, not a data asset.',
            code: 'import { Post } from "../entities/dashboard.post";',
            filename: SRC_TEST,
        },
        { code: 'import { registry } from "@scope/kernel/plugin.registry";', filename: SRC_TEST },
        { code: 'import { schema } from "./user.schema.js";', filename: SRC_TEST },
        { code: 'import { version } from "node:process";', filename: SRC_TEST },
        {
            name: 'Non-test src files may import what `no-test-code-in-production` and the layer map allow — assets are not checked there (only vi.mock and banned dirs apply).',
            code: 'import data from "./payload.json";',
            filename: '/repo/src/specification/config.ts',
        },
        {
            name: "A spec under specs/ reads real files by design: the asset clause is the module role's alone.",
            code: 'import seed from "./__seeds__/users.sql";',
            filename: SPEC,
        },
        {
            name: 'On the bun runner the project’s own allow-list still clears its module: the runner is a setting, never an option.',
            code: 'vi.mock("@react-native-async-storage/async-storage", () => ({}));',
            filename: SRC_TEST,
            options: [{ modules: [STORAGE] }],
            settings: { jterrazz: { runner: 'bun' } },
        },
        {
            name: 'The allow-list clears the native module in both spellings, string and dynamic import.',
            code: 'vi.mock("@react-native-async-storage/async-storage", () => ({}));',
            filename: SRC_TEST,
            options: [{ modules: [STORAGE] }],
        },
        {
            code: 'vi.mock(import("@react-native-async-storage/async-storage"), () => ({}));',
            filename: SRC_TEST,
            options: [{ modules: [STORAGE] }],
        },
    ],
});
