import type { CampaignBattle } from '../../content/campaigns';
import { Sources } from '../Sources';

/** What really happened, and where to read more. */
export function History({ battle: { note, sources } }: { battle: CampaignBattle }) {
  return (
    <section aria-label="What really happened" className="history">
      <h3>What really happened</h3>
      <p>{note}</p>
      <Sources of={sources} />
    </section>
  );
}
