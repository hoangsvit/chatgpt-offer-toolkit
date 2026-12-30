# Store listing — ChatGPT Offer Toolkit

Prepared for the first Chrome Web Store and Firefox Add-ons (AMO) listed
submissions, version 1.2.0, store flavor (`npm run zip:store`).
Privacy policy: `PRIVACY.md` in this repository (host it at a public URL and
paste that URL into both dashboards).

## Name

ChatGPT Offer Toolkit

## Summary (short description, ≤132 chars)

Check ChatGPT Plus and Business offer eligibility and generate official
promotional checkout links. Built by ePlus.DEV.

## Long description

ChatGPT Offer Toolkit checks, in one place, whether the ChatGPT account you
are signed in to is eligible for the current Personal (Plus) and Business
promotional offers — and helps you act on the result through ChatGPT's
official pages.

- **Account eligibility** — see Plus and Business offer status together in
  the popup, with the reason for each result and a toolbar badge summary.
- **Personal (Plus)** — verifies the assigned offer and continues to the
  official ChatGPT pricing page, where ChatGPT itself creates the checkout.
- **Business 5 seats** — for eligible accounts, generate an official
  promotional checkout link with your workspace name, seat count, billing
  country and currency. Review the amount due today and renewal terms on the
  official checkout before paying.
- **Business 1 seat** — opens the separate official promo-code page;
  eligibility for that offer is checked on ChatGPT.
- **Checkout price review** — open the popup on a chatgpt.com checkout page
  to read the displayed amount due today.
- Popup in English, Vietnamese, Hindi, Indonesian, Malay, Spanish, Brazilian
  Portuguese, French, Japanese and Simplified Chinese, following your
  browser language. Light and dark themes.

Privacy first: session credentials stay in memory and are sent only to
ChatGPT. The extension has no server, sends no telemetry, stores no tokens
or checkout links, and never submits payments.

**Disclaimer:** ChatGPT Offer Toolkit is an independent project by
ePlus.DEV. It is not affiliated with, endorsed by, or sponsored by OpenAI.
ChatGPT is a trademark of OpenAI. Offers depend on account eligibility and
campaign availability; opening a promotional link does not confirm
eligibility, seat coverage, or the amount due today.

## Single purpose (Chrome Web Store)

Check the signed-in user's ChatGPT Plus and Business promotional-offer
eligibility on chatgpt.com and, for eligible accounts, generate or open the
official promotional checkout. Nothing else.

## Permission justifications

| Permission | Why it is required |
| --- | --- |
| `activeTab` | Read the active tab's URL to confirm it is chatgpt.com before checking eligibility or generating a checkout, and to run the checkout request in that tab's session. |
| `scripting` | Execute the eligibility check / checkout request / displayed-price reader inside the active chatgpt.com tab, where the user's session cookies live. No code is injected into any other site. |
| `storage` | Store the optional billing country/currency preference locally, only when the user opts in. |
| Host `https://chatgpt.com/*` | Content script shows the eligibility badge on ChatGPT pages; background/popup call chatgpt.com session and account endpoints with the user's own credentials to verify offer eligibility. |

The store flavor deliberately does **not** request `alarms` or
`https://api.github.com/*`: those exist only in the GitHub-distributed build
for its update checker, and stores deliver updates themselves.

## Data disclosure

### Chrome Web Store (Privacy practices)

- **Authentication information** — collected/used: yes. The ChatGPT session
  access token is read in memory and sent only to chatgpt.com to verify
  eligibility and create the checkout the user requested. Not stored, not
  shared, not sold.
- **Personally identifiable information** — yes: account name/email and
  account/workspace identifiers from the ChatGPT session, shown locally so
  the user can confirm the checked account. Not stored or shared.
- **Financial and payment information** — yes, limited: workspace name, seat
  count, billing country/currency entered by the user, sent only to
  chatgpt.com in the checkout request. No card or payment credentials are
  ever accessed.
- **Location** — yes, limited to a country hint returned in the ChatGPT
  session (`statsigContext.country`). The popup suggests a billing country
  and currency. The user can edit them before checkout. No GPS access.
  Only the selected billing values are sent back to ChatGPT for checkout
  and saved locally if the user opts in.
- **Web history / user activity / health / personal
  communications** — no.
- Certifications: data is not sold, not used for purposes unrelated to the
  single purpose, and not used to determine creditworthiness or for lending.
- Privacy policy URL: public URL of `PRIVACY.md` (fill in at submission).

### Firefox Add-ons (AMO)

Manifest `browser_specific_settings.gecko.data_collection_permissions`
(store flavor, Firefox desktop 140+ with built-in data consent):

```json
{ "required": ["authenticationInfo", "personallyIdentifyingInfo", "financialAndPaymentInfo"] }
```

Same facts as above: data is transmitted only to chatgpt.com, the service
the user is signed in to; the developer receives nothing. Sources zip is
attached (`wxt zip -b firefox --sources`) because the package is bundled by
WXT/Vite; build instructions: Node ≥22.12, `npm ci`, `npm run zip:store`
reproduces the Firefox zip in `.output/`.

## Categories

- Chrome Web Store: **Productivity** (alternative: Shopping).
- AMO: **Shopping** (alternative: Privacy & Security is not accurate; the
  extension is a shopping/offer helper).

## Reviewer notes

How to test (a ChatGPT account is required; a free account is enough to see
the eligibility states, an eligible account is needed to generate a
checkout):

1. Install the extension, open https://chatgpt.com and sign in with a
   personal workspace.
2. Click the toolbar icon. The popup shows **Account eligibility** for
   Personal (Plus) and Business 5 seats, checked against the signed-in
   session; the toolbar badge summarises the result (`2/2`, `P+`, `B+`,
   `NO`, `USED`, `?`, `OFF` outside ChatGPT).
3. Expand **Details** for the reason behind each state; use the refresh
   button to re-check.
4. **Business 5** tab (default): if eligible, set workspace/seats/billing
   country/currency in Settings, then **Generate checkout link**. The link
   is an official ChatGPT/Stripe hosted checkout; the extension does not
   submit payment. If not eligible, generation stays disabled with an
   explanation.
5. **Personal** tab: if eligible, **Continue to Plus offer** opens the
   official ChatGPT pricing page with the verified campaign; ChatGPT
   creates that checkout itself.
6. **Business 1** tab: opens the official promo-code page; eligibility is
   decided by ChatGPT there.
7. No test account is provided because eligibility is bound to real ChatGPT
   accounts and campaigns; with any signed-in account the reviewer can
   verify the eligibility UI, disabled states, and official-page handoffs.
   The extension never asks for a password and never stores the session
   token (see PRIVACY.md).

## Assets checklist

- [x] Icon 128×128 (in manifest, generated from `public/icon.svg`)
- [x] Screenshots 1280×800 in `store/screenshots/` (popup composed on a
      plain background; Business 5 / Plus / Business 1, light + dark)
- [ ] Small promo tile 440×280 (Chrome, optional but recommended)
- [ ] Marquee promo tile 1400×560 (Chrome, optional)
- [ ] Public privacy-policy URL (host `PRIVACY.md`)
- [ ] Support email / homepage in both dashboards (ePlus.DEV / Telegram
      support link already in the popup)
- [ ] After first submission: record `CHROME_PUBLISHER_ID`, `CHROME_EXTENSION_ID` and
      `FIREFOX_EXTENSION_ID` as repository Actions secrets, and fill
      `CHROME_STORE_URL` / `FIREFOX_STORE_URL` in `utils/links.ts` so the
      GitHub build starts suggesting the store install
