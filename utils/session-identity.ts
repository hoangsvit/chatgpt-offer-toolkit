// Read only the account identity from the official same-origin session.
// Never return, persist, or log the access token or the session response.
export async function sessionIdentity(): Promise<string | null> {
  const response = await fetch('/api/auth/session', {
    credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error('Session check unavailable');
  const session = await response.json();
  if (!session || typeof session !== 'object') throw Error('Invalid session');
  if (typeof session.accessToken !== 'string' || !session.accessToken) return null;
  const user = session.user;
  const id = typeof user?.id === 'string' ? user.id : typeof user?.email === 'string' ? user.email : '';
  if (!id) throw Error('Session identity unavailable');
  const workspace = typeof session.account?.id === 'string' ? session.account.id :
    typeof session.account?.account_id === 'string' ? session.account.account_id : '';
  return JSON.stringify([id,workspace]);
}
