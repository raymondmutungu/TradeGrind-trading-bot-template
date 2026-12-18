const { existsSync, readFileSync, writeFileSync, rmSync } = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const officialRoot = path.join(root, 'vendor', 'dtrader-template');
const officialPackage = path.join(officialRoot, 'package.json');
const officialLock = path.join(officialRoot, 'package-lock.json');

if (!existsSync(officialPackage) || !existsSync(officialLock)) {
    console.log('Initializing the pinned official Deriv DTrader Git submodule…');
    // Render can leave a partial, non-empty directory after an interrupted
    // submodule checkout. Git refuses to clone over it; remove only this
    // generated vendor checkout before retrying the pinned submodule update.
    rmSync(officialRoot, { recursive: true, force: true });
    execFileSync('git', ['submodule', 'update', '--init', '--recursive', 'vendor/dtrader-template'], {
        cwd: root,
        stdio: 'inherit',
    });
}

if (!existsSync(officialPackage) || !existsSync(officialLock)) {
    throw new Error('The official Deriv DTrader submodule could not be initialized.');
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

console.log('Installing the pinned official Deriv DTrader workspace dependencies…');
execFileSync(npm, ['ci', '--prefix', officialRoot], {
    cwd: root,
    stdio: 'inherit',
});

// Fail the build early if the pinned SmartCharts package does not contain
// the Flutter runtime files that the browser loads from /js/dtrader-smartcharts/chart.
const smartChartsChartRoot = path.join(
    officialRoot,
    'node_modules/@deriv-com/smartcharts-champion/dist/chart'
);
for (const asset of [
    'canvaskit/chromium/canvaskit.js',
    'canvaskit/chromium/canvaskit.wasm',
    'main.dart.js',
]) {
    if (!existsSync(path.join(smartChartsChartRoot, asset))) {
        throw new Error(`Pinned SmartCharts Flutter asset is missing: chart/${asset}`);
    }
}


const patchSvgComponentImport = (relativeFile, componentName, svgImport, localImport) => {
    const file = path.join(officialRoot, relativeFile);
    if (!existsSync(file)) {
        throw new Error(`Pinned DTrader source file is missing: ${relativeFile}`);
    }
    const source = readFileSync(file, 'utf8');
    const originalImport = `import ${componentName} from '${svgImport}';`;
    const replacementImport = `import ${componentName} from '${localImport}';`;
    if (source.includes(originalImport)) {
        writeFileSync(file, source.replace(originalImport, replacementImport));
        console.log(`Patched DTrader SVG component import: ${relativeFile}`);
    } else if (!source.includes(replacementImport)) {
        throw new Error(`Could not safely patch SVG component import in ${relativeFile}`);
    }
};

patchSvgComponentImport(
    'packages/trader/src/AppV2/Components/TradeTypesSelector/trade-types-selector.tsx',
    'GridIcon',
    'Assets/SvgComponents/ic-grid.svg',
    '../../../../../../../../src/pages/dtrader/official-engine/official-grid-icon'
);
patchSvgComponentImport(
    'packages/trader/src/AppV2/Components/Guide/guide.tsx',
    'ImageGuide',
    'Assets/SvgComponents/trade_explanations/img-guide.svg',
    '../../../../../../../../src/pages/dtrader/official-engine/official-guide-icon'
);


const patchSourceText = (relativeFile, originalText, replacementText) => {
    const file = path.join(officialRoot, relativeFile);
    if (!existsSync(file)) {
        throw new Error(`Pinned DTrader source file is missing: ${relativeFile}`);
    }
    const source = readFileSync(file, 'utf8');
    if (source.includes(originalText)) {
        writeFileSync(file, source.replace(originalText, replacementText));
        console.log(`Patched DTrader portal bootstrap: ${relativeFile}`);
    } else if (!source.includes(replacementText)) {
        throw new Error(`Could not safely patch portal bootstrap in ${relativeFile}`);
    }
};

// The official DTrader chart hook independently requests active symbols even
// though TradeGrind already supplies the same catalogue through useActiveSymbols.
// Run this fallback after the hook's initial fetch effect so that a stalled
// duplicate request cannot leave the chart in its loading state.
patchSourceText(
    'packages/trader/src/Modules/SmartChart/Hooks/useSmartChartsAdapter.ts',
    '    // Memoized getQuotes function',
    `    // Use TradeGrind's already-loaded active-symbol catalogue as a fallback.
    // The embedded chart must not remain blocked by a duplicate catalogue request.
    React.useEffect(() => {
        if (!Array.isArray(activeSymbols) || activeSymbols.length === 0) return;
        const rawActiveSymbols = toJS(activeSymbols);
        rawDataRef.current = {
            ...rawDataRef.current,
            rawActiveSymbols,
        };
        const enrichedSymbols = enrichActiveSymbols(rawActiveSymbols, rawDataRef.current.rawTradingTimes).map((item: any) => {
            // SmartCharts sorts active symbols by submarket_display_name using
            // localeCompare(). Older/incomplete API catalogue entries can omit
            // display metadata, which crashes the entire chart during _initChart.
            const marketName =
                typeof item.market_display_name === 'string' && item.market_display_name.trim()
                    ? item.market_display_name.trim()
                    : typeof item.market === 'string' && item.market.trim()
                      ? item.market.trim()
                      : 'Other';
            const submarketName =
                typeof item.submarket_display_name === 'string' && item.submarket_display_name.trim()
                    ? item.submarket_display_name.trim()
                    : typeof item.submarket === 'string' && item.submarket.trim()
                      ? item.submarket.trim()
                      : marketName;
            const displayName =
                typeof item.display_name === 'string' && item.display_name.trim()
                    ? item.display_name.trim()
                    : typeof item.symbol === 'string'
                      ? item.symbol
                      : '';
            // SmartCharts derives decimal_places with item.pip.toString().
            // TradeGrind's shared active-symbol store can omit pip on some
            // normalized catalogue entries. Preserve a real pip when present;
            // otherwise derive it from explicit decimal_places, with a
            // conservative two-decimal fallback for incomplete metadata.
            const sourcePip = Number(item.pip);
            const sourceDecimalPlaces = Number(item.decimal_places);
            const pip =
                Number.isFinite(sourcePip) && sourcePip > 0
                    ? sourcePip
                    : Number.isInteger(sourceDecimalPlaces) &&
                        sourceDecimalPlaces >= 0 &&
                        sourceDecimalPlaces <= 12
                      ? Number((10 ** -sourceDecimalPlaces).toFixed(12))
                      : 0.01;
            return {
                ...item,
                market_display_name: marketName,
                submarket_display_name: submarketName,
                display_name: displayName,
                pip,
            };
        });
        setChartData(previous => ({
            ...previous,
            activeSymbols: enrichedSymbols,
            tradingTimes: previous.tradingTimes ?? {},
        }));
        setIsLoading(false);
        setError(null);
    }, [activeSymbols]);

    // Memoized getQuotes function`
);
 
// SmartCharts 1.9.14 re-shows its loader when the translation language changes
// after initial chart load. That leaves "Retrieving Chart Data..." over a chart
// whose history request has already succeeded. Upstream removed this effect;
// keep the hook slot but make it inert in the pinned compiled bundle.
const smartChartsPackageJson = JSON.parse(
    readFileSync(path.join(officialRoot, 'node_modules/@deriv-com/smartcharts-champion/package.json'), 'utf8')
);
if (smartChartsPackageJson.version !== '1.9.14') {
    throw new Error(`Expected pinned SmartCharts 1.9.14, found ${smartChartsPackageJson.version}`);
}
patchSourceText(
    'node_modules/@deriv-com/smartcharts-champion/dist/smartcharts.js',
    'a().useEffect(()=>{H&&H!==Ur.lang&&!R&&B?.()},[Ur.lang]);',
    'a().useEffect(()=>{},[Ur.lang]);'
);

patchSourceText(
    'packages/trader/src/AppV2/Containers/AppShell/app-shell.tsx',
    `const AppShell = observer(() => {`,
    `const AppShell = observer(() => {
    const [is_portal_ready, setIsPortalReady] = React.useState(false);
    React.useEffect(() => {
        setIsPortalReady(true);
    }, []);`
);
patchSourceText(
    'packages/trader/src/AppV2/Containers/AppShell/app-shell.tsx',
    `<div className='app-shell__main-content'>
                <Router />
            </div>`,
    `<div id='app_contents' className='app-shell__main-content'>
                {is_portal_ready && <Router />}
            </div>`
);

// Preview-only diagnostics for the pinned SmartCharts chart initialization path.
patchSourceText(
    'packages/trader/src/AppV2/Containers/Chart/trade-chart.tsx',
    "    const barriers: ChartBarrierStore[] = main_barrier ? [main_barrier, ...extra_barriers] : extra_barriers;",
    `    if (typeof window !== 'undefined') {
        (window as any).__TG_SMARTCHART_DIAG__ = {
            symbol,
            activeSymbolCount: chartData?.activeSymbols?.length || 0,
            hasSymbol: Boolean(chartData?.activeSymbols?.some((item: any) => item.symbol === symbol)),
            sampleSymbols: (chartData?.activeSymbols || []).slice(0, 12).map((item: any) => item.symbol),
            isLoading,
            error: error?.message || null,
            isSocketOpened: is_socket_opened,
            currentLanguage: current_language,
        };
    }
    const tracedGetQuotes = React.useCallback(async (params: any) => {
        const startedAt = Date.now();
        try {
            const result = await getQuotes(params);
            if (typeof window !== 'undefined') {
                const target = window as any;
                target.__TG_SMARTCHART_QUOTE_REQUESTS__ = [
                    ...(target.__TG_SMARTCHART_QUOTE_REQUESTS__ || []),
                    { params, startedAt, completedAt: Date.now(), ok: true, historyCount: result?.history?.prices?.length || 0, candleCount: result?.candles?.length || 0 },
                ].slice(-30);
            }
            return result;
        } catch (error) {
            if (typeof window !== 'undefined') {
                const target = window as any;
                target.__TG_SMARTCHART_QUOTE_REQUESTS__ = [
                    ...(target.__TG_SMARTCHART_QUOTE_REQUESTS__ || []),
                    { params, startedAt, completedAt: Date.now(), ok: false, error: (error as Error)?.message || String(error) },
                ].slice(-30);
            }
            throw error;
        }
    }, [getQuotes]);
    const tracedSubscribeQuotes = React.useCallback((params: any, callback: any) => {
        if (typeof window !== 'undefined') {
            const target = window as any;
            target.__TG_SMARTCHART_SUBSCRIBE_REQUESTS__ = [
                ...(target.__TG_SMARTCHART_SUBSCRIBE_REQUESTS__ || []),
                { params, at: Date.now() },
            ].slice(-30);
        }
        return subscribeQuotes(params, callback);
    }, [subscribeQuotes]);
    const barriers: ChartBarrierStore[] = main_barrier ? [main_barrier, ...extra_barriers] : extra_barriers;`
);
patchSourceText(
    'packages/trader/src/AppV2/Containers/Chart/trade-chart.tsx',
    '                getQuotes={getQuotes}',
    '                getQuotes={tracedGetQuotes}'
);
patchSourceText(
    'packages/trader/src/AppV2/Containers/Chart/trade-chart.tsx',
    '                subscribeQuotes={subscribeQuotes}',
    '                subscribeQuotes={tracedSubscribeQuotes}'
);

console.log('Official Deriv DTrader workspace dependencies are ready.');
