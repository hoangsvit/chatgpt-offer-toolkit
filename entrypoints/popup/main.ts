import { browser } from 'wxt/browser';
import { validateConfig, validCheckoutUrl, requestCheckout } from '../../utils/checkout';
import type { CheckoutConfig, CheckoutResult } from '../../utils/checkout';
import './style.css';
import { checkoutQrMatrix } from '../../utils/checkout-qr';
import { mountBeui, enhanceFormControls, syncBeuiSwitches, syncBillingSelects } from './beui/islands';
import { reviewCheckoutPrice } from '../../utils/checkout-price';
import type { PriceReview } from '../../utils/checkout-price';
import { CHECK_POPUP_MESSAGE, isChatGPTUrl } from '../../utils/eligibility-badge';
import type { CampaignEligibility, EligibilityResult } from '../../utils/eligibility';
import { formatCheckoutTotal, currencyForCountry, BILLING_PREFERENCE_KEY, parseBillingPreference } from '../../utils/billing-locale';
import { OFFER_URL, BUSINESS_SINGLE_SEAT_OFFER_URL, PLUS_OFFER_URL, EPLUS_URL, SUPPORT_URL, storeUrlForBrowser } from '../../utils/links';
import { STORE_BUILD } from '../../utils/flavor';
import { localizePopup, translate, uiLocale } from './i18n';
import { mountSettingsCards, openCheckoutPreferences } from './beui/settings-cards';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing UI element: ' + id);
  return node as T;
}
const field = (id: string) => element<HTMLInputElement>(id);
const button = (id: string) => element<HTMLButtonElement>(id);
localizePopup();
mountSettingsCards();
enhanceFormControls();
const generate = button('generate');
type CheckoutPlan = 'business' | 'personal';
type OfferPlan = CheckoutPlan | 'single-seat';
let selectedPlan: OfferPlan = 'business';
function showView(view:'offer'|'settings') {
  const isOffer=view==='offer';
  const changed=element('offer-view').hidden===isOffer;
  element('offer-view').hidden=!isOffer;
  element('settings-view').hidden=isOffer;
  button('view-offer').setAttribute('aria-pressed',String(isOffer));
  button('view-settings').setAttribute('aria-pressed',String(!isOffer));
  button('view-offer').hidden=isOffer;
  button('view-settings').hidden=!isOffer;
  if (changed) window.scrollTo(0,0);
}
button('view-offer').addEventListener('click',()=>showView('offer'));
button('view-settings').addEventListener('click',()=>showView('settings'));
function showPlan(plan:OfferPlan) {
  if (busy || selectedPlan === plan) return;
  selectedPlan=plan;
  const business=plan==='business';
  element('business-panel').hidden=!business;
  const personal=plan==='personal';
  const single=plan==='single-seat';
  element('plus-panel').hidden=!personal;
  element('single-seat-panel').hidden=!single;
  element('checkout-section').hidden=single;
  element('single-seat-status').hidden=true;
  button('plan-business').setAttribute('aria-pressed',String(business));
  button('plan-personal').setAttribute('aria-pressed',String(personal));
  button('plan-single-seat').setAttribute('aria-pressed',String(single));
  element('generate-label').textContent=translate(personal?'Continue to Plus offer':'Generate checkout link');
  button('open').dataset.tooltip=business?'':translate('Open checkout');
  element('business-fields').hidden=!business;
  field('workspace').disabled=!business;
  field('seats').disabled=!business;
  resetResult();
  status('');
  renderConnection(tabReady);
}
button('plan-business').addEventListener('click',()=>showPlan('business'));
button('plan-personal').addEventListener('click',()=>showPlan('personal'));
button('plan-single-seat').addEventListener('click',()=>showPlan('single-seat'));
mountBeui(() => {
  if (selectedPlan === 'single-seat') return;
  const form=element<HTMLFormElement>('settings');
  if(!form.checkValidity()) {
    showView('settings');
    openCheckoutPreferences();
    const invalid = form.querySelector<HTMLInputElement>('input:invalid');
    if (invalid?.id === 'country' || invalid?.id === 'currency') {
      billingHint.textContent = translate('Select your billing country and currency before continuing.');
      invalid.nextElementSibling?.querySelector('button')?.focus();
    } else form.reportValidity();
    return;
  }
  form.requestSubmit();
});
const seats = field('seats');
const countryField = field('country');
const currencyField = field('currency');
const billingHint = element('billing-suggestion');
const rememberBilling = field('remember-billing');
// A language preference (including en-US) is not proof of billing country.
let savedBilling: ReturnType<typeof parseBillingPreference> = null;
let billingEdited = false;

