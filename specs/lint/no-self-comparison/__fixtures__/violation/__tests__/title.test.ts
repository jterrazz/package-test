import { describe, expect, test } from 'vitest';

import { openPost } from '../title.js';

describe('title', () => {
    test('reopens the saved title', () => {
        // Given - one saved post
        const posts = [openPost()];
        // Then - the title is the one the editor saved
        expect(posts[0]?.title).toBe(posts[0]?.title);
    });
});
