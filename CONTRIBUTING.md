# Contributing

Use the [issue chooser](https://github.com/hoangsvit/chatgpt-offer-toolkit/issues/new/choose) to report a bug or suggest an improvement. For regressions, include the extension version, browser, installation method, and steps to reproduce. Redact account details, session credentials, checkout links, and payment information from reports and screenshots.

## Set up the project

Use Node.js 22.12 or later. CI uses the version in `.nvmrc`. The project builds with npm and WXT.

```sh
npm ci
npm run dev
npm run dev:firefox
```

Open a branch for your change and target `main` with your pull request. Describe the user-visible change, how you verified it, and any cross-browser differences. Include light and dark screenshots for substantial popup changes when practical.

## Validate changes

```sh
npm run typecheck
npm test
npm run zip:store
npm run check:manifest:store
npm run build:all
node scripts/check-manifest.mjs chrome
node scripts/check-manifest.mjs firefox
```

After building Chrome, you can run `npx playwright install chromium` and `npm run test:popup` for the popup smoke test. Use synthetic responses for tests involving account sessions, coupons, and checkout.

GitHub Actions runs validation for pull requests and pushes to `main`. Browser ZIPs from successful PR runs are available in the Actions artifacts. Same-repository PRs can also get a build-download comment. These previews expire after seven days. The `RUN_POPUP_PLAYWRIGHT` repository variable enables the optional visual smoke test in CI.

## Publish a GitHub release

1. Set `package.json` to a stable version greater than the latest stable GitHub release. Include the version bump in the PR intended for release.
2. Merge to `main`. The release workflow validates and packages both browsers, creates `v<version>` at the validated commit when the tag is absent, and publishes that tag's GitHub Release.
3. Check the generated release notes, asset list, and tag. The notes begin with [installation and update instructions](.github/release-notes.md) and include GitHub-generated changes.

The workflow also supports a manual run on `main` or an existing `v<version>` tag that matches `package.json`. If a tag already exists, it must refer to the commit being released. Existing versions skip packaging. A manual run on the current main branch for the latest stable version resumes Firefox signing or rebuilds the update feed from its published XPI. If the XPI is missing from GitHub, the signing job looks up the exact version on AMO, waits up to about 15 minutes for an existing submission to be approved, and verifies the downloaded file hash. Only a successful authenticated enumeration of visible non-deleted versions (including unlisted) with no matching version permits a new signing submission. AMO hides deleted versions from this listing, and deleted version numbers cannot be reused. If signing fails because a deleted version number already exists, publish a new version; do not retry the deleted number. Disabled versions stop immediately: resolve the status on AMO or publish a new version. A 404 or other failed lookup stops recovery; for a brand-new add-on, perform the initial AMO registration before running this recovery flow. If approval is still pending, rerun after AMO approves it. Use the current main workflow rather than an old tag to obtain the recovery logic.

## Store distribution and signing

The Firefox ID stays the same for existing users. The listed package uses
`X.Y.Z` and the self-distributed Firefox build uses `X.Y.Z.1` with its own
update URL. Both use the GitHub release tag `vX.Y.Z`. The update feed reads
the signed XPI version. Keep the listed and unlisted packages separate.

The first store uploads (v1.2.0) are manual. After that, publishing a new
stable release calls the store workflow directly. Configure the eight ID
and credential secrets from `.env.submit.example` in repository Actions
settings. Keep the existing Chrome OAuth client and refresh token. Add
`CHROME_PUBLISHER_ID` from Chrome Web Store Developer Dashboard → Publisher
→ Settings. This is the publisher ID, distinct from the extension ID.
The OAuth grant needs the `https://www.googleapis.com/auth/chromewebstore`
scope for publication.

Use **Submit to stores** on main with dry run enabled. For a local check,
copy `.env.submit.example` to `.env.submit` and fill in the eight values.
Move old ZIPs out of `.output/` before building. WXT keeps archives from
previous versions and the submission script expects exactly one Chrome,
one Firefox, and one sources ZIP. Run these commands from the project root
with `DRY_RUN` unset or set to `true`.

```sh
npm run zip:store
npm run check:manifest:store
node --env-file=.env.submit scripts/submit-store.mjs
```

The script refreshes the Chrome OAuth token and runs WXT against Chrome API v2
(`fetchStatus`) and the Firefox add-on details endpoint. This verifies read
access without uploading. A successful check cannot guarantee write access
or approval. Live submissions repeat these checks before uploading.

For a live retry, select the published release tag and disable dry run
only after confirming that neither store has accepted this version.
Resuming Firefox signing does not resubmit to the stores.

GitHub distribution remains available. The optional unlisted Firefox signing job can attach `firefox.xpi` and update the `firefox-updates` feed when `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` are configured. Unlisted signing produces an installable package for self-distribution without creating a public Firefox Add-ons listing.
