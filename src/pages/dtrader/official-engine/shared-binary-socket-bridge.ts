/**
 * Compatibility boundary for Deriv's official core BinarySocket imports.
 *
 * This is intentionally NOT a socket implementation. It delegates to the
 * TradeGrind session adapter and refuses every operation that would create,
 * close, or switch an independent connection. The official source bundler must
 * alias its _common/base/socket_base module to this file before the trader is
 * mounted.
 */
import { api_base } from '@/external/bot-skeleton';
import { createOfficialTraderWebSocket, getDemoOnlyPurchaseErrorResponse, getTradeGrindApi } from './shared-session-adapter';

const sharedWs = createOfficialTraderWebSocket();

const rejectIndependentSocketLifecycle = (): never => {
    throw new Error(
        'Official DTrader socket lifecycle is disabled. TradeGrind owns the active Deriv connection and account session.'
    );
};

const availability = { is_up: true, is_updating: false, is_down: false };
const getReadyState = () => (api_base.api as any)?.connection?.readyState as number | undefined;
const getSocket = () => (api_base.api as any)?.connection;
const getAvailability = () => availability;

const SharedBinarySocket = {
    // BinarySocketBase compatibility used by official core utilities.
    get: () => api_base.api,
    getSocket,
    isReady: () => getReadyState() === 1,
    isClose: () => getReadyState() === undefined || getReadyState() === 2 || getReadyState() === 3,
    hasReadyState: (...states: number[]) => {
        const readyState = getReadyState();
        return readyState !== undefined && states.includes(readyState);
    },
    availability,
    getAvailability,
    isSiteDown: (status: string) => /^down$/i.test(status),
    isSiteUpdating: (status: string) => /^updating$/i.test(status),
    setAvailability: (status: string) => {
        availability.is_up = /^up$/i.test(status);
        availability.is_updating = /^updating$/i.test(status);
        availability.is_down = /^down$/i.test(status);
    },
    blockRequest: (value: unknown) => (api_base.api as any)?.blockRequest?.(value),
    get cache() { return (api_base.api as any)?.cache; },
    sendBuffered: () => undefined,

    // The official engine may observe reconnects, but may not own them.
    setOnReconnect: sharedWs.setOnReconnect,
    removeOnReconnect: sharedWs.removeOnReconnect,
    setOnDisconnect: sharedWs.setOnDisconnect,
    removeOnDisconnect: sharedWs.removeOnDisconnect,

    // Trading and market data are routed through the current TradeGrind API.
    activeSymbols: sharedWs.activeSymbols,
    authorized: sharedWs.authorized,
    buy: sharedWs.buy,
    sell: sharedWs.sell,
    cancelContract: sharedWs.cancelContract,
    contractUpdate: sharedWs.contractUpdate,
    contractUpdateHistory: sharedWs.contractUpdateHistory,
    forget: sharedWs.forget,
    forgetAll: (...streams: string[]) => sharedWs.forgetAll(...streams),
    forgetStream: sharedWs.forgetStream,
    getTicksHistory: sharedWs.getTicksHistory,
    portfolio: sharedWs.portfolio,
    profitTable: sharedWs.profitTable,
    statement: sharedWs.statement,
    subscribeBalance: sharedWs.subscribeBalance,
    subscribeProposal: sharedWs.subscribeProposal,
    subscribeProposalOpenContract: sharedWs.subscribeProposalOpenContract,
    subscribeTicks: sharedWs.subscribeTicks,
    subscribeTicksHistory: sharedWs.subscribeTicksHistory,
    subscribeTransaction: sharedWs.subscribeTransaction,
    storage: sharedWs.storage,
    time: sharedWs.time,
    tradingTimes: sharedWs.tradingTimes,
    wait: sharedWs.wait,
    send: sharedWs.send,
    subscribe: sharedWs.subscribe,

    // These methods are deliberately blocked: they would let official DTrader
    // replace or terminate the TradeGrind-owned account connection.
    init: () => undefined,
    openNewConnection: rejectIndependentSocketLifecycle,
    close: rejectIndependentSocketLifecycle,
    closeAndOpenNewConnection: rejectIndependentSocketLifecycle,
    handleAccountTypeChange: rejectIndependentSocketLifecycle,
    clear: () => undefined,
    setWSUrl: rejectIndependentSocketLifecycle,
    getWSUrl: () => getSocket()?.url,
    getPublicWSUrl: () => undefined,
    buyAndSubscribe: (request: Record<string, unknown>) => {
        const blockedResponse = getDemoOnlyPurchaseErrorResponse(request);
        if (blockedResponse) return Promise.resolve(blockedResponse);

        return new Promise((resolve, reject) => {
            let subscription: { unsubscribe?: () => void } | undefined;
            subscription = getTradeGrindApi().subscribe(request).subscribe(
                (response: unknown) => {
                    subscription?.unsubscribe?.();
                    resolve(response);
                },
                (error: unknown) => {
                    subscription?.unsubscribe?.();
                    reject(error);
                }
            );
        });
    },
};

export default SharedBinarySocket;
