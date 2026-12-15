import { FreeBot } from './catalog';

const RAW_ROOT = 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/Bots_XML/';
const BLOB_ROOT = 'https://github.com/alanvito1/ORSTAC/blob/master/Bots_XML/';

// Held back by the full XML scan: these are malformed files or non-Blockly documents.
const INVALID_ORSTAC_FILES = new Set([
    'I/IQ option boss pro.xml',
    'M/Mod 61.xml',
    'H/Halloween-v100.xml',
    'F/Free Mega Top 2.0 Call e Put.xml',
    'F/Free_Binary_Bot (25).xml',
    'C/[Content_Types].xml',
]);

// Use the full GitHub tree rather than the curated markdown index. The index
// omits hundreds of XML files that are present in Bots_XML.
export const parseOrstacTree = (payload: { tree?: Array<{ path?: string; type?: string }> }): FreeBot[] => {
    if (!payload || !Array.isArray(payload.tree)) throw new Error('ORSTAC repository tree response is invalid.');
    const seen = new Set<string>();
    const bots: FreeBot[] = [];
    payload.tree.forEach(entry => {
        const path = entry.path || '';
        if (entry.type !== 'blob' || !path.startsWith('Bots_XML/') || !/\.xml$/i.test(path)) return;
        const decoded = path.slice('Bots_XML/'.length);
        if (INVALID_ORSTAC_FILES.has(decoded)) return;
        const name = decoded.split('/').pop() || decoded;
        if (/forex|\bfx\b|usd[_ -]?jpy|eur[_ -]?usd/i.test(name)) return;
        const key = decoded.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        const encoded = decoded.split('/').map(encodeURIComponent).join('/');
        bots.push({
            id: 'orstac-' + encodeURIComponent(decoded).toLowerCase(),
            name: name.replace(/\.xml$/i, ''),
            creator: 'ORSTAC public collection',
            repository: 'alanvito1/ORSTAC',
            sourceUrl: BLOB_ROOT + encoded,
            rawUrl: RAW_ROOT + encoded,
            market: 'Inspect original XML',
            contract: 'Inspect after loading',
            symbol: 'Configured in original XML',
            description: 'Original Deriv DBot XML from the MIT-licensed ORSTAC collection. Contract settings, block compatibility and stake progression have not yet been individually reviewed.',
            sourceStatus: 'source-found-review-pending',
            demoTestStatus: 'not-tested',
            licenseLabel: 'MIT',
        });
    });
    return bots;
};
