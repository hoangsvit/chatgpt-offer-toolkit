export const OFFER_URL = 'https://chatgpt.com/?promo_campaign=team-1-month-free';
export const BUSINESS_SINGLE_SEAT_OFFER_URL = 'https://chatgpt.com/pricing/offers?promoCode=WTHH7YCT5WGTRD6H';
export const PLUS_OFFER_URL = 'https://chatgpt.com/explore/plus?promo_campaign=plus-1-month-free';
export const EPLUS_URL = 'https://eplus.dev';
export const SUPPORT_URL = 'https://t.me/eplus_news';
// Store listing URLs, filled in after the first Chrome Web Store / AMO
// submission creates the items. While empty, the GitHub flavor hides its
// "install from the store" suggestion instead of linking nowhere.
export const CHROME_STORE_URL = 'https://chromewebstore.google.com/detail/iiinoehaopmmhfbacmbeaplimfjlgpnk';
export const FIREFOX_STORE_URL = 'https://addons.mozilla.org/firefox/addon/chatgpt-offer-toolkit/';
export function storeUrlForBrowser(firefox: boolean): string {
  return firefox ? FIREFOX_STORE_URL : CHROME_STORE_URL;
}
