import { specification } from '@jterrazz/test';

export async function openServices(
    root: string,
    services: NonNullable<Parameters<typeof specification.api>[0]['services']>,
) {
    return await specification.api({
        root,
        server: () => ({ request: () => Response.json({}, { status: 200 }) }),
        services,
    });
}
