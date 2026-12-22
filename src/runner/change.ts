import type { Content } from '../engine';

/** `rules.startingLife=25` or `cards.stuka.cost=5`: the real content with one number changed. */
export function withChange(content: Content, change: string): Content {
  const [path, value] = change.split('=');
  const copy = structuredClone(content);
  const keys = path.split('.');
  let at = copy as unknown as Record<string, unknown>;
  for (const key of keys.slice(0, -1)) at = at?.[key] as Record<string, unknown>;
  const last = keys.at(-1)!;
  if (value === undefined || !at || !(last in at)) throw new Error(`--set ${change}: there is no such number. Example: rules.startingLife=25`);
  at[last] = JSON.parse(value);
  return copy;
}
