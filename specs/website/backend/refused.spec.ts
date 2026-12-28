import { describe, expect, test } from 'vitest';

import { deployedWithBackend, siteAt } from '../refused.specification.js';

describe('refused', () => {
    test('a stub backend beside a deployed url is refused, for a caller the types do not reach', async () => {
        // Given - a caller pointing a deployed site at a local stub, which the type refuses
        // Then - refused at run time too, in the words of the type: the deployed site would never call the stub
        await expect(deployedWithBackend()).rejects.toThrow(
            [
                'found: specification.website({ url, backend }), a backend beside a deployed url',
                'why: `backend` requires `server` mode: a deployed `url` cannot be pointed at a local stub.',
                'fix: start the site with `server`, or drop `backend`',
                'read: docs/guides/website-specs.md#options',
            ].join('\n'),
        );
    });

    test('an empty url is refused, as an environment variable left unset hands it', async () => {
        // Given - a url read from an environment variable nobody set
        const options = { url: '' };

        // Then - refused before any action reaches a site with no address
        await expect(siteAt(options)).rejects.toThrow(
            [
                'found: specification.website({ url: "" }), no site to specify',
                'why: A website spec names the site it drives: a deployed `url`, or a `server` it starts.',
                'fix: pass the absolute URL of the site as `url`, or start it with `server`',
                'read: docs/guides/website-specs.md#options',
            ].join('\n'),
        );
    });
});
