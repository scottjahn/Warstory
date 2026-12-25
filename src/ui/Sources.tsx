import type { Source } from '../content';

/** Where a piece of history comes from. The pages open beside the game, never in its place. */
export function Sources({ of }: { of: Source[] }) {
  return (
    <p className="sources">
      {of.length === 1 ? 'Source: ' : 'Sources: '}
      {of.map(({ name, url }, i) => (
        <span key={url}>
          {i > 0 && '; '}
          <a href={url} target="_blank" rel="noreferrer">{name}</a>
        </span>
      ))}
    </p>
  );
}
