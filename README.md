<img width="1672" height="941" alt="Offer Toolkit Dark Mode Hero" src="https://github.com/user-attachments/assets/92f7359c-4706-4b7f-b7ec-6a92e51e31f4" />

# ChatGPT Offer Toolkit

[![Download for Chrome](https://img.shields.io/github/v/release/hoangsvit/chatgpt-offer-toolkit?label=Download%20Chrome&logo=googlechrome&logoColor=white&color=4285F4)](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest/download/chrome.zip)
[![Download for Edge](https://img.shields.io/github/v/release/hoangsvit/chatgpt-offer-toolkit?label=Download%20Edge&color=0078D4)](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest/download/chrome.zip)
[![Download Firefox test build](https://img.shields.io/github/v/release/hoangsvit/chatgpt-offer-toolkit?label=Download%20Firefox%20test&logo=firefoxbrowser&logoColor=white&color=E66000)](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest/download/firefox-unsigned.zip)

A Chrome, Edge, and Firefox extension that checks ChatGPT **Personal (Plus)** and **Business** offers together. It helps eligible users generate a Business checkout link or continue to the official Plus offer on ChatGPT. Built by [ePlus.DEV](https://eplus.dev) as an independent project.

The popup follows the browser language. It supports English, Vietnamese, Hindi, Indonesian, Malay, Spanish, Brazilian Portuguese, French, Japanese, and Simplified Chinese. Some detailed error messages use English.

[Release notes and all downloads](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest) · [Report an issue](https://github.com/hoangsvit/chatgpt-offer-toolkit/issues/new/choose) · [Contribute](CONTRIBUTING.md)

## Install

Once the listings are available, you can install from the
[Chrome Web Store](https://chromewebstore.google.com/detail/iiinoehaopmmhfbacmbeaplimfjlgpnk)
or [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/chatgpt-offer-toolkit/)
(Firefox desktop 140+). If a listing is still under review, use GitHub Releases.

On Chrome or Edge, switch from an unpacked copy to the store for automatic
updates. Disable the unpacked copy to avoid running two copies. Signed Firefox
installs from GitHub already receive native updates when enabled. No switch is
needed. The GitHub Firefox version has an extra `.1` to distinguish the two
signing channels, for example `1.2.0.1` for release `v1.2.0`.

Or download the package for your browser from **Assets** on GitHub Releases:

| Browser | Package | Steps |
| --- | --- | --- |
| Chrome or Edge | `chrome.zip` | Extract the ZIP. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, then choose **Load unpacked** and select the folder containing `manifest.json`. |
| Firefox | `firefox.xpi`, when available | In `about:addons`, open the gear menu, choose **Install Add-on From File**, and select the XPI. |
| Firefox temporary testing | `firefox-unsigned.zip` | Extract the ZIP. In `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select `manifest.json`. Restarting Firefox removes the temporary install. |

## Use

1. Sign in at [ChatGPT](https://chatgpt.com), open your personal workspace, and click the extension icon.
2. Review both results in **Account eligibility**. Expand **Details** for the reason or use the refresh button to check both again.
3. Choose one of the three compact tabs below the results (Business 5 is selected by default). Only the selected offer is shown.
   - **Personal (Plus)** verifies the assigned offer and gives you a link to continue in ChatGPT.
   - **Business 5** uses the workspace name, seats, billing country, and currency in **Settings**. When eligible, select **Generate checkout link**.
   - **Business 1** opens the separate official promo-code page; its eligibility is checked on ChatGPT, not by the team checkout generator.
4. Review the amount due today and renewal terms on the official checkout before paying.

### Official promotional links

- [ChatGPT Plus — first month free](https://chatgpt.com/explore/plus?promo_campaign=plus-1-month-free)
- [ChatGPT Business — 5 standard seats free in the first month](https://chatgpt.com/?promo_campaign=team-1-month-free)
- [ChatGPT Business — 1 seat free in the first month](https://chatgpt.com/pricing/offers?promoCode=WTHH7YCT5WGTRD6H) (separate promo-code offer; check eligibility directly on ChatGPT, not via the team checkout generator).

These offers depend on account eligibility and campaign availability. Opening a promotional link does not confirm eligibility, seat coverage, or the amount due today. The extension keeps the existing verified checkout flow and provides these links separately.

### Toolbar badge

| Badge | Color | Meaning |
| --- | --- | --- |
| `2/2` | Green | Both Plus and Business offers are eligible. |
| `P+` | Green | Plus is the only offer confirmed eligible. |
| `B+` | Green | Business is the only offer confirmed eligible. |
| `…` | Gray | The extension is checking or waiting for the page checker. |
| `?` | Gray | At least one result is unknown and neither offer is confirmed eligible. |
| `NO` | Red or gray | Red means both offers were explicitly denied. Gray means neither is eligible and at least one offer is absent or already redeemed. |
| `USED` | Gray | Both offers were already redeemed. |
| `OFF` | Gray | The active tab is outside ChatGPT. |

Hover over the toolbar icon for each plan's status.

## Update

Store installs update automatically through the Chrome Web Store / Firefox
Add-ons, and the store build contains no update checker. The notes below
apply to the GitHub-distributed build.

The popup shows the new version with options to open its GitHub release or **Skip this version**. Skipping hides that notice until a different version is available. You can still open the release from **Settings → Software updates**, which shows the installed version, latest release, and last check time. Use **Check now** to refresh.

On Chrome or Edge, replace the files in the existing unpacked folder and click **Reload** on the extensions page. Signed Firefox builds can update through Firefox.

## Project links

- [Development, contribution and release guide](CONTRIBUTING.md)
- [Installation and update notes included with each release](.github/release-notes.md)
- [BeUI and Allo credits](entrypoints/popup/beui/UPSTREAM.md)

Session credentials stay in memory and are sent only to ChatGPT. The extension does not store checkout links, send telemetry, or submit payments. See the [Privacy Policy](PRIVACY.md).

## Disclaimer

ChatGPT Offer Toolkit is an independent project by ePlus.DEV. It is not affiliated with, endorsed by, or sponsored by OpenAI. ChatGPT is a trademark of OpenAI.