async function loadBillingPreference() {
  try {
    const data = await browser.storage.local.get(BILLING_PREFERENCE_KEY);
    savedBilling = parseBillingPreference(data[BILLING_PREFERENCE_KEY]);
    if (savedBilling) {
      countryField.value = savedBilling.country;
      currencyField.value = savedBilling.currency;
      syncBillingSelects();
      rememberBilling.checked = true;
      billingHint.textContent = translate('Saved billing preference. Confirm it still matches your actual billing details.');
    } else {
      billingHint.textContent = translate('Select your actual billing country. Its local currency will be suggested.');
    }
    syncBeuiSwitches();
  } catch { /* ignore */ }
}
void loadBillingPreference();

function forgetBilling() {
  savedBilling = null;
  void browser.storage.local.remove(BILLING_PREFERENCE_KEY).catch(() => {});
  rememberBilling.checked = false;
  syncBeuiSwitches();
}
rememberBilling.addEventListener('change', () => {
  if (!rememberBilling.checked) forgetBilling();
});
currencyField.addEventListener('input', () => { billingEdited = true; });
countryField.addEventListener('input', () => {
  billingEdited = true;
  currencyField.value = currencyForCountry(countryField.value) ?? '';
  syncBillingSelects();
  billingHint.textContent = translate('Currency is a local suggestion. Verify the currency supported by ChatGPT.');
});
let currentUrl: string | null = null;
let busy = false;
let tabReady = false;
let eligibilityBusy = false;
const eligibleTabIds: Record<CheckoutPlan,number|null> = {business:null,personal:null};
const eligibilityButton = button('eligibility-check');

element('version').textContent = 'v' + browser.runtime.getManifest().version;
function status(message: string) {
  const node = element('status');
  node.textContent = translate(message);
  node.hidden = !message;
}
function clearCheckoutQr() {
  element('checkout-qr').hidden = true;
  element('checkout-qr-image').replaceChildren();
  element('checkout-qr-error').hidden = true;
  button('qr-toggle').setAttribute('aria-expanded', 'false');
  button('qr-toggle').textContent = translate('Show QR code');
}
function resetResult() {
  clearCheckoutQr();
  button('qr-toggle').hidden = true;
  currentUrl = null;
  field('link').value = '';
  element('result').hidden = true;
}
function syncSeats() {
  const value = seats.valueAsNumber;
  button('minus').disabled = Number.isFinite(value) && value <= 2;
  button('plus').disabled = Number.isFinite(value) && value >= 100;
}
function stepSeats(delta: number) {
  const value = Number.isFinite(seats.valueAsNumber) ? Math.round(seats.valueAsNumber) : 5;
  seats.value = String(Math.max(2, Math.min(100, value + delta)));
  syncSeats();
  resetResult();
  status('');
}
button('minus').addEventListener('click', () => stepSeats(-1));
button('plus').addEventListener('click', () => stepSeats(1));
seats.addEventListener('input', syncSeats);
syncSeats();
element<HTMLFormElement>('settings').addEventListener('input', () => { resetResult(); status(''); });

