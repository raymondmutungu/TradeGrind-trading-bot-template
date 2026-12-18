import { api_base } from '@/external/bot-skeleton';
import SharedBinarySocket from './shared-binary-socket-bridge';
import { setDemoAccountPurchaseGuard } from './shared-session-adapter';
import { isAuthorizing$ } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';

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
        contractsFor: jest.fn().mockResolvedValue({ contracts_for: [] }),
        send: jest.fn().mockResolvedValue({ ok: true }),
    },
});

describe('official BinarySocket shared-session bridge', () => {
    beforeEach(() => {
        isAuthorizing$.next(false);
    });

    afterEach(() => {
        isAuthorizing$.next(false);
        api_base.api = null;
        setDemoAccountPurchaseGuard(() => false);
        jest.clearAllMocks();
    });

    it('exposes the existing TradeGrind API and connection readiness', () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;

        expect(SharedBinarySocket.get()).toBe(api);
        expect(SharedBinarySocket.getSocket()).toBe(api.connection);
        expect(SharedBinarySocket.isReady()).toBe(true);
        expect(SharedBinarySocket.hasReadyState(0, 1)).toBe(true);
    });

    it('routes official socket requests through the active TradeGrind session', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;

        await SharedBinarySocket.send({ balance: 1 });

        expect(api.send).toHaveBeenCalledWith({ balance: 1 });
    });

    it('forgets multiple shared streams when the official trader requests cleanup', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;

        await SharedBinarySocket.forgetAll('proposal_open_contract', 'transaction');

        expect(api.forgetAll).toHaveBeenCalledWith('proposal_open_contract', 'transaction');
    });

    it('blocks official socket creation, closure and account switching', () => {
        const error = 'Official DTrader socket lifecycle is disabled';
        expect(() => SharedBinarySocket.init()).not.toThrow();
        expect(() => SharedBinarySocket.openNewConnection()).toThrow(error);
        expect(() => SharedBinarySocket.close()).toThrow(error);
        expect(() => SharedBinarySocket.closeAndOpenNewConnection()).toThrow(error);
        expect(() => SharedBinarySocket.handleAccountTypeChange()).toThrow(error);
    });

    it('returns a Deriv-shaped Demo-only error without subscribing outside Demo', async () => {
        const api = makeApi();
        api_base.api = api as unknown as typeof api_base.api;

        await expect(SharedBinarySocket.buyAndSubscribe({ buy: 'proposal-real', price: 1 })).resolves.toMatchObject({
            error: {
                code: 'DemoOnly',
                message: 'DTrader purchases are currently restricted to an authorized Demo account.',
            },
            msg_type: 'buy',
        });
        expect(api.subscribe).not.toHaveBeenCalled();
        expect(api.send).not.toHaveBeenCalled();
    });

    it('fails closed if the TradeGrind session is absent', () => {
        api_base.api = null;

        expect(SharedBinarySocket.get()).toBeNull();
        expect(SharedBinarySocket.isReady()).toBe(false);
        expect(SharedBinarySocket.isClose()).toBe(true);
    });
});
