import { specification } from '@jterrazz/test';
import { Hono } from 'hono';
import { afterAll } from 'vitest';

export const { api, cleanup } = await specification.api({ server: () => new Hono() });

afterAll(cleanup);
