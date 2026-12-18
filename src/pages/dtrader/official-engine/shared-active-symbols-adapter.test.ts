import { createOfficialActiveSymbolsStoreAdapter } from './shared-active-symbols-adapter';
import { isAuthorizing$ } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';

beforeEach(() => {
    isAuthorizing$.next(false);
});

afterEach(() => {
    isAuthorizing$.next(false);
});

describe('official DTrader active-symbols adapter', () => {
    it('waits for OAuth handover before requesting active symbols', async () => {
        const symbols = [{ symbol: 'R_100' }];
        const api = {
            active_symbols: [] as Array<Record<string, unknown>>,
            has_active_symbols: false,
            getActiveSymbols: jest.fn(async () => {
                api.active_symbols = symbols;
                api.has_active_symbols = true;
                return symbols;
            }),
        };
        const store = createOfficialActiveSymbolsStoreAdapter(api);

        isAuthorizing$.next(true);
        const request = store.setActiveSymbols();
        expect(api.getActiveSymbols).not.toHaveBeenCalled();

        isAuthorizing$.next(false);
        await expect(request).resolves.toBeUndefined();
        expect(api.getActiveSymbols).toHaveBeenCalledTimes(1);
    });

    it('reuses TradeGrind active symbols without fetching again', async () => {
        const symbols = [{ symbol: 'R_100', underlying_symbol: 'R_100' }];
        const api = {
            active_symbols: symbols,
            has_active_symbols: true,
            getActiveSymbols: jest.fn(),
        };
        const store = createOfficialActiveSymbolsStoreAdapter(api);

        expect(store.active_symbols).toBe(symbols);
        await store.setActiveSymbols();

        expect(api.getActiveSymbols).not.toHaveBeenCalled();
    });

    it('loads symbols through TradeGrind when its cache is empty', async () => {
        const symbols = [{ symbol: 'R_50', underlying_symbol: 'R_50' }];
        const api = {
            active_symbols: [] as Array<Record<string, unknown>>,
            has_active_symbols: false,
            getActiveSymbols: jest.fn(async () => {
                api.active_symbols = symbols;
                api.has_active_symbols = true;
                return symbols;
            }),
        };
        const store = createOfficialActiveSymbolsStoreAdapter(api);

        await expect(store.setActiveSymbols()).resolves.toBeUndefined();
        expect(api.getActiveSymbols).toHaveBeenCalledTimes(1);
        expect(store.active_symbols).toBe(symbols);
    });

    it('retries when an old cached promise resolves without populating symbols', async () => {
        const symbols = [{ symbol: 'R_25' }];
        const api = {
            active_symbols: [] as Array<Record<string, unknown>>,
            has_active_symbols: false,
            active_symbols_promise: Promise.resolve(undefined),
            getActiveSymbols: jest.fn(async () => {
                api.active_symbols = symbols;
                api.has_active_symbols = true;
                return symbols;
            }),
        };
        const store = createOfficialActiveSymbolsStoreAdapter(api);

        await expect(store.setActiveSymbols()).resolves.toBeUndefined();
        expect(api.getActiveSymbols).toHaveBeenCalledTimes(1);
        expect(store.active_symbols).toBe(symbols);
    });

    it('deduplicates concurrent symbol initialization requests', async () => {
        let resolveSymbols: ((symbols: Array<Record<string, unknown>>) => void) | undefined;
        const api = {
            active_symbols: [] as Array<Record<string, unknown>>,
            has_active_symbols: false,
            getActiveSymbols: jest.fn(
                () => new Promise<Array<Record<string, unknown>>>(resolve => {
                    resolveSymbols = resolve;
                })
            ),
        };
        const store = createOfficialActiveSymbolsStoreAdapter(api);

        const first = store.setActiveSymbols();
        const second = store.setActiveSymbols();
        expect(api.getActiveSymbols).toHaveBeenCalledTimes(1);

        const symbols = [{ symbol: 'R_75' }];
        api.active_symbols = symbols;
        api.has_active_symbols = true;
        resolveSymbols?.(symbols);

        await expect(Promise.all([first, second])).resolves.toEqual([undefined, undefined]);
    });

    it('shares a retry between concurrent callers after a stale promise', async () => {
        const symbols = [{ symbol: 'R_10' }];
        const api = {
            active_symbols: [] as Array<Record<string, unknown>>,
            has_active_symbols: false,
            active_symbols_promise: Promise.resolve(undefined),
            getActiveSymbols: jest.fn(async () => {
                await Promise.resolve();
                api.active_symbols = symbols;
                api.has_active_symbols = true;
                return symbols;
            }),
        };
        const store = createOfficialActiveSymbolsStoreAdapter(api);

        await expect(Promise.all([store.setActiveSymbols(), store.setActiveSymbols()])).resolves.toEqual([
            undefined,
            undefined,
        ]);
        expect(api.getActiveSymbols).toHaveBeenCalledTimes(1);
        expect(store.active_symbols).toBe(symbols);
    });
});
