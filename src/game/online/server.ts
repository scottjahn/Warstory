/** Finding the server: the one the page came from, or another whose address was typed in. */

/** The address someone typed as a full one that ends in a slash, or null if it cannot be one. */
export function readServer(typed: string): string | null {
  const text = typed.trim();
  if (!text || /^(?!https?:)[a-z]+:\/\//i.test(text)) return null;
  // A computer at home has no certificate. Everything else has to have one, or a page on https could not reach it.
  const atHome = /^(localhost|127\.|10\.|192\.168\.|\[)/i.test(text);
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `${atHome ? 'http' : 'https'}://${text}`);
    const folder = url.pathname.replace(/[^/]*$/, '');
    return url.origin + folder;
  } catch {
    return null;
  }
}

export const socketAddress = (server: string): string => `${server.replace(/^http/, 'ws')}ws`;
export const inviteLink = (server: string, code: string): string => `${server}#join/${code}`;

/** Whether this address is a Warstory server: `none` when something else answers there, `silent` when nothing does. */
export async function askServer(server: string): Promise<'yes' | 'none' | 'silent'> {
  try {
    const answer = await fetch(`${server}api/hello`, { cache: 'no-store' });
    // The proxy in front of a server that is restarting answers for it, with an error in the 500s.
    if (answer.status >= 500) return 'silent';
    if (!answer.ok) return 'none';
    return ((await answer.json()) as { warstory?: unknown }).warstory === true ? 'yes' : 'none';
  } catch (e) {
    return e instanceof SyntaxError ? 'none' : 'silent';
  }
}
