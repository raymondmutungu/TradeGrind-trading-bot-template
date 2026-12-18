import { api_base } from '@/external/bot-skeleton';
import {
    CONNECTION_STATUS,
    connectionStatus$,
    isAuthorizing$,
} from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { createOfficialTraderWebSocket, isTradeGrindSocketReady, setDemoAccountPurchaseGuard } from './shared-session-adapter';

jest.mock('@/external/bot-skeleton', () => ({
    api_base: { api: null },
}));

const makeApi = () => ({
    connection: { readyState: 1 },
    send: jest.fn().mockResolvedValue({ ok: true }),
    subscribe: jest.fn().mockReturnValue({
        subscribe: jest.fn().mockReturnValue({ unsubscribe: jest.fn() }),
    }),
    activeSymbols: jest.fn().mockResolvedValue({ active_symbols: [] }),
    forget: jest.fn().mockResolvedValue({}),
    forgetAll: jest.fn().mockResolvedValue({}),
    expectResponse: jest.fn().mockResolvedValue({}),
    storage: {
        contractsFor: jest.fn().mockResolvedValue({ contracts_for: { available: [], non_available: [] } }),
        send: jest.fn().mockResolvedValue({ ok: true }),
    },
});

describe('official DTrader shared-session adapter', () => {
    beforeEach(() => {
        isAuthorizing$.next(false);
    });

    afterEach(() => {
        jest.useRealTimers();
        isAuthorizing$.next(false);
        connectionStatus$.next(CONNECTION_STATUS.UNKNOWN);
        api_base.api = null;
        setDemoAccountPurchaseGuard(() => false);
        jest.clearAllMocks();
    });

    it('reports the shared socket as ready only when both signals agree', () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        connectionStatus$.next(CONNECTION_STATUS.OPENED);

        expect(isTradeGrindSocketReady()).toBe(true);

        api.connection.readyState = 0;
        expect(isTradeGrindSocketReady()).toBe(false);

        api.connection.readyState = 1;
        connectionStatus$.next(CONNECTION_STATUS.CLOSED);
        expect(isTradeGrindSocketReady()).toBe(false);
    });

    it('preserves the full contracts_for response expected by official DTrader', async () => {
        const api = makeApi();
        const response = {
            contracts_for: {
                available: [{ contract_type: 'CALL', underlying_symbol: 'R_100' }],
                non_available: [],
            },
        };
        api.storage.contractsFor.mockResolvedValue(response);
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        await expect(ws.storage.contractsFor('R_100')).resolves.toEqual(response);
    });

    it('exposes contractsFor on the root WebSocket interface used by the DTrader trade store', async () => {
        const api = makeApi();
        const response = {
            contracts_for: {
                available: [{ contract_type: 'CALL', underlying_symbol: 'R_100' }],
                non_available: [],
            },
        };
        api.storage.contractsFor.mockResolvedValue(response);
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        await expect(ws.contractsFor('R_100')).resolves.toEqual(response);
        expect(api.storage.contractsFor).toHaveBeenCalledWith('R_100');
    });

    it('returns the full Deriv contracts_for response when the SDK storage cache is absent', async () => {
        const api = makeApi();
        const response = {
            contracts_for: {
                available: [{ contract_type: 'PUT', underlying_symbol: 'R_50' }],
                non_available: [],
            },
        };
        api.send.mockResolvedValue(response);
        delete (api as any).storage.contractsFor;
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        await expect(ws.storage.contractsFor('R_50')).resolves.toEqual(response);
        expect(api.send).toHaveBeenCalledWith({ contracts_for: 'R_50' });
    });

    it('waits for OAuth account-session handover before requesting contract definitions', async () => {
        const api = makeApi();
        const response = {
            contracts_for: { available: [{ contract_type: 'CALL' }], non_available: [] },
        };
        api.storage.contractsFor.mockResolvedValue(response);
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        isAuthorizing$.next(true);
        const request = ws.storage.contractsFor('R_100');
        expect(api.storage.contractsFor).not.toHaveBeenCalled();

        isAuthorizing$.next(false);
        await expect(request).resolves.toEqual(response);
        expect(api.storage.contractsFor).toHaveBeenCalledWith('R_100');
    });

    it('routes trading requests through the existing TradeGrind API instance', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;

        const ws = createOfficialTraderWebSocket();
        setDemoAccountPurchaseGuard(() => true);
        await ws.buy({ proposal_id: 'proposal-1', price: 1 });

        expect(api.send).toHaveBeenCalledWith({ buy: 'proposal-1', price: 1 });
    });

    it('sends public active-symbol requests with the documented Deriv request shape', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        await ws.activeSymbols('brief');

        expect(api.send).toHaveBeenCalledWith({ active_symbols: 'brief' });
        expect(api.activeSymbols).not.toHaveBeenCalled();
    });

    it('waits for the shared socket to open before requesting market symbols', async () => {
        const api = makeApi();
        api.connection.readyState = 0;
        api_base.api = api as unknown as typeof api_base.api;
        connectionStatus$.next(CONNECTION_STATUS.CLOSED);
        const ws = createOfficialTraderWebSocket();

        const request = ws.send({ active_symbols: 'brief' });
        await Promise.resolve();
        expect(api.send).not.toHaveBeenCalled();

        api.connection.readyState = 1;
        connectionStatus$.next(CONNECTION_STATUS.OPENED);

        await expect(request).resolves.toEqual({ ok: true });
        expect(api.send).toHaveBeenCalledWith({ active_symbols: 'brief' });
    });
    it('waits for the shared API instance to exist and open before sending trading times', async () => {
        api_base.api = null;
        connectionStatus$.next(CONNECTION_STATUS.UNKNOWN);
        const ws = createOfficialTraderWebSocket();

        const request = ws.send({ trading_times: '2026-12-18' });
        await Promise.resolve();
        await Promise.resolve();

        const api = makeApi();
        api.connection.readyState = 0;
        api_base.api = api as unknown as typeof api_base.api;
        connectionStatus$.next(CONNECTION_STATUS.CLOSED);
        expect(api.send).not.toHaveBeenCalled();

        api.connection.readyState = 1;
        connectionStatus$.next(CONNECTION_STATUS.OPENED);

        await expect(request).resolves.toEqual({ ok: true });
        expect(api.send).toHaveBeenCalledWith({ trading_times: '2026-12-18' });
    });

    it('waits for the shared socket before reading contracts_for', async () => {
        const api = makeApi();
        api.connection.readyState = 0;
        api_base.api = api as unknown as typeof api_base.api;
        connectionStatus$.next(CONNECTION_STATUS.CLOSED);
        const ws = createOfficialTraderWebSocket();

        const request = ws.storage.contractsFor('R_100');
        await Promise.resolve();
        await Promise.resolve();
        expect(api.storage.contractsFor).not.toHaveBeenCalled();

        api.connection.readyState = 1;
        connectionStatus$.next(CONNECTION_STATUS.OPENED);

        await expect(request).resolves.toEqual({ contracts_for: { available: [], non_available: [] } });
        expect(api.storage.contractsFor).toHaveBeenCalledWith('R_100');
    });


    it('rejects a market-symbol request if the shared socket never opens', async () => {
        jest.useFakeTimers();
        const api = makeApi();
        api.connection.readyState = 0;
        api_base.api = api as unknown as typeof api_base.api;
        connectionStatus$.next(CONNECTION_STATUS.CLOSED);
        const ws = createOfficialTraderWebSocket();

        const request = ws.send({ active_symbols: 'brief' });
        const assertion = expect(request).rejects.toThrow(
            'Timed out waiting for the Deriv connection to load market symbols.'
        );
        await Promise.resolve();
        await jest.advanceTimersByTimeAsync(10000);

        await assertion;
        expect(api.send).not.toHaveBeenCalled();
    });

    it('rejects a market-symbol request if Deriv never responds', async () => {
        jest.useFakeTimers();
        const api = makeApi();
        api.send.mockReturnValue(new Promise(() => {}));
        api_base.api = api as unknown as typeof api_base.api;
        connectionStatus$.next(CONNECTION_STATUS.OPENED);
        const ws = createOfficialTraderWebSocket();

        const request = ws.send({ active_symbols: 'brief' });
        const assertion = expect(request).rejects.toThrow('Timed out waiting for Deriv market symbols.');
        await jest.advanceTimersByTimeAsync(0);
        expect(api.send).toHaveBeenCalledWith({ active_symbols: 'brief' });
        await jest.advanceTimersByTimeAsync(10000);

        await assertion;
    });

    it('returns a handled Deriv error instead of starting a purchase outside Demo', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        await expect(ws.buy({ proposal_id: 'proposal-real', price: 1 })).resolves.toMatchObject({
            msg_type: 'buy',
            error: {
                code: 'DemoOnly',
                message: 'DTrader purchases are currently restricted to an authorized Demo account.',
            },
        });
        expect(api.send).not.toHaveBeenCalled();
    });

    it('allows purchases when the live TradeGrind account guard confirms Demo', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();
        let isDemo = false;
        setDemoAccountPurchaseGuard(() => isDemo);

        await expect(ws.buy({ proposal_id: 'proposal-1', price: 1 })).resolves.toMatchObject({
            error: { code: 'DemoOnly' },
        });
        isDemo = true;
        await ws.buy({ proposal_id: 'proposal-1', price: 1 });

        expect(api.send).toHaveBeenCalledTimes(1);
        expect(api.send).toHaveBeenCalledWith({ buy: 'proposal-1', price: 1 });
    });

    it('also guards raw buy requests sent through the shared API facade', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        await expect(ws.send({ buy: 'proposal-2', price: 1 })).resolves.toMatchObject({
            error: { code: 'DemoOnly' },
        });
        await expect(ws.authorized.send({ buy: 'proposal-3', price: 1 })).resolves.toMatchObject({
            error: { code: 'DemoOnly' },
        });
        expect(api.send).not.toHaveBeenCalled();
    });

    it('guards purchase-shaped requests routed through storage.send', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        await expect(ws.storage.send?.({ buy: 'proposal-real', price: 1 })).resolves.toMatchObject({
            error: { code: 'DemoOnly' },
        });
        expect(api.send).not.toHaveBeenCalled();
        expect(api.storage.send).not.toHaveBeenCalled();

        setDemoAccountPurchaseGuard(() => true);
        await ws.storage.send?.({ buy: 'proposal-demo', price: 1 });
        expect(api.send).toHaveBeenCalledWith({ buy: 'proposal-demo', price: 1 });
        expect(api.storage.send).not.toHaveBeenCalled();
    });

    it('uses the current API instance after TradeGrind replaces it on reconnect', async () => {
        const firstApi = makeApi();
        const reconnectedApi = makeApi();
        api_base.api = firstApi as unknown as typeof api_base.api;

        const ws = createOfficialTraderWebSocket();
        api_base.api = reconnectedApi as unknown as typeof api_base.api;

        await ws.send({ balance: 1 });

        expect(firstApi.send).not.toHaveBeenCalled();
        expect(reconnectedApi.send).toHaveBeenCalledWith({ balance: 1 });
    });

    it('creates subscriptions on the shared API instance', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const callback = jest.fn();

        const ws = createOfficialTraderWebSocket();
        ws.subscribeTicks('R_100', callback);
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(api.subscribe).toHaveBeenCalledWith({ ticks: 'R_100' });
    });

    it('exposes the generic subscribe interface used by official API hooks', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();
        const request = { proposal: 1, amount: 1, basis: 'stake' };

        const observable = ws.subscribe(request);

        expect(api.subscribe).not.toHaveBeenCalled();
        expect(observable).toBeDefined();
        expect(typeof observable.subscribe).toBe('function');
        const onData = jest.fn();
        observable.subscribe(onData);
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(api.subscribe).toHaveBeenCalledWith(request);
    });

    it('notifies official DTrader stores when the shared session reconnects', () => {
        const ws = createOfficialTraderWebSocket();
        const onReconnect = jest.fn();
        connectionStatus$.next(CONNECTION_STATUS.UNKNOWN);

        ws.setOnReconnect(onReconnect);
        connectionStatus$.next(CONNECTION_STATUS.OPENED);
        connectionStatus$.next(CONNECTION_STATUS.CLOSED);
        connectionStatus$.next(CONNECTION_STATUS.OPENED);

        expect(onReconnect).toHaveBeenCalledTimes(1);
    });

    it('fails closed with a bounded timeout when no TradeGrind session becomes ready', async () => {
        jest.useFakeTimers();
        api_base.api = null;
        connectionStatus$.next(CONNECTION_STATUS.UNKNOWN);
        const ws = createOfficialTraderWebSocket();

        const request = ws.send({ balance: 1 });
        const assertion = expect(request).rejects.toThrow(
            'Timed out waiting for the TradeGrind Deriv connection to become ready.'
        );
        await jest.advanceTimersByTimeAsync(10000);
        await assertion;
    });
});
