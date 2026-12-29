import { defineContentScript } from 'wxt/utils/define-content-script';
import { browser } from 'wxt/browser';
import { AUTO_CHECK_MESSAGE } from '../utils/updates';
import { STORE_BUILD } from '../utils/flavor';
import { checkOfferEligibility } from '../utils/eligibility';
import type { EligibilityResult } from '../utils/eligibility';
import { sessionIdentity } from '../utils/session-identity';
import { BADGE_MESSAGE, CHECK_TAB_MESSAGE, ELIGIBILITY_RESULT_MESSAGE, ELIGIBILITY_PENDING_MESSAGE } from '../utils/eligibility-badge';

export default defineContentScript({
  matches: ['https://chatgpt.com/*'],
  runAt: 'document_idle',
  main(ctx) {
    if (window.top !== window) return;
    if (!STORE_BUILD) void browser.runtime.sendMessage(AUTO_CHECK_MESSAGE).catch(()=>{});
    let pending: Promise<EligibilityResult> | null = null;
    let probing: Promise<void> | null = null;
    let latest: EligibilityResult | null = null;
    let identity: string | null | undefined;
    let revision = 0;
    let stopped = false;
    let checking = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unknown = (): EligibilityResult => ({state:'unknown',plan:null,campaign:'unknown',reason:'Eligibility check failed. Use Check again to retry.'});
    const badge = (result: EligibilityResult) => ({
      state:result.state,campaign:result.campaign,
      ...(result.plus ? {plus:{state:result.plus.state,campaign:result.plus.campaign}} : {})
    });
    function check(force = false): Promise<EligibilityResult> {
      if (pending) return pending;
      if (!force && latest) return Promise.resolve(latest);
      const version = revision;
      checking = true;
      const work = (async () => {
        await browser.runtime.sendMessage({type:ELIGIBILITY_PENDING_MESSAGE}).catch(()=>{});
        const result = await checkOfferEligibility().catch(unknown);
        if (stopped || version !== revision) return unknown();
        latest = result;
        checking = false;
        await browser.runtime.sendMessage({type:ELIGIBILITY_RESULT_MESSAGE,result:badge(result)}).catch(()=>{});
        return version === revision ? result : unknown();
      })().finally(()=>{
        if (pending === work) {pending=null;checking=false;}
      });
      pending = work;
      return work;
    }
    function probe(): Promise<void> {
      if (probing) return probing;
      const work = (async()=>{
        try {
          const next = await sessionIdentity();
          if (stopped) return;
          if (identity === undefined) {identity=next;}
          if (identity === next) {
            if (!latest && !pending) void check().catch(()=>{});
            return;
          }
          identity=next;
          revision++;
          latest=null;
          pending=null;
          // New generation supersedes stale in-flight responses.
          void check(true).catch(()=>{});
        } catch {
          // Never keep an eligible badge or an in-flight result when identity cannot be verified.
          if (!stopped && (latest || pending)) {
            revision++;latest=null;pending=null;checking=false;
            void browser.runtime.sendMessage({type:ELIGIBILITY_RESULT_MESSAGE,result:badge(unknown())}).catch(()=>{});
          }
          throw Error('Session identity unavailable');
        }
      })().finally(()=>{if(probing===work) probing=null;});
      probing=work;
      return work;
    }
    async function refresh(force = false): Promise<EligibilityResult> {
      try {await probe();} catch {return unknown();}
      if (stopped) return unknown();
      return check(force);
    }
    function scheduleProbe() {
      if (stopped || document.visibilityState !== 'visible') return;
      if (timer !== undefined) clearTimeout(timer);
      timer=setTimeout(()=>{timer=undefined;void probe().catch(()=>{});},1200);
    }
    function onClick(event: MouseEvent) {
      // Account/workspace switches normally occur through menu items or buttons.
      // Debounce UI hints and verify the session instead of trusting DOM labels.
      if (event.target instanceof Element && event.target.closest('[role="menuitem"],[role="menuitemradio"],[role="option"],button[data-testid*="account"],button[data-testid*="profile"],button[data-testid*="workspace"]')) scheduleProbe();
    }
    const listener: Parameters<typeof browser.runtime.onMessage.addListener>[0] = (message,sender,sendResponse) => {
      if (sender.id !== browser.runtime.id) return false;
      if (message?.type === BADGE_MESSAGE) {
        sendResponse({pending:checking,result:latest && badge(latest)});
        return false;
      }
      if (message?.type !== CHECK_TAB_MESSAGE) return false;
      void refresh(message.force === true).then(sendResponse,()=>sendResponse(null));
      return true;
    };
    browser.runtime.onMessage.addListener(listener);
    document.addEventListener('visibilitychange',scheduleProbe);
    document.addEventListener('click',onClick,true);
    window.addEventListener('focus',scheduleProbe);
    window.addEventListener('pageshow',scheduleProbe);
    const interval=setInterval(()=>{
      if(document.visibilityState==='visible') void probe().catch(()=>{});
    },30000);
    void refresh().catch(()=>{});
    ctx.onInvalidated(()=>{
      stopped=true;revision++;latest=null;identity=undefined;
      clearInterval(interval);
      if(timer!==undefined) clearTimeout(timer);
      document.removeEventListener('visibilitychange',scheduleProbe);
      document.removeEventListener('click',onClick,true);
      window.removeEventListener('focus',scheduleProbe);
      window.removeEventListener('pageshow',scheduleProbe);
      browser.runtime.onMessage.removeListener(listener);
    });
  },
});
