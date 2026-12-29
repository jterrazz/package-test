import { defineStub, http } from '@jterrazz/test/stubs';

import type { Event } from '../../../../../src/event.js';

const event: Event = { title: 'Monday' };

export default defineStub({
    request: http.get('/event'),
    response: http.json(event),
});
