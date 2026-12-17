/**
 * Compatibility boundary for Deriv's official core BinarySocket imports.
 *
 * This is intentionally NOT a socket implementation. It delegates to the
 * TradeGrind session adapter and refuses every operation that would create,
 * close, or switch an independent connection. The official source bundler must
 * alias its _common/base/socket_base module to this file before the trader is
 * mounted.
 */
import { createOfficialTraderWebSocket, getTradeGrindApi } from './shared-session-adapter';

const sharedWs = createOfficialTraderWebSocket();

const rejectIndependentSocketLifecycle = (): never => {
    throw new Error(
        'Official DTrader socket lifecycle is disabled. TradeGrind owns the active Deriv connection and account session.'
    );
};

const getReadyState = () => getTradeGrindApi().connection?.readyState;

const SharedBinarySocket = {
    // BinarySocketBase compatibility used by official core utilities.
    get: () => getTradeGrindApi(),
    getSocket: () => getTradeGrindApi().connection,
    isReady: () => getReadyState() === 1,
    isClose: () => getReadyState() === undefined || getReadyState() === 2 || getReadyState() === 3,
    hasReadyState: (...states: number[]) => states.includes(Number(getReadyState())),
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
    forgetAll: (stream: string) => sharedWs.forgetAll(stream),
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

    // These methods are deliberately blocked: they would let official DTrader
    // replace or terminate the TradeGrind-owned account connection.
    init: rejectIndependentSocketLifecycle,
    openNewConnection: rejectIndependentSocketLifecycle,
    close: rejectIndependentSocketLifecycle,
    closeAndOpenNewConnection: rejectIndependentSocketLifecycle,
    handleAccountTypeChange: rejectIndependentSocketLifecycle,
    clear: rejectIndependentSocketLifecycle,
    setWSUrl: rejectIndependentSocketLifecycle,
};

export default SharedBinarySocket;
