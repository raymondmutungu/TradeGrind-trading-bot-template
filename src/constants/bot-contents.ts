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
    BOT_BUILDER: 1,
    CHART: 2,
    MARKET_SCANNER: 3,
    GOLD_SCANNER: 4,
    ENTRY_SCANNER: 5,
    TUTORIAL: 6,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = ['id-dbot-dashboard', 'id-bot-builder', 'id-charts', 'id-market-scanner', 'id-gold-scanner', 'id-entry-scanner', 'id-tutorials'];

export const DEBOUNCE_INTERVAL_TIME = 500;
