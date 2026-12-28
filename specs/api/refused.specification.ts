import { specification } from '@jterrazz/test';
import { postgres } from '@jterrazz/test/services';

const server = () => ({ request: () => new Response() });

export async function deployed(options: { url: string; timeout?: number }) {
    return await specification.api(options);
}

export async function bothTargets() {
    // @ts-expect-error -- `server` and `url` are exclusive: the pair is what the type refuses
    return await specification.api({ server, url: 'https://site.test' });
}

export async function remoteOptionsOnServer() {
    // @ts-expect-error -- `timeout` and `ca` belong to a `url`: the type refuses them beside `server`
    return await specification.api({ ca: 'pem', server, timeout: 10 });
}

export async function servicesOnUrl() {
    // @ts-expect-error -- services are wired into an app built here: the type refuses them beside `url`
    return await specification.api({ services: { db: postgres() }, url: 'https://site.test' });
}
