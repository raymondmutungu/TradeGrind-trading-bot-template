import { api_base } from '@/external/bot-skeleton';
import { createOfficialTraderWebSocket, setDemoAccountPurchaseGuard } from './shared-session-adapter';
import { CONNECTION_STATUS, connectionStatus$ } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';

jest.mock('@/external/bot-skeleton', () => ({
    api_base: { api: null },
}));

const makeApi = () => ({
    send: jest.fn().mockResolvedValue({ ok: true }),
    subscribe: jest.fn().mockReturnValue({
        subscribe: jest.fn().mockReturnValue({ unsubscribe: jest.fn() }),
    }),
    activeSymbols: jest.fn().mockResolvedValue({ active_symbols: [] }),
    forget: jest.fn().mockResolvedValue({}),
    forgetAll: jest.fn().mockResolvedValue({}),
    expectResponse: jest.fn().mockResolvedValue({}),
    storage: {
        contractsFor: jest.fn().mockResolvedValue({ contracts_for: [] }),
        send: jest.fn().mockResolvedValue({ ok: true }),
    },
});

describe('official DTrader shared-session adapter', () => {
    afterEach(() => {
        api_base.api = null;
        setDemoAccountPurchaseGuard(() => false);
        jest.clearAllMocks();
    });

    it('routes trading requests through the existing TradeGrind API instance', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;

        const ws = createOfficialTraderWebSocket();
        setDemoAccountPurchaseGuard(() => true);
        await ws.buy({ proposal_id: 'proposal-1', price: 1 });

        expect(api.send).toHaveBeenCalledWith({ buy: 'proposal-1', price: 1 });
    });

    it('blocks new purchases unless the active TradeGrind account is Demo', () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        expect(() => ws.buy({ proposal_id: 'proposal-real', price: 1 })).toThrow(
            'DTrader purchases are currently restricted to an authorized Demo account.'
        );
        expect(api.send).not.toHaveBeenCalled();
    });

    it('allows purchases when the live TradeGrind account guard confirms Demo', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();
        let isDemo = false;
        setDemoAccountPurchaseGuard(() => isDemo);

        expect(() => ws.buy({ proposal_id: 'proposal-1', price: 1 })).toThrow(
            'DTrader purchases are currently restricted to an authorized Demo account.'
        );
        isDemo = true;
        await ws.buy({ proposal_id: 'proposal-1', price: 1 });

        expect(api.send).toHaveBeenCalledTimes(1);
        expect(api.send).toHaveBeenCalledWith({ buy: 'proposal-1', price: 1 });
    });

    it('also guards raw buy requests sent through the shared API facade', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        expect(() => ws.send({ buy: 'proposal-2', price: 1 })).toThrow(
            'DTrader purchases are currently restricted to an authorized Demo account.'
        );
        await expect(ws.authorized.send({ buy: 'proposal-3', price: 1 })).rejects.toThrow(
            'DTrader purchases are currently restricted to an authorized Demo account.'
        );
        expect(api.send).not.toHaveBeenCalled();
    });

    it('guards purchase-shaped requests routed through storage.send', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();

        expect(() => ws.storage.send?.({ buy: 'proposal-real', price: 1 })).toThrow(
            'DTrader purchases are currently restricted to an authorized Demo account.'
        );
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

    it('creates subscriptions on the shared API instance', () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const callback = jest.fn();

        const ws = createOfficialTraderWebSocket();
        ws.subscribeTicks('R_100', callback);

        expect(api.subscribe).toHaveBeenCalledWith({ ticks: 'R_100' });
    });

    it('exposes the generic subscribe interface used by official API hooks', () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;
        const ws = createOfficialTraderWebSocket();
        const request = { proposal: 1, amount: 1, basis: 'stake' };

        const observable = ws.subscribe(request);

        expect(api.subscribe).toHaveBeenCalledWith(request);
        expect(observable).toBeDefined();
        expect(typeof observable.subscribe).toBe('function');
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

    it('fails closed when no TradeGrind session is connected', () => {
        api_base.api = null;
        const ws = createOfficialTraderWebSocket();

        expect(() => ws.send({ balance: 1 })).toThrow('TradeGrind Deriv session is not connected.');
    });
});
