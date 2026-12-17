const { existsSync } = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const officialRoot = path.join(root, 'vendor', 'dtrader-template');
const officialPackage = path.join(officialRoot, 'package.json');
const officialLock = path.join(officialRoot, 'package-lock.json');

if (!existsSync(officialPackage) || !existsSync(officialLock)) {
    throw new Error(
        'The official Deriv DTrader source is missing. Initialize the vendor/dtrader-template Git submodule before building.'
    );
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

console.log('Installing the pinned official Deriv DTrader workspace dependencies…');
execFileSync(npm, ['ci', '--prefix', officialRoot], {
    cwd: root,
    stdio: 'inherit',
});

console.log('Official Deriv DTrader workspace dependencies are ready.');
