# Privacy Policy — ChatGPT Offer Toolkit

_Last updated: 2026-12-29_

ChatGPT Offer Toolkit is an independent browser extension built by
[ePlus.DEV](https://eplus.dev). It is not affiliated with, endorsed by, or
sponsored by OpenAI. ChatGPT is a trademark of OpenAI.

This policy describes exactly what the extension accesses, where that data
goes, and what is stored. The short version: **the extension has no server of
its own, sends no telemetry, and never transmits your data to the developer or
any third party. Everything it reads is used only inside your browser and
sent only to chatgpt.com, the service you are already signed in to.**

## What the extension accesses

To check whether your ChatGPT account is eligible for the Plus and Business
promotional offers, and to generate an official promotional checkout link
when you ask it to, the extension reads from your existing chatgpt.com
session:

- **Authentication information** — the session access token issued by
  ChatGPT to your browser. It is held **only in memory**, only for the
  duration of the eligibility check or checkout request, and is sent only
  back to chatgpt.com as the `Authorization` header of those requests. It is
  never stored, logged, or sent anywhere else.
- **Account information** — account/workspace identifiers, plan type,
  promotional campaign eligibility and redemption state, and the account
  name/email shown in the popup so you can confirm which account was
  checked. This is read from chatgpt.com responses and displayed locally;
  it is not stored or transmitted to the developer.
- **Country suggestion** — the extension reads the two-letter country hint
  from the ChatGPT session (`statsigContext.country`) to suggest a billing
  country and currency. It does not request GPS access. You can change the
  suggestion before checkout. Only the selected values are sent to ChatGPT
  on checkout or saved if you opt in.
- **Billing details you enter** — workspace name, seat count, billing
  country and currency. These are sent only to chatgpt.com as part of the
  checkout request you explicitly trigger. The extension never sees or
  handles card numbers or other payment credentials; payment happens on
  ChatGPT's official checkout page.

## What is stored locally

The extension stores the following in your browser's local extension storage
(`storage.local`), on your device only:

- Your billing country/currency preference, only if you tick "Remember
  billing after link succeeds". You can remove it at any time by unticking
  the option.
- In the GitHub-distributed build only: the latest known release version,
  the last update-check time, your automatic update-check preference, and a
  version you chose to skip. Store builds do not contain the update checker
  and store none of this.

Checkout links are not stored. Eligibility results are not stored. Session
credentials are never stored.

## Network requests

- **chatgpt.com** — automatic eligibility checks on ChatGPT pages and, on your explicit action,
  checkout-link generation, using your existing signed-in session.
- **api.github.com** — GitHub-distributed build only: a periodic check of
  the project's public latest release so the popup can tell you a newer
  version exists. No account data is included. Store builds make no such
  request.
- Links you click (official offer pages, GitHub, Telegram support,
  ePlus.DEV) open in a new tab; those sites' own policies then apply.

## What the extension does not do

- No analytics, telemetry, crash reporting, or advertising.
- No sale or sharing of user data with anyone.
- No collection of browsing history, page content outside chatgpt.com, or
  data from other websites. The content script runs only on chatgpt.com.
- No automated payment submission; you review and confirm any purchase on
  ChatGPT's official checkout.

## Chrome Web Store Limited Use

The use of information received from your ChatGPT session adheres to the
Chrome Web Store User Data Policy, including the Limited Use requirements:
data is used only to provide the extension's single purpose (checking offer
eligibility and generating official promotional checkout links), is not
transferred to third parties, is not used for advertising, and is not read
by humans.

## Contact

Questions about this policy: open an issue at
<https://github.com/hoangsvit/chatgpt-offer-toolkit/issues> or contact
ePlus.DEV via <https://eplus.dev>.