async function getActiveChatGPTTab() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id == null || !tab.url || new URL(tab.url).origin !== 'https://chatgpt.com') return null;
  return tab.id;
}
let accountLabel: string | undefined;
function renderConnection(ready: boolean) {
  tabReady = ready;
  if (!ready) {
    accountLabel = undefined;
    eligibleTabIds.business = eligibleTabIds.personal = null;
  }
  element('connection').dataset.state = ready ? 'ready' : 'unavailable';
  const connected = translate('Connected to ChatGPT');
  element('connection-text').textContent = ready
    ? connected + (accountLabel ? ' · ' + accountLabel : '')
    : translate(selectedPlan === 'single-seat' ? 'Open chatgpt.com and reopen this popup to check eligibility.' : 'Open chatgpt.com to generate a checkout link');
  const eligible = selectedPlan !== 'single-seat' && eligibleTabIds[selectedPlan] !== null;
  generate.disabled = busy || !tabReady || eligibilityBusy || !eligible;
  const hint = element('checkout-eligibility-hint');
  hint.hidden = selectedPlan === 'single-seat' || !tabReady || busy || eligibilityBusy || eligible;
  generate.dataset.tooltip = busy ? translate('Generating…') : !tabReady
    ? translate('Open chatgpt.com to generate a checkout link') : eligibilityBusy
      ? translate('Checking…') : hint.hidden ? translate('Create a checkout link with your current settings.')
        : translate('Checkout is available once ChatGPT confirms coupon eligibility.');
  eligibilityButton.disabled = busy || !tabReady || eligibilityBusy;
}
function renderCampaign(state:HTMLElement, reason:HTMLElement, value:CampaignEligibility | undefined, message?:string) {
  const labels = {eligible:'Coupon eligible',not_eligible:'Not eligible',unknown:'Unknown',redeemed:'Already redeemed'};
  state.dataset.state = value?.state ?? 'unknown';
  state.textContent = translate(message ?? (value?.state === 'unknown' && value.campaign === 'not_listed'
    ? 'Offer not listed' : value ? labels[value.state] : 'Unknown'));
  reason.textContent = translate(value?.reason ?? 'No verified response. Review the official offer page.');
}
function renderEligibility(value: EligibilityResult | undefined, message?:string) {
  const plan = value?.plan ? value.plan.charAt(0).toUpperCase() + value.plan.slice(1) : '—';
  element('eligibility-plan').textContent = plan;
  renderCampaign(element('eligibility-state'),element('eligibility-reason'),value,message);
  const sharedReason = value?.campaign === 'unknown' ? value : undefined;
  renderCampaign(element('plus-eligibility-state'),element('plus-eligibility-reason'),value?.plus ?? sharedReason,message);
}
async function runEligibilityCheck(force = false) {
  if (busy || eligibilityBusy) return;
  eligibilityBusy = true;
  eligibleTabIds.business = eligibleTabIds.personal = null;
  resetResult();
  accountLabel = undefined;
  eligibilityButton.disabled = true;
  generate.disabled = true;
  generate.dataset.tooltip = translate('Checking…');
  eligibilityButton.textContent = translate('Checking…');
  renderEligibility({state:'unknown',plan:null,campaign:'unknown',reason:'Checking your current personal workspace.'},'Checking…');
  try {
    const tabId = await getActiveChatGPTTab();
    renderConnection(tabId !== null);
    if (tabId === null) {
      renderEligibility({state:'unknown',plan:null,campaign:'unknown',reason:'Open chatgpt.com and reopen this popup to check eligibility.'},'Not checked');
      return;
    }
    const result = await browser.runtime.sendMessage({type:CHECK_POPUP_MESSAGE,tabId,force}) as EligibilityResult | undefined;
    if (result?.state === 'eligible' && result.campaign === 'assigned') eligibleTabIds.business = tabId;
    if (result?.plus?.state === 'eligible' && result.plus.campaign === 'assigned') eligibleTabIds.personal = tabId;
    accountLabel = result?.accountLabel;
    renderEligibility(result);
    const detected = result?.detectedCountry;
    if (typeof detected === 'string' && /^[A-Z]{2}$/.test(detected) && !['ZZ','EU','XX'].includes(detected)) {
      if (!billingEdited && !savedBilling) {
        countryField.value = detected;
        currencyField.value = currencyForCountry(detected) ?? '';
        syncBillingSelects();
        billingHint.textContent = 'Suggested from ChatGPT session: '+detected+'. Confirm actual billing country and supported currency.';
        resetResult();
      } else if (countryField.value.trim().toUpperCase() !== detected) {
        billingHint.textContent = 'ChatGPT session suggests '+detected+'. Verify your selected billing country.';
      }
    }
  } catch { renderEligibility(undefined); }
  finally {
    eligibilityBusy = false;
    eligibilityButton.textContent = translate('Check again');
    renderConnection(tabReady);
  }
}
eligibilityButton.addEventListener('click', () => void runEligibilityCheck(true));
// Reuse the current tab's automatic eligibility check; no checkout.
void runEligibilityCheck();

