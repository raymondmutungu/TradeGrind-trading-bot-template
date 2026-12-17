import { createOfficialClientStoreAdapter } from './shared-client-store-adapter';

describe('official DTrader client-store session facade', () => {
    const makeTradeGrindClient = () => ({
        loginid: 'VRTC123456',
        balance: '125.50',
        currency: 'USD',
        is_logged_in: true,
        is_virtual: true,
        is_options_blocked: false,
        is_multipliers_only: false,
        accounts: {
            CR987654: {},
            VRTC123456: {
                is_virtual: 1,
                token: 'secret-demo-token',
                email: 'demo@example.test',
                landing_company_shortcode: 'svg',
                residence: 'ke',
            },
        },
        account_list: [{ loginid: 'VRTC123456', is_virtual: 1, token: 'secret-demo-token' }],
    });

    it('maps the active TradeGrind account and balance into the official store shape', () => {
        const tradegrindClient = makeTradeGrindClient();
        const officialClient = { officialOnlyValue: 'preserved' };
        const client = createOfficialClientStoreAdapter(tradegrindClient, officialClient);

        expect(client.loginid).toBe('VRTC123456');
        expect(client.balance).toBe('125.50');
        expect(client.currency).toBe('USD');
        expect(client.is_logged_in).toBe(true);
        expect(client.is_authorize).toBe(true);
        expect(client.is_virtual).toBe(true);
        expect(client.current_account).toMatchObject({
            loginid: 'VRTC123456',
            balance: 125.5,
            currency: 'USD',
            is_virtual: true,
            token: '',
        });
        expect(client.officialOnlyValue).toBe('preserved');
        expect(client.account_list[0]).not.toHaveProperty('token');
        expect(client.accounts.VRTC123456).not.toHaveProperty('token');
    });

    it('reflects a TradeGrind account change without creating another session', () => {
        const tradegrindClient = makeTradeGrindClient();
        const client = createOfficialClientStoreAdapter(tradegrindClient, {});

        tradegrindClient.loginid = 'CR987654';
        tradegrindClient.balance = '80.25';
        tradegrindClient.currency = 'EUR';
        tradegrindClient.is_virtual = false;
        tradegrindClient.accounts.CR987654 = { is_virtual: 0 };

        expect(client.loginid).toBe('CR987654');
        expect(client.current_account).toMatchObject({
            loginid: 'CR987654',
            balance: 80.25,
            currency: 'EUR',
            is_virtual: false,
        });
    });

    it('does not report an authorized official account while TradeGrind is reconnecting', () => {
        const tradegrindClient = makeTradeGrindClient();
        const client = createOfficialClientStoreAdapter(tradegrindClient, {}, () => false);

        expect(client.is_logged_in).toBe(true);
        expect(client.is_authorize).toBe(false);
        expect(client.current_account?.loginid).toBe('VRTC123456');
    });

    it('blocks official account switching, logout and virtual top-up', async () => {
        const client = createOfficialClientStoreAdapter(makeTradeGrindClient(), {});

        await expect(client.switchAccount('CR123', 'real')).rejects.toThrow('TradeGrind manages the Deriv account session');
        await expect(client.logout()).rejects.toThrow('TradeGrind manages the Deriv account session');
        await expect(client.resetVirtualBalance()).rejects.toThrow('TradeGrind manages the Deriv account session');
    });

    it('protects TradeGrind session fields but permits harmless official UI state', () => {
        const officialStore = { preferred_language: 'EN' };
        const client = createOfficialClientStoreAdapter(makeTradeGrindClient(), officialStore);

        expect(Reflect.set(client, 'loginid', 'CR000001')).toBe(false);
        expect(client.loginid).toBe('VRTC123456');
        expect(Reflect.set(client, 'preferred_language', 'ES')).toBe(true);
        expect(client.preferred_language).toBe('ES');
    });

    it('does not expose the TradeGrind OAuth token to the official trader', () => {
        const tradegrindClient = {
            ...makeTradeGrindClient(),
            getToken: () => 'secret-token',
        };
        const client = createOfficialClientStoreAdapter(tradegrindClient, {});

        expect(client.current_account?.token).toBe('');
        expect('getToken' in client).toBe(false);
    });
});
