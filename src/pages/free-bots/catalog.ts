/**
 * Verified original Deriv DBot XML sources.
 * ORSTAC and kenikiara/Deriv-bots are MIT licensed. Other indexed sources stay
 * hosted by their authors and are loaded directly from GitHub without rewriting.
 */
export type FreeBot = {
    id: string;
    name: string;
    creator: string;
    repository: string;
    sourceUrl: string;
    rawUrl: string;
    market: string;
    contract: string;
    symbol: string;
    description: string;
    sourceStatus: 'source-inspected' | 'source-found-review-pending';
    licenseLabel?: string;
    riskGrade?: 'A' | 'B' | 'C' | 'D';
    demoTestStatus: 'not-tested';
    loadTestStatus?: 'loaded' | 'pending';
};

export const FEATURED_BOTS: FreeBot[] = [
    {
        id: 'orstac-candlestick-v2',
        name: 'Candlestick v2',
        creator: 'ORSTAC collection',
        repository: 'alanvito1/ORSTAC',
        sourceUrl: 'https://github.com/alanvito1/ORSTAC/blob/master/champions/Candlestick%20v2.xml',
        rawUrl: 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/champions/Candlestick%20v2.xml',
        market: 'Synthetic Indices',
        contract: 'Rise/Fall',
        symbol: 'Volatility 10 Index (R_10)',
        description: 'Original XML, hand-audited: candle patterns with EMA/RSI filters, Soros-style stake increase after wins, session loss and profit stops.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
        licenseLabel: 'MIT',
        riskGrade: 'B',
    },
    {
        id: 'orstac-safe-profit-pro',
        name: 'Safe Profit Pro',
        creator: 'ORSTAC collection',
        repository: 'alanvito1/ORSTAC',
        sourceUrl: 'https://github.com/alanvito1/ORSTAC/blob/master/champions/safe%20profit%20pro.xml',
        rawUrl: 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/champions/safe%20profit%20pro.xml',
        market: 'Synthetic Indices',
        contract: 'Rise/Fall',
        symbol: 'Volatility 100 Index (R_100)',
        description: 'Original XML, hand-audited: EMA/RSI/MACD confluence, capped martingale step table, session loss limit and profit target.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
        licenseLabel: 'MIT',
        riskGrade: 'C',
    },
    {
        id: 'orstac-rise-fall-consistent',
        name: 'Rise-Fall — Consistent — Trends',
        creator: 'ORSTAC collection',
        repository: 'alanvito1/ORSTAC',
        sourceUrl: 'https://github.com/alanvito1/ORSTAC/blob/master/champions/Rise-Fall%20-%20Consistent%20-%20Trends.xml',
        rawUrl: 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/champions/Rise-Fall%20-%20Consistent%20-%20Trends.xml',
        market: 'Synthetic Indices',
        contract: 'Rise/Fall',
        symbol: 'Volatility 50 Index (R_50)',
        description: 'Original XML, hand-audited: approximately 2.07x stake escalation after losses and no session loss limit. High-risk progression.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
        licenseLabel: 'MIT',
        riskGrade: 'D',
    },
];

export const ORSTAC_INDEX_URL = 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/docs/ROBOTS_INDEX.md';
