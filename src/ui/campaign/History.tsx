import type { CampaignBattle } from '../../content/campaigns';

/** What really happened, and where to read more. */
export function History({ battle: { note, sources } }: { battle: CampaignBattle }) {
  return (
    <section aria-label="What really happened" className="history">
      <h3>What really happened</h3>
      <p>{note}</p>
      <p className="sources">
        {sources.length === 1 ? 'Source: ' : 'Sources: '}
        {sources.map(({ name, url }, i) => (
          <span key={url}>
            {i > 0 && '; '}
            <a href={url} target="_blank" rel="noreferrer">{name}</a>
          </span>
        ))}
      </p>
    </section>
  );
}
