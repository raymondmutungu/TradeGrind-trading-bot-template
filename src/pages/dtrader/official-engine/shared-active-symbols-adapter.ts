/**
 * Exposes TradeGrind's already-loaded market-symbol data to the official
 * DTrader core-store contract. It never opens a second API connection.
 */
type TTradeGrindActiveSymbols = {
    active_symbols?: Array<Record<string, unknown>>;
    has_active_symbols?: boolean;
    getActiveSymbols: () => Promise<Array<Record<string, unknown>>>;
};

export const createOfficialActiveSymbolsStoreAdapter = (api: TTradeGrindActiveSymbols) => {
    let pending: Promise<Array<Record<string, unknown>>> | null = null;

    return {
        get active_symbols() {
            return api.active_symbols ?? [];
        },
        setActiveSymbols: async () => {
            if (api.has_active_symbols && api.active_symbols?.length) return api.active_symbols;

            if (!pending) {
                pending = api.getActiveSymbols().finally(() => {
                    pending = null;
                });
            }

            return pending;
        },
    };
};
