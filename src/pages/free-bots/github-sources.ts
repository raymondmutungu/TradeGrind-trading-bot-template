import { FreeBot } from './catalog';

const RAW_ROOT = 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/Bots_XML/';
const BLOB_ROOT = 'https://github.com/alanvito1/ORSTAC/blob/master/Bots_XML/';

const externalCollections = [
    { repository: 'DerivBots/Free-Dbots', branch: 'main', license: 'No LICENSE file found' },
    { repository: 'kenikiara/Deriv-bots', branch: 'main', license: 'MIT' },
    { repository: 'roman-salvatore/superfree-binary-bot', branch: 'master', license: 'No LICENSE file found' },
];

const makeBot = (name: string, path: string, repository: string, branch: string, license: string): FreeBot => {
    const encodedPath = path.split('/').map(encodeURIComponent).join('/');
    const rawRoot = 'https://raw.githubusercontent.com/' + repository + '/' + branch + '/';
    const blobRoot = 'https://github.com/' + repository + '/blob/' + branch + '/';
    return {
        id: 'github-' + encodeURIComponent(repository + '/' + path),
        name,
        creator: repository,
        repository,
        sourceUrl: blobRoot + encodedPath,
        rawUrl: rawRoot + encodedPath,
        market: 'Inspect original XML',
        contract: 'Inspect after loading',
        symbol: 'Configured in original XML',
        description: 'Original Deriv DBot XML from the listed GitHub repository. The strategy is not rewritten; verify its market, contract, stake progression and stop rules before running.',
        sourceStatus: 'source-found-review-pending',
        demoTestStatus: 'not-tested',
        licenseLabel: license,
    };
};

export const parseOrstacIndex = (markdown: string): FreeBot[] => {
    const bots: FreeBot[] = [];
    const seen = new Set<string>();
    const pattern = /^\s*-\s+\[(?:\*\*)?(.+?)(?:\*\*)?\]\((\.\.\/Bots_XML\/[^)]+\.xml)\)\s*$/gm;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(markdown)) !== null) {
        const name = match[1].replace(/^\*\*|\*\*$/g, '').trim();
        const relative = match[2].replace(/^\.\.\/Bots_XML\//, '');
        let decoded = relative;
        try { decoded = decodeURIComponent(relative); } catch { /* preserve published path */ }
        if (/forex|\bfx\b|usd[_ -]?jpy|eur[_ -]?usd/i.test(name)) continue;
        const key = decoded.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const encoded = decoded.split('/').map(encodeURIComponent).join('/');
        bots.push({
            id: 'orstac-index-' + key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
            name,
            creator: 'ORSTAC public collection',
            repository: 'alanvito1/ORSTAC',
            sourceUrl: BLOB_ROOT + encoded,
            rawUrl: RAW_ROOT + encoded,
            market: 'Inspect original XML',
            contract: 'Inspect after loading',
            symbol: 'Configured in original XML',
            description: 'Original Deriv DBot XML from the MIT-licensed ORSTAC collection. Contract settings and stake progression have not yet been individually reviewed.',
            sourceStatus: 'source-found-review-pending',
            demoTestStatus: 'not-tested',
            licenseLabel: 'MIT',
        });
    }
    return bots;
};

export const fetchExternalGitHubBots = async (): Promise<FreeBot[]> => {
    const results = await Promise.allSettled(externalCollections.map(async source => {
        const url = 'https://api.github.com/repos/' + source.repository + '/git/trees/' + source.branch + '?recursive=1';
        const response = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
        if (!response.ok) throw new Error(source.repository + ' returned HTTP ' + response.status);
        const data = await response.json();
        return (data.tree || [])
            .filter((entry: { type: string; path: string }) =>
                entry.type === 'blob' &&
                /\.xml$/i.test(entry.path) &&
                !/forex|\bfx\b|usd[_ -]?jpy|eur[_ -]?usd|multipliers/i.test(entry.path)
            )
            .map((entry: { path: string }) => makeBot(
                entry.path.split('/').pop() || entry.path,
                entry.path,
                source.repository,
                source.branch,
                source.license
            ));
    }));
    return results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
};
