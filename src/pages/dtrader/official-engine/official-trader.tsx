import React, { useMemo } from 'react';
import { observable } from 'mobx';
import { MemoryRouter } from '../../../../vendor/dtrader-template/node_modules/react-router-dom';
import OfficialCoreRootStore from '../../../../vendor/dtrader-template/packages/core/src/Stores';
import OfficialTrader from '../../../../vendor/dtrader-template/packages/trader/src';
import { useStore } from '@/hooks/useStore';
import { isAuthorized$ } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { createOfficialClientStoreAdapter } from './shared-client-store-adapter';
import { createOfficialTraderWebSocket } from './shared-session-adapter';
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
        const coreStore = new OfficialCoreRootStore() as unknown as Record<string, any>;
        coreStore.client = createOfficialClientStoreAdapter(
            tradegrindClient as any,
            coreStore.client,
            () => authorizationState.get()
        );

        cachedPassthrough = {
            root_store: coreStore,
            WS: createOfficialTraderWebSocket() as unknown as Record<string, any>,
        };
        cachedClient = tradegrindClient;
    }

    return cachedPassthrough;
};

const OfficialDTrader = () => {
    const { client } = useStore();
    const passthrough = useMemo(() => getPassthrough(client), [client]);

    return (
        <div className='tg-official-dtrader'>
            <MemoryRouter initialEntries={['/']}>
                <OfficialTrader passthrough={passthrough as any} />
            </MemoryRouter>
        </div>
    );
};

export default OfficialDTrader;
