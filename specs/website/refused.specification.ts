import { specification } from '@jterrazz/test';

export async function siteAt(options: { url: string }) {
    return await specification.website(options);
}

export async function deployedWithBackend() {
    // @ts-expect-error -- `backend` requires `server`: the pair is what the type refuses
    return await specification.website({
        backend: { env: 'API_URL' },
        url: 'https://example.test',
    });
}
