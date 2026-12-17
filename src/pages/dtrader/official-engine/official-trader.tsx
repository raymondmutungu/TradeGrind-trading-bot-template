import { Suspense, useEffect, useMemo } from 'react';
import { observable, runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';
import moment from 'moment';
import { getInitialLanguage, initializeI18n, TranslationProvider } from '@deriv-com/translations';
// @ts-expect-error The pinned official DTrader workspace ships React Router v5 runtime without bundled declarations.
import { MemoryRouter } from '../../../../vendor/dtrader-template/node_modules/react-router-dom';
import OfficialClientStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/client-store';
import OfficialCommonStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/common-store';
import OfficialModulesStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/Modules';
import OfficialUIStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/ui-store';
import OfficialNotificationStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/notification-store';
import OfficialPortfolioStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/portfolio-store';
import OfficialContractReplayStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/contract-replay-store';
import OfficialContractTradeStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/contract-trade-store';
import OfficialTradersHubStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/traders-hub-store';
import { ChartBarrierStore } from '@deriv/shared';
import OfficialTrader from '../../../../vendor/dtrader-template/packages/trader/src';
import { useStore } from '@/hooks/useStore';
import { api_base } from '@/external/bot-skeleton';
import { CONNECTION_STATUS, connectionStatus$, isAuthorized$ } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { createOfficialClientStoreAdapter } from './shared-client-store-adapter';
import { createOfficialActiveSymbolsStoreAdapter } from './shared-active-symbols-adapter';
import { createOfficialTraderWebSocket, setDemoAccountPurchaseGuard } from './shared-session-adapter';
import './official-trader.scss';

type TOfficialPassthrough = {
    root_store: Record<string, any>;
    WS: Record<string, any>;
};

const authorizationState = observable.box(isAuthorized$.getValue());
isAuthorized$.subscribe(value => authorizationState.set(value));

let cachedClient: object | null = null;
let cachedPassthrough: TOfficialPassthrough | null = null;

/**
 * The official trader is mounted inside TradeGrind's existing account session.
 * The official core stores are created once, but the client store is a live
 * facade over TradeGrind's client store and the official WS surface delegates
 * every request to TradeGrind's current API instance.
 */
const getPassthrough = (tradegrindClient: object): TOfficialPassthrough => {
    if (!cachedPassthrough || cachedClient !== tradegrindClient) {
        const coreStore: Record<string, any> = {};
        const officialClientStore = new OfficialClientStore(coreStore);
        coreStore.client = createOfficialClientStoreAdapter(
            tradegrindClient as any,
            officialClientStore,
            () => authorizationState.get()
        );
        coreStore.common = new OfficialCommonStore(coreStore);
        coreStore.modules = new OfficialModulesStore(coreStore);
        coreStore.ui = new OfficialUIStore(coreStore);
        coreStore.notifications = new OfficialNotificationStore(coreStore);
        coreStore.portfolio = new OfficialPortfolioStore(coreStore);
        coreStore.contract_replay = new OfficialContractReplayStore(coreStore);
        coreStore.contract_trade = new OfficialContractTradeStore(coreStore);
        coreStore.chart_barrier_store = new ChartBarrierStore();
        coreStore.active_symbols = createOfficialActiveSymbolsStoreAdapter(api_base as any);
        coreStore.traders_hub = new OfficialTradersHubStore(coreStore);

        cachedPassthrough = {
            root_store: coreStore,
            WS: createOfficialTraderWebSocket() as unknown as Record<string, any>,
        };
        cachedClient = tradegrindClient;
    }

    return cachedPassthrough;
};

const OfficialDTrader = observer(() => {
    const { client } = useStore();
    const isAuthorized = authorizationState.get() && client.is_logged_in;
    const passthrough = useMemo(() => (isAuthorized ? getPassthrough(client) : null), [client, isAuthorized]);
    const language = client.preferred_language || getInitialLanguage();
    const i18nInstance = useMemo(
        () => initializeI18n({ cdnUrl: process.env.TRANSLATIONS_CDN_URL || '' }),
        []
    );

    // Enforce Demo-only new purchases using the live TradeGrind account state.
    // The guard reads current values at click time, including after account switches.
    useEffect(
        () => setDemoAccountPurchaseGuard(() =>
            Boolean(client.is_logged_in && client.is_virtual && authorizationState.get())
        ),
        [client]
    );

    // Keep the official trader's clock synchronized from the same TradeGrind
    // API session; never start an additional socket for server time.
    useEffect(() => {
        if (!passthrough) return;
        const commonStore = passthrough.root_store.common;
        let active = true;

        const syncServerTime = async () => {
            try {
                const api = api_base.api;
                if (!api) return;
                const response = await api.send({ time: 1 }) as any;
                if (active && Number.isFinite(Number(response?.time))) {
                    runInAction(() => commonStore.setServerTime(moment.unix(Number(response.time))));
                }
            } catch {
                // Keep the last known clock value during a transient reconnect.
            }
        };

        commonStore.setIsSocketOpened(connectionStatus$.getValue() === CONNECTION_STATUS.OPENED);
        const statusSubscription = connectionStatus$.subscribe(status => {
            commonStore.setIsSocketOpened(status === CONNECTION_STATUS.OPENED);
            if (status === CONNECTION_STATUS.OPENED) void syncServerTime();
        });
        void syncServerTime();
        const interval = setInterval(() => void syncServerTime(), 30000);

        return () => {
            active = false;
            statusSubscription.unsubscribe();
            clearInterval(interval);
        };
    }, [passthrough]);

    if (!passthrough) {
        return (
            <div className='tg-official-dtrader tg-official-dtrader__session-message'>
                Connect your Deriv account using TradeGrind's account controls to open Manual Trader.
            </div>
        );
    }

    return (
        <div className='tg-official-dtrader'>
            <MemoryRouter initialEntries={['/']}>
                <TranslationProvider defaultLang={language} i18nInstance={i18nInstance}>
                    <Suspense fallback={<div className='tg-official-dtrader__loading' />}>
                        <OfficialTrader passthrough={passthrough as any} />
                    </Suspense>
                </TranslationProvider>
            </MemoryRouter>
        </div>
    );
});

export default OfficialDTrader;