let priceBusy = false;
async function runPriceReview() {
  if (priceBusy) return;
  priceBusy = true;
  button('price-check').disabled = true;
  const state = element('price-state');
  const amount = element('price-amount');
  const reason = element('price-reason');
  state.textContent = translate('Checking…'); state.dataset.state = 'unknown'; amount.textContent = '—';
  try {
    const [tab] = await browser.tabs.query({active:true,currentWindow:true});
    const url = tab?.url ? new URL(tab.url) : null;
    if (tab?.id == null || !url || !(url.origin === 'https://chatgpt.com' && /^\/(checkout|payments\/checkout)(\/|$)/.test(url.pathname))) {
      element('price-panel').hidden = true;
      state.textContent = translate('Price unknown');
      reason.textContent = translate('Open a checkout on chatgpt.com. External payment pages are not read by this extension.');
      return;
    }
    const panel=element<HTMLDetailsElement>('price-panel');
    panel.hidden=false;
    const [response] = await browser.scripting.executeScript({target:{tabId:tab.id},func:reviewCheckoutPrice});
    const result = response?.result as PriceReview | undefined;
    state.textContent = translate(result?.state === 'zero' ? 'Zero due today' : result?.state === 'paid' ? 'Paid checkout' : 'Price unknown');
    state.dataset.state = result?.state === 'zero' ? 'eligible' : result?.state === 'paid' ? 'not_eligible' : 'unknown';
    amount.textContent = result?.amount ?? '—';
    reason.textContent = translate(result?.reason ?? 'No readable price. Review the official checkout manually.');
  } catch {
    state.textContent = translate('Price unknown');
    reason.textContent = translate('Unable to read this checkout. Review the official total manually.');
  } finally {
    priceBusy = false;
    button('price-check').disabled = false;
  }
}
button('price-check').addEventListener('click', () => void runPriceReview());
void runPriceReview();

