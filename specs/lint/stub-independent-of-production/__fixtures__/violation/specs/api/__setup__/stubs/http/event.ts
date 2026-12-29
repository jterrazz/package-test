import { defineStub, http } from '@jterrazz/test/stubs';

import { headline, type Event } from '../../../../../src/event.js';

const event: Event = { title: headline };

export default defineStub({
    request: http.get('/event'),
    response: http.json(event),
});
