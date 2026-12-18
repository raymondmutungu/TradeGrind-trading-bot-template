/**
 * Exposes TradeGrind's existing active-symbol cache to the official DTrader
 * core-store contract. It reuses APIBase's in-flight request so mounting
 * DTrader cannot start a competing active_symbols request or another socket.
 */
import { isAuthorizing$ } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';

type TTradeGrindActiveSymbols = {
    active_symbols?: Array<Record<string, unknown>>;
    has_active_symbols?: boolean;
    active_symbols_promise?: Promise<Array<Record<string, unknown>> | undefined> | null;
    getActiveSymbols: () => Promise<Array<Record<string, unknown>>>;
};

export const createOfficialActiveSymbolsStoreAdapter = (api: TTradeGrindActiveSymbols) => {
    // Track the complete initialization operation, not just the first API
    // request. This keeps concurrent DTrader mounts from racing a retry.
    let pending: Promise<void> | null = null;

    return {
        get active_symbols() {
            return api.active_symbols ?? [];
        },
        setActiveSymbols: (): Promise<void> => {
            if (api.has_active_symbols && api.active_symbols?.length) return Promise.resolve();
            if (pending) return pending;

            const initialize = async (): Promise<void> => {
                // Do not start DTrader's shared catalogue request on the
                // temporary public socket while OAuth is replacing it with
                // the selected account connection.
                if (isAuthorizing$.getValue()) {
                    await new Promise<void>((resolve, reject) => {
                        let subscription: { unsubscribe: () => void } | undefined;
                        const timeout = setTimeout(() => {
                            subscription?.unsubscribe();
                            reject(new Error('Timed out waiting for the Deriv account session to finish connecting.'));
                        }, 20000);
                        const finish = () => {
                            clearTimeout(timeout);
                            subscription?.unsubscribe();
                            resolve();
                        };
                        subscription = isAuthorizing$.subscribe(isAuthorizing => {
                            if (!isAuthorizing) finish();
                        });
                        if (!isAuthorizing$.getValue()) finish();
                    });
                }

                // TradeGrind may already be fetching symbols during
                // authorization. Reuse that request whenever it is current.
                let latestRequest = api.active_symbols_promise ?? api.getActiveSymbols();
                api.active_symbols_promise = latestRequest;

                try {
                    await latestRequest;

                    // A cached promise can resolve without symbols (for
                    // example, after a reconnect invalidates the symbol
                    // cache). Never report initialization as successful
                    // until the shared store actually contains symbols.
                    if (!api.active_symbols?.length || !api.has_active_symbols) {
                        latestRequest = api.getActiveSymbols();
                        api.active_symbols_promise = latestRequest;
                        await latestRequest;
                    }

                    if (!api.active_symbols?.length) {
                        throw new Error('Active symbols request completed without returning symbols');
                    }
                } catch (error) {
                    // Permit a later retry, but do not clear a newer request
                    // installed by another part of the API lifecycle.
                    if (api.active_symbols_promise === latestRequest) {
                        api.active_symbols_promise = null;
                    }
                    throw error;
                }
            };

            const operation = initialize();
            pending = operation;
            void operation.finally(() => {
                if (pending === operation) pending = null;
            }).catch(() => {
                // The caller receives the original rejection from operation.
            });
            return operation;
        },
    };
};
