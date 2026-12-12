import { SessionData, sessionOptions } from '@/lib/auth';

/**
 * Called when a request needs a signed-in customer but the session is empty. If the browser DID send the login cookie, the
 * cookie could not be read (it expired, or SESSION_SECRET was changed since the customer signed in): say so in the logs,
 * so "signed in on the page but refused by the server" can be told apart from "no cookie sent at all".
 */
export function noteUnreadableSession(request: Request, session: Partial<SessionData>, where: string) {
  if (session.isLoggedIn && session.userId) return;
  const name = sessionOptions.cookieName;
  const sent = (request.headers.get('cookie') || '').split(';').some((c) => c.trim().startsWith(`${name}=`));
  console.warn(`[session] ${where}: no signed-in customer. Login cookie sent by the browser: ${sent ? 'yes (unreadable or empty: expired, or SESSION_SECRET changed)' : 'no'}`);
}
