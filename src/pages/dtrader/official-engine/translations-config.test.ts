import { resolveTranslationsCdnUrl } from './translations-config';

describe('DTrader translation CDN configuration', () => {
    it('uses Deriv hosted translations when no CDN override is configured', () => {
        expect(resolveTranslationsCdnUrl()).toBe('https://translations.deriv.com');
        expect(resolveTranslationsCdnUrl('')).toBe('https://translations.deriv.com');
    });

    it('normalizes a configured CDN URL', () => {
        expect(resolveTranslationsCdnUrl(' https://cdn.example.com/// ')).toBe('https://cdn.example.com');
    });
});