element<HTMLFormElement>('settings').addEventListener('submit', async event => {
  event.preventDefault();
  const plan = selectedPlan;
  if (plan === 'single-seat' || busy || eligibilityBusy || eligibleTabIds[plan] === null) return;
  showView('offer');
  resetResult();
  let config: CheckoutConfig;
  try {
    const billing = {country:countryField.value,currency:currencyField.value};
    config = validateConfig(plan === 'personal'
      ? {...billing,plan:'plus',appearance:document.documentElement.classList.contains('dark')?'dark':'light'}
      : {...billing,workspace:field('workspace').value,seats:seats.value});
  } catch (error) { status(error instanceof Error ? error.message : 'Invalid settings.'); return; }
  busy = true;
  generate.disabled = true;
  generate.dataset.tooltip = translate('Generating…');
  eligibilityButton.disabled = true;
  element('generate-label').textContent = translate('Generating…');
  const controls = ['workspace','seats','country','currency','minus','plus','remember-billing','plan-business','plan-personal','plan-single-seat'];
  for (const id of controls) element<HTMLInputElement | HTMLButtonElement>(id).disabled = true;
  status('Requesting checkout from your current ChatGPT session…');
  try {
    const tabId = await getActiveChatGPTTab();
    renderConnection(tabId !== null);
    if (tabId === null) { status('Open chatgpt.com, sign in, and reopen the extension.'); return; }
    if (tabId !== eligibleTabIds[plan]) {
      eligibleTabIds.business = eligibleTabIds.personal = null;
      status('Check offer eligibility in the current ChatGPT tab before generating checkout.');
      return;
    }
    // Revalidate the current account immediately before creating a checkout.
    const verified = await browser.runtime.sendMessage({type:CHECK_POPUP_MESSAGE,tabId,force:true}) as EligibilityResult | undefined;
    const campaign = plan === 'personal' ? verified?.plus : verified;
    accountLabel = verified?.accountLabel;
    eligibleTabIds.business = verified?.state === 'eligible' && verified.campaign === 'assigned' ? tabId : null;
    eligibleTabIds.personal = verified?.plus?.state === 'eligible' && verified.plus.campaign === 'assigned' ? tabId : null;
    renderEligibility(verified);
    if (campaign?.state !== 'eligible' || campaign.campaign !== 'assigned') {
      eligibleTabIds[plan]=null;
      status('Check offer eligibility in the current ChatGPT tab before generating checkout.');
      return;
    }
    const [response] = await browser.scripting.executeScript({target:{tabId},func:requestCheckout,args:[config]});
    const result = response?.result as CheckoutResult | undefined;
    if (!result?.url) {
      if (result?.code === 'billing_country_mismatch') {
        forgetBilling();
        billingEdited = true;
        showView('settings');
        openCheckoutPreferences();
        billingHint.textContent = translate('Saved billing preference cleared. Correct the actual country and currency before trying again.');
      }
      status(result?.error || 'No checkout response received.');
      return;
    }
    currentUrl = validCheckoutUrl(result.url);
    if (!currentUrl) { status('Checkout returned an unrecognized or insecure URL. Use the official offer page instead.'); return; }
    if (rememberBilling.checked) {
      try {
        await browser.storage.local.set({
          [BILLING_PREFERENCE_KEY]: {country: config.country, currency: config.currency}
        });
      } catch { /* storage is optional */ }
    }
    field('link').value = currentUrl;
    element('result').hidden = false;
    // Any successfully validated link can be opened on another device.
    button('qr-toggle').hidden = false;
    if (result.notice) {
      status(result.notice);
    } else if (result.total) {
      const {currency, minorUnits} = result.total;
      const displayed = formatCheckoutTotal(currency, minorUnits);
      status(minorUnits === 0
        ? 'Server-reported current total: '+displayed+'. Review the official checkout, renewal price and terms; activation is not verified.'
        : 'Paid checkout — server-reported current total: '+displayed+'. Review the official checkout before subscribing.');
    } else {
      status('Link generated. Server total unavailable. Review the official checkout; a free offer is not verified.');
    }
  } catch { status('Unable to access the ChatGPT tab. Reopen the extension and try again.'); }
  finally {
    busy = false;
    renderConnection(tabReady);
    element('generate-label').textContent = translate(plan === 'personal' ? 'Continue to Plus offer' : 'Generate checkout link');
    for (const id of controls) element<HTMLInputElement | HTMLButtonElement>(id).disabled = false;
    field('workspace').disabled = field('seats').disabled = plan === 'personal';
    syncSeats();
  }
});
button('qr-toggle').addEventListener('click', () => {
  if (!currentUrl || element('result').hidden) return;
  if (!element('checkout-qr').hidden) { clearCheckoutQr(); return; }
  clearCheckoutQr();
  try {
    const { size, path } = checkoutQrMatrix(currentUrl);
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 '+size+' '+size);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', translate('Checkout QR code'));
    svg.setAttribute('shape-rendering', 'crispEdges');
    const paper = document.createElementNS(ns, 'rect');
    paper.setAttribute('width', String(size)); paper.setAttribute('height', String(size));
    paper.setAttribute('fill', '#fff');
    const ink = document.createElementNS(ns, 'path');
    ink.setAttribute('d', path); ink.setAttribute('fill', '#000');
    svg.append(paper, ink);
    element('checkout-qr-image').append(svg);
    element('checkout-qr').hidden = false;
    button('qr-toggle').setAttribute('aria-expanded', 'true');
    button('qr-toggle').textContent = translate('Hide QR code');
  } catch {
    element('checkout-qr-error').hidden = false;
  }
});
button('copy').addEventListener('click', async () => {
  if (!currentUrl) return;
  try { await navigator.clipboard.writeText(currentUrl); status('Link copied. Keep it private.'); }
  catch { field('link').select(); status('Select and copy the link manually.'); }
});
function openUrl(url: string) {
  void browser.tabs.create({url}).catch(() => status('Unable to open the page.'));
}
button('plus-pricing').addEventListener('click',()=>openUrl(PLUS_OFFER_URL));
button('single-seat-offer').addEventListener('click',()=>{
  if (selectedPlan !== 'single-seat' || busy) return;
  const message=element('single-seat-status');
  message.hidden=true;
  void browser.tabs.create({url: BUSINESS_SINGLE_SEAT_OFFER_URL}).catch(()=>{
    message.textContent=translate('Unable to open the offer page. Please try again.');
    message.hidden=false;
  });
});
button('open').addEventListener('click', async () => {
  const url = currentUrl;
  if (!url) return;
  if (selectedPlan === 'business') {
    openUrl(url);
    return;
  }
  try {
    // Keep the Plus checkout in the cookie store that created the session.
    const tabId = await getActiveChatGPTTab();
    if (url !== currentUrl) return;
    if (tabId === null || tabId !== eligibleTabIds.personal) {
      status('Open chatgpt.com, sign in, and reopen the extension.');
      return;
    }
    await browser.tabs.update(tabId,{url});
  } catch { status('Unable to open the page.'); }
});
button('official').addEventListener('click', () => {
  const message = element('claim-status');
  message.hidden = true;
  void browser.tabs.create({url: OFFER_URL}).catch(() => {
    message.textContent = translate('Unable to open the offer page. Please try again.');
    message.hidden = false;
  });
});
button('github').addEventListener('click', () => openUrl('https://github.com/hoangsvit/chatgpt-offer-toolkit'));

