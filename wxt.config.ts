import { defineConfig } from 'wxt';
import pkg from './package.json';
import tailwindcss from '@tailwindcss/vite';

// Store flavor is opt-in via scripts/store-build.mjs (npm run zip:store).
// It removes everything that only exists for GitHub distribution: the update
// checker (alarms + api.github.com) and the self-hosted Firefox update_url,
// which AMO rejects for listed add-ons. Listed Firefox builds instead declare
// data_collection_permissions for the data sent to chatgpt.com.
declare const process: { env: Record<string, string | undefined> };
const storeBuild = process.env.WXT_STORE_BUILD === 'true';

export default defineConfig({
  manifest: ({ browser }) => ({
    // Keep the installed Firefox ID. AMO listed and unlisted uploads need
    // distinct versions, even when built from the same GitHub release tag.
    version: browser === 'firefox' && !storeBuild ? pkg.version + '.1' : pkg.version,
    name: 'ChatGPT Offer Toolkit',
    default_locale: 'en',
    description: '__MSG_extension_description__',
    short_name: 'Offer Toolkit',
    icons: {16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png', 96: 'icon/96.png', 128: 'icon/128.png'},
    action: {default_title: 'ChatGPT Offer Toolkit', default_icon: {16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png'}},
    permissions: storeBuild
      ? ['activeTab', 'scripting', 'storage']
      : ['activeTab', 'scripting', 'storage', 'alarms'],
    host_permissions: storeBuild
      ? ['https://chatgpt.com/*']
      : ['https://api.github.com/*', 'https://chatgpt.com/*'],
    ...(browser === 'firefox' ? {
      browser_specific_settings: {
        gecko: storeBuild
          ? {
              id: 'chatgpt-offer-toolkit@eplus.dev',
              strict_min_version: '140.0',
              data_collection_permissions: {
                required: ['authenticationInfo', 'personallyIdentifyingInfo', 'financialAndPaymentInfo'],
              },
            }
          : { id: 'chatgpt-offer-toolkit@eplus.dev', strict_min_version: '128.0', update_url: 'https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/download/firefox-updates/updates.json' },
      },
    } : { minimum_chrome_version: '102' }),
  }),
  vite: () => ({
    plugins: [tailwindcss()],
    build: { target: 'es2022' },
  }),
  zip: {
    // AMO sources zip only needs buildable source, not listing screenshots.
    excludeSources: ['artifacts/**', 'store/screenshots/**'],
  },
});
