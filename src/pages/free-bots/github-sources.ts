import { FreeBot } from './catalog';

const RAW_ROOT = 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/Bots_XML/';
const BLOB_ROOT = 'https://github.com/alanvito1/ORSTAC/blob/master/Bots_XML/';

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
