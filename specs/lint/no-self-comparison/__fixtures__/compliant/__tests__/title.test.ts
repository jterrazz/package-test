import { describe, expect, test } from 'vitest';

import { openPost } from '../title.js';

describe('title', () => {
    test('reopens the saved title', () => {
        // Given - one saved post
        const post = openPost();
        // Then - the title is the one the editor saved
        expect(post.title).toBe('Launch day');
    });
});
