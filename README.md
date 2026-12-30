# ChatGPT Offer Toolkit

[![Install from the Chrome Web Store](https://img.shields.io/badge/Install-Chrome%20Web%20Store-1967D2?style=for-the-badge&logo=chromewebstore&logoColor=white)](https://chromewebstore.google.com/detail/iiinoehaopmmhfbacmbeaplimfjlgpnk)
[![Install from Firefox Add-ons](https://img.shields.io/badge/Install-Firefox%20Add--ons-C2410C?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/chatgpt-offer-toolkit/)
[![Latest GitHub release](https://img.shields.io/github/v/release/hoangsvit/chatgpt-offer-toolkit?style=for-the-badge&label=GitHub&logo=github&logoColor=white&color=24292F)](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest)

Check **ChatGPT Plus** and **Business** offers for the account you’re signed in to. The toolbar shows which offers are available. Open the popup to see why, review your billing details, or continue to checkout on ChatGPT.

[Install](#install) · [Quick start](#quick-start) · [Toolbar badge](#toolbar-badge) · [Updates](#updates) · [Privacy](PRIVACY.md) · [Report an issue](https://github.com/hoangsvit/chatgpt-offer-toolkit/issues/new/choose)

<img width="1672" height="941" alt="Offer Toolkit Dark Mode Hero" src="https://github.com/user-attachments/assets/92f7359c-4706-4b7f-b7ec-6a92e51e31f4" />

## Install

### From a browser store

Choose a store for automatic updates. A store may still show an earlier version while it reviews a release. If the listing is unavailable, use the [GitHub packages](#from-github-releases).

| Browser | Install |
| --- | --- |
| Chrome | Open the [Chrome Web Store](https://chromewebstore.google.com/detail/iiinoehaopmmhfbacmbeaplimfjlgpnk) and select **Add to Chrome**. |
| Microsoft Edge | Open the [Chrome Web Store](https://chromewebstore.google.com/detail/iiinoehaopmmhfbacmbeaplimfjlgpnk) in Edge. Select **Allow extensions from other stores** if prompted, then add the extension. |
| Firefox desktop 140+ | Open [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/chatgpt-offer-toolkit/) and select **Add to Firefox**. |

If you’re moving from an unpacked Chrome or Edge installation, disable the old copy so only one copy runs. Signed Firefox installations from GitHub already support automatic updates.

### From GitHub Releases

[![Download Chrome ZIP](https://img.shields.io/badge/Chrome-ZIP-1967D2?logo=googlechrome&logoColor=white)](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest/download/chrome.zip)
[![Download Edge ZIP](https://img.shields.io/badge/Edge-ZIP-0078D4)](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest)
[![Download Opera ZIP](https://img.shields.io/badge/Opera-ZIP-FF1B2D)](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest)
[![Find the signed Firefox XPI in release assets](https://img.shields.io/badge/Firefox-Signed%20XPI-C2410C?logo=firefoxbrowser&logoColor=white)](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest)
[![Download Firefox test ZIP](https://img.shields.io/badge/Firefox-Test%20ZIP-59636E?logo=firefoxbrowser&logoColor=white)](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest/download/firefox-unsigned.zip)

Open **Assets** on the [latest release](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases/latest) or choose a [specific release](https://github.com/hoangsvit/chatgpt-offer-toolkit/releases). For releases without a dedicated Edge or Opera ZIP, use `chrome.zip`. Brave and Vivaldi also use the Chrome package.

| Package | Installation |
| --- | --- |
| `chrome.zip` | Extract to a permanent folder. Open `chrome://extensions`, `brave://extensions` or `vivaldi://extensions`, enable **Developer mode**, select **Load unpacked**, and choose the folder containing `manifest.json`. |
| `edge.zip` | Extract to a permanent folder. Open `edge://extensions`, enable **Developer mode** and choose **Load unpacked**. |
| `opera.zip` | Extract to a permanent folder. Open `opera://extensions`, enable **Developer mode** and choose **Load unpacked**. |
| `firefox.xpi` | Mozilla signs this file separately, so it may appear later. Open `about:addons`, select the gear icon, choose **Install Add-on From File**, and select the XPI. |
| `firefox-unsigned.zip` | For temporary testing, extract the ZIP, open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and choose `manifest.json`. Firefox removes the temporary installation on restart. |

`SHA256SUMS.txt` lists checksums for the browser ZIPs and `sources.zip` when present. Source archives are for development.

## Quick start

1. Sign in at [chatgpt.com](https://chatgpt.com/) and switch to your personal workspace.
2. Open the extension. Under **Account eligibility**, check the account shown and expand **Details** for each result. Use the refresh button after switching accounts.
3. Choose the offer you want to check. The popup opens on **Business 5** by default.

| Tab | What to do | Official offer |
| --- | --- | --- |
| **Plus** | If eligible, select **Continue to Plus offer**. ChatGPT handles checkout. | [Plus offer](https://chatgpt.com/explore/plus?promo_campaign=plus-1-month-free) |
| **Business 5** | Open **Settings → Checkout defaults**. Confirm the workspace name, seats, billing country, and currency. Return to the offer and select **Generate checkout link**. | [Five-seat offer](https://chatgpt.com/?promo_campaign=team-1-month-free) |
| **Business 1** | Open the separate promo-code page. ChatGPT checks eligibility for this offer directly. | [One-seat offer](https://chatgpt.com/pricing/offers?promoCode=WTHH7YCT5WGTRD6H) |

**Before you subscribe**, confirm the covered seats, amount due today, and renewal price on the official checkout page. Campaigns can expire. A green badge or a generated link alone cannot confirm the final price.

For a generated Business link, choose **Open checkout**, **Copy link**, or **Show QR code**. Keep the link and QR code private. On a ChatGPT checkout page, reopen the popup for **Checkout price review**. It reads the displayed amount due today.

<details>
<summary>View all three offers in light and dark mode</summary>

| Offer | Light | Dark |
| --- | --- | --- |
| Plus | ![Plus in light mode](store/screenshots/plus-light-1280x800.png) | ![Plus in dark mode](store/screenshots/plus-dark-1280x800.png) |
| Business 5 | ![Business 5 in light mode](store/screenshots/business-5-light-1280x800.png) | ![Business 5 in dark mode](store/screenshots/business-5-dark-1280x800.png) |
| Business 1 | ![Business 1 in light mode](store/screenshots/business-1-light-1280x800.png) | ![Business 1 in dark mode](store/screenshots/business-1-dark-1280x800.png) |

</details>

## Toolbar badge

Hover over the icon for each plan’s status. The badge covers **Plus** and **Business 5**. The separate **Business 1** offer has its own eligibility check on ChatGPT.

| Badge | Meaning |
| --- | --- |
| 🟢 `2/2` | Both offers are eligible. |
| 🟢 `P+` | Only Plus is confirmed eligible. |
| 🟢 `B+` | Only Business 5 is confirmed eligible. |
| `…` | The extension is waiting for the page or checking the account. |
| `?` | At least one result is unknown and neither offer is confirmed eligible. |
| `NO` | Red means both offers were denied. Gray means neither is eligible and at least one was redeemed or unavailable. |
| `USED` | Both offers were already redeemed. |
| `OFF` | Open a tab on [chatgpt.com](https://chatgpt.com/) to check your account. |

## Updates

| Installed from | How to update |
| --- | --- |
| Chrome Web Store or Firefox Add-ons | The browser handles updates. Store builds omit the GitHub update checker and the **Software updates** panel. |
| GitHub ZIP for Chromium browsers | Extract the new ZIP for your browser into the same folder, then choose **Reload** on the browser’s extensions page. |
| Signed Firefox XPI from GitHub | Firefox checks the project’s update feed when add-on updates are enabled. The extra `.1` identifies the GitHub build. For example, release `v1.2.0` uses `1.2.0.1` on GitHub and `1.2.0` on Firefox Add-ons. |

On a GitHub build, open **Settings → Software updates** to see your installed version, latest GitHub release, and last check time. Choose **Check now** to refresh. **Skip this version** hides that release’s notification and leaves browser updates unchanged.

## Privacy and support

The extension uses your existing ChatGPT session. The session token stays in memory and is sent only to ChatGPT. You can opt in to saving your billing country and currency locally. The extension does not save checkout links, send telemetry, or submit payments. [Read the privacy policy](PRIVACY.md).

The popup follows your browser language and supports English, Vietnamese, Hindi, Indonesian, Malay, Spanish, Brazilian Portuguese, French, Japanese, and Simplified Chinese. Some detailed errors appear in English.

For help, [open an issue](https://github.com/hoangsvit/chatgpt-offer-toolkit/issues/new/choose) or visit [Telegram support](https://t.me/eplus_news). Include the browser, extension version, and installation method. Redact account details, tokens, checkout links, and QR codes from screenshots.

[Contributing and releases](CONTRIBUTING.md) · [Release notes template](.github/release-notes.md) · [BeUI and Allo credits](entrypoints/popup/beui/UPSTREAM.md)

ChatGPT Offer Toolkit is an independent project by [ePlus.DEV](https://eplus.dev). It is not affiliated with, endorsed by, or sponsored by OpenAI. ChatGPT is a trademark of OpenAI.
