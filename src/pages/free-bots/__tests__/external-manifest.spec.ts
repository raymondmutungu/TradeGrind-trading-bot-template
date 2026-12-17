import { EXTERNAL_GITHUB_BOTS } from '../external-manifest';

describe('BotX Free Bots manifest', () => {
    it('keeps CHOSEN DOLLAR PRINTER FX visible when its XML is configured for a synthetic index', () => {
        const bot = EXTERNAL_GITHUB_BOTS.find(
            item =>
                item.repository === 'raymondmutungu/Deriv-Trading-BotX' &&
                item.name === 'CHOSEN DOLLAR PRINTER FX📉📉📉📈📈📈.xml'
        );

        expect(bot).toBeDefined();
        expect(bot?.rawUrl).toContain('CHOSEN%20DOLLAR%20PRINTER%20FX');
    });
});
