type TTabsTitle = {
    [key: string]: string | number;
};

type TDashboardTabIndex = {
    [key: string]: number;
};

export const tabs_title: TTabsTitle = Object.freeze({
    WORKSPACE: 'Workspace',
    CHART: 'Chart',
});

export const DBOT_TABS: TDashboardTabIndex = Object.freeze({
    DASHBOARD: 0,
    DTRADER: 1,
    BOT_BUILDER: 2,
    CHART: 3,
    MARKET_SCANNER: 4,
    TUTORIAL: 5,
    FREE_BOTS: 6,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = ['id-dbot-dashboard', 'id-dtrader', 'id-bot-builder', 'id-charts', 'id-market-scanner', 'id-tutorials', 'id-free-bots'];

export const DEBOUNCE_INTERVAL_TIME = 500;
