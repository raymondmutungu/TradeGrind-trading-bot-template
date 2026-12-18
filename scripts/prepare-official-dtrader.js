const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const officialRoot = path.join(root, 'vendor', 'dtrader-template');
const officialPackage = path.join(officialRoot, 'package.json');
const officialLock = path.join(officialRoot, 'package-lock.json');

if (!existsSync(officialPackage) || !existsSync(officialLock)) {
    console.log('Initializing the pinned official Deriv DTrader Git submodule…');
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

console.log('Official Deriv DTrader workspace dependencies are ready.');