button('eplus').addEventListener('click', () => openUrl(EPLUS_URL));
button('telegram').addEventListener('click', () => openUrl(SUPPORT_URL));
import { UPDATE_KEY, AUTO_KEY, SKIPPED_UPDATE_KEY, CHECK_MESSAGE, AUTO_CHECK_MESSAGE, normalizeUpdate, isNewer, releasePage } from '../../utils/updates';
import type { UpdateState } from '../../utils/updates';

// GitHub flavor only: store builds are updated by the store, so the whole
// update checker UI (banner, settings card content, listeners) stays off.
if (!STORE_BUILD) {
const currentVersion = browser.runtime.getManifest().version;
let updateState: UpdateState = normalizeUpdate(undefined);
let checkingUpdate = false;
let updateAuto = true;
let skippedVersion: string | null = null;
let skippingVersion = false;
element('update-current').textContent = 'v' + currentVersion;
element('update-note').textContent = translate(import.meta.env.FIREFOX
  ? 'Firefox can install updates automatically for signed self-distributed builds. Temporary builds must be reloaded manually.'
  : 'Download the new ZIP, extract into the existing extension directory, then reload in the browser.');
function renderUpdate() {
  const newer = isNewer(updateState.latest,currentVersion);
  const notify = newer && updateState.latest !== skippedVersion;
  element('update-latest').textContent = updateState.latest ? 'v'+updateState.latest : '—';
  element('update-latest-card').dataset.newer = String(newer);
  element('update-banner').hidden = !notify;
  element('update-banner-version').textContent = notify ? 'v'+updateState.latest : '';
  element('update-dot').hidden = !notify;
  element('nav-update-dot').hidden = !notify;
  button('update-download').hidden = !newer;
  element('update-note').hidden = !newer;
  const storeUrl = storeUrlForBrowser(Boolean(import.meta.env.FIREFOX));
  element('store-suggestion').hidden = !storeUrl;
  element('update-banner-store-row').hidden = !(notify && storeUrl);
  button('update-check').disabled = checkingUpdate;
  field('update-auto').checked = updateAuto;
  syncBeuiSwitches();
  const message = checkingUpdate ? 'Checking GitHub Releases…' :
    updateState.error ?? (newer ? 'Update available' : updateState.latest ? 'You are up to date.' : updateState.checkedAt ? 'No stable release yet.' : 'Not checked yet.');
  const state = element('update-state');
  state.textContent = translate(message);
  state.dataset.state = checkingUpdate ? 'checking' : updateState.error ? 'error' : newer ? 'available' : 'idle';
  const timestamp = element<HTMLTimeElement>('update-checked-at');
  const checkedAt = new Date(updateState.checkedAt);
  timestamp.hidden = checkingUpdate || !updateState.checkedAt || !Number.isFinite(checkedAt.getTime());
  if (!timestamp.hidden) {
    timestamp.dateTime = checkedAt.toISOString();
    timestamp.textContent = checkedAt.toLocaleString(uiLocale,{dateStyle:'short',timeStyle:'short'});
    timestamp.title = translate('Last checked');
  }
}
async function loadUpdates() {
  try {
    const s = await browser.storage.local.get([UPDATE_KEY,AUTO_KEY,SKIPPED_UPDATE_KEY]);
    updateState = normalizeUpdate(s[UPDATE_KEY]); updateAuto = s[AUTO_KEY] !== false;
    skippedVersion = normalizeUpdate({latest:s[SKIPPED_UPDATE_KEY]}).latest;
    field('update-auto').disabled = false;
    renderUpdate();
    const [tab] = await browser.tabs.query({active:true,currentWindow:true});
    if(updateAuto && isChatGPTUrl(tab?.url)) updateState=normalizeUpdate(await browser.runtime.sendMessage(AUTO_CHECK_MESSAGE));
  } catch { updateState.error = 'Unable to load update settings.'; }
  renderUpdate();
}
button('update-check').addEventListener('click',async()=>{
  if(checkingUpdate) return;
  checkingUpdate=true;renderUpdate();
  try { updateState=normalizeUpdate(await browser.runtime.sendMessage(CHECK_MESSAGE)); }
  catch {updateState={...updateState,error:'Unable to check for updates.'};}
  finally {checkingUpdate=false;renderUpdate();}
});
field('update-auto').addEventListener('change',async()=>{
  const control = field('update-auto'); const wanted=control.checked; control.disabled=true;
  try {await browser.storage.local.set({[AUTO_KEY]:wanted});updateAuto=wanted;}
  catch {updateState.error='Unable to save automatic check setting.';}
  finally {control.disabled=false;renderUpdate();}
});
button('update-download').addEventListener('click',()=>openUrl(releasePage(updateState.latest)));
button('update-banner-download').addEventListener('click',()=>openUrl(releasePage(updateState.latest)));
button('update-banner-skip').addEventListener('click',async()=>{
  const version = updateState.latest;
  if (skippingVersion || !version || !isNewer(version,currentVersion)) return;
  const control = button('update-banner-skip');
  const error = element('update-banner-error');
  skippingVersion = control.disabled = true;
  error.hidden = true;
  try {
    await browser.storage.local.set({[SKIPPED_UPDATE_KEY]:version});
    skippedVersion = version;
  } catch {
    error.textContent = translate('Unable to save the skipped version.');
    error.hidden = false;
  } finally {
    skippingVersion = control.disabled = false;
    renderUpdate();
  }
});
browser.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  if(changes[UPDATE_KEY])updateState=normalizeUpdate(changes[UPDATE_KEY].newValue);
  if(changes[AUTO_KEY])updateAuto=changes[AUTO_KEY].newValue!==false;
  if(changes[SKIPPED_UPDATE_KEY])skippedVersion=normalizeUpdate({latest:changes[SKIPPED_UPDATE_KEY].newValue}).latest;
  if(changes[UPDATE_KEY]||changes[AUTO_KEY]||changes[SKIPPED_UPDATE_KEY])renderUpdate();
});
button('store-suggestion-open').addEventListener('click',()=>{
  const url = storeUrlForBrowser(Boolean(import.meta.env.FIREFOX));
  if (url) openUrl(url);
});
button('update-banner-store').addEventListener('click',()=>{
  const url = storeUrlForBrowser(Boolean(import.meta.env.FIREFOX));
  if (url) openUrl(url);
});
void loadUpdates();
}
