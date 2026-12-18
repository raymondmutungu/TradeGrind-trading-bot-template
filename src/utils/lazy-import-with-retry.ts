const CHUNK_RECOVERY_KEY = 'tradegrind:chunk-recovery';

const wait = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds));

/**
 * Retry transient split-chunk failures. If a deployed HTML/JS cache is stale,
 * perform one cache-busted document reload so the browser receives the current
 * asset manifest instead of remaining on React Router's error screen.
 */
export const loadWithChunkRetry = async <T,>(loader: () => Promise<T>, retries = 2): Promise<T> => {
    try {
        const module = await loader();

        if (typeof window !== 'undefined') {
            try {
                window.sessionStorage.removeItem(CHUNK_RECOVERY_KEY);
            } catch {
                // Storage may be unavailable in private browsing; chunk loading still succeeds.
            }
        }

        return module;
    } catch (error) {
        if (retries > 0) {
            await wait(250 * (3 - retries));
            return loadWithChunkRetry(loader, retries - 1);
        }

        if (typeof window !== 'undefined') {
            try {
                if (window.sessionStorage.getItem(CHUNK_RECOVERY_KEY) !== '1') {
                    window.sessionStorage.setItem(CHUNK_RECOVERY_KEY, '1');
                    const nextUrl = new URL(window.location.href);
                    nextUrl.searchParams.set('_tg_chunk_retry', Date.now().toString());
                    window.location.replace(nextUrl.toString());
                    return new Promise<T>(() => undefined);
                }

                window.sessionStorage.removeItem(CHUNK_RECOVERY_KEY);
            } catch {
                // Fall through to the normal error boundary if recovery is unavailable.
            }
        }

        throw error;
    }
};
