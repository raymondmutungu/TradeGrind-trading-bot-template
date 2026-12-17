/**
 * Exposes TradeGrind's existing active-symbol cache to the official DTrader
 * core-store contract. It reuses APIBase's in-flight request so mounting
 * DTrader cannot start a competing active_symbols request or another socket.
 */
type TTradeGrindActiveSymbols = {
    active_symbols?: Array<Record<string, unknown>>;
    has_active_symbols?: boolean;
    active_symbols_promise?: Promise<Array<Record<string, unknown>> | undefined> | null;
    getActiveSymbols: () => Promise<Array<Record<string, unknown>>>;
};

export const createOfficialActiveSymbolsStoreAdapter = (api: TTradeGrindActiveSymbols) => {
    let pending: Promise<Array<Record<string, unknown>> | undefined> | null = null;

    return {
        get active_symbols() {
            return api.active_symbols ?? [];
        },
        setActiveSymbols: async (): Promise<void> => {
            if (api.has_active_symbols && api.active_symbols?.length) return;

            // TradeGrind may already be fetching symbols during authorization.
            // Share that exact promise instead of issuing a duplicate request.
            if (!api.active_symbols_promise) {
                api.active_symbols_promise = api.getActiveSymbols();
            }

            const request = api.active_symbols_promise;
            if (!pending || pending !== request) pending = request;

            try {
                await pending;
            } catch (error) {
                // Permit a later retry after a failed request, but do not clear
                // a newer request that may have replaced this one.
                if (api.active_symbols_promise === request) {
                    api.active_symbols_promise = null;
                }
                throw error;
            } finally {
                if (pending === request) pending = null;
            }
        },
    };
};
