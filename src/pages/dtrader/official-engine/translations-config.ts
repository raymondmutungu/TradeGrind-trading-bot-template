/**
 * Resolve an explicitly configured translation catalogue origin.
 *
 * The official Deriv shell passes an empty string when no deployment
 * override is configured; the translations package then uses its own
 * supported default endpoint. Hardcoding a host here caused the embedded
 * trader to request a missing /translations/en.json resource.
 */
export const resolveTranslationsCdnUrl = (configuredUrl?: string): string =>
    configuredUrl?.trim().replace(/\/+$/, '') || '';
