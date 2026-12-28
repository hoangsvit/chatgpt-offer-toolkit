import { encode } from 'uqr';
import { validCheckoutUrl } from './checkout';

// Encode locally, with a four-module quiet zone and no remote QR service.
export function checkoutQrMatrix(value: string): { size: number; path: string } {
  const url = validCheckoutUrl(value);
  if (!url) throw new Error('Invalid checkout URL');
  const { data } = encode(url, { ecc: 'M', border: 0 });
  const quiet = 4;
  const size = data.length + quiet * 2;
  const segments: string[] = [];
  data.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) segments.push('M'+(x+quiet)+' '+(y+quiet)+'h1v1h-1z');
  }));
  return { size, path: segments.join('') };
}
