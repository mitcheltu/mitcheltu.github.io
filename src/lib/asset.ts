/**
 * Prefix for files served from /public. Empty on a normal deploy; on GitHub
 * Pages the site lives under /<repo>, which Next adds to its own routes and
 * bundles but not to plain URL strings, so those go through `asset()`.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const asset = (path: string) => `${BASE_PATH}${path}`;
