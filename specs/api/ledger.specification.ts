import { specification } from '@jterrazz/test';
import { Hono } from 'hono';

export async function openLedger() {
    const app = new Hono();
    app.use(async (_context, proceed) => {
        await proceed();
    });
    app.get('/written', (context) => context.text('pong'));
    return await specification.api({
        root: '../__fixtures__/specimen-api',
        server: () => app,
    });
}
