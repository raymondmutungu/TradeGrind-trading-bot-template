/**
 * Resolve the translation catalogue origin for the embedded official DTrader.
 *
 * Render does not publish a local /translations directory. When no explicit
 * deployment override is configured, use Deriv's hosted translation CDN.
 */
export const resolveTranslationsCdnUrl = (configuredUrl?: string): string =>
    configuredUrl?.trim().replace(/\/+$/, '') || 'https://translations.deriv.com';
