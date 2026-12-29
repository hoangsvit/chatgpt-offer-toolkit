// Build flavor, decided at build time by scripts/store-build.mjs.
// Store builds (Chrome Web Store / Firefox Add-ons listed) must not carry the
// GitHub update checker: the stores deliver updates themselves, so the store
// flavor drops the alarms permission, the api.github.com host permission and
// the Firefox update_url. The default GitHub flavor keeps all of that.
export const STORE_BUILD = import.meta.env.WXT_STORE_BUILD === 'true';
