import { resolveTranslationsCdnUrl } from './translations-config';

describe('DTrader translation CDN configuration', () => {
    it('leaves the CDN unset when no deployment override is configured', () => {
        expect(resolveTranslationsCdnUrl()).toBe('');
        expect(resolveTranslationsCdnUrl('')).toBe('');
    });

    it('normalizes a configured CDN URL', () => {
        expect(resolveTranslationsCdnUrl(' https://cdn.example.com/// ')).toBe('https://cdn.example.com');
    });
});
