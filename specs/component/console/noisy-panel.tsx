import { useEffect } from 'react';

export function NoisyPanel({ logger = console }: { logger?: Pick<Console, 'error' | 'warn'> }) {
    useEffect(() => {
        logger.warn('the panel is deprecated');
        logger.error('the panel could not reach the cache');
    }, [logger]);
    return <p>Panel</p>;
}
