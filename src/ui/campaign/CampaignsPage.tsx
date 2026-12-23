import { useState } from 'react';
import { content } from '../../content';
import { campaignName, campaigns } from '../../content/campaigns';
import { progressText, readProgress, type Progress } from '../../game/progress';
import { goUp, open } from '../address';
import { CopyText } from '../CopyText';
import { NATION_MARKS } from '../icons';
import { PasteCode } from '../PasteCode';
import { wonOf } from './wonOf';

/** Whose war to play, and taking what was won to another device. */
export function CampaignsPage({ progress, onProgress }: { progress: Progress; onProgress: (progress: Progress) => void }) {
  const [pasting, setPasting] = useState(false);
  return (
    <main className="menu-page leader-page campaigns-page">
      <header>
        <button type="button" className="back" aria-label="Back to the main menu" onClick={() => goUp('')}>‹</button>
        <div>
          <h1>Campaign</h1>
          <p>{wonOf(campaigns, progress)}</p>
        </div>
      </header>
      <ul className="wars">
        {campaigns.map((campaign) => (
          <li key={campaign.leader}>
            <button type="button" className={`you-${campaign.leader}`} onClick={() => open(`#campaign/${campaign.leader}`)}>
              <span className="mark">{NATION_MARKS[campaign.leader]}</span>
              <span>
                {campaignName(campaign, content)}
                <small>{wonOf([campaign], progress)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="actions">
        <CopyText label="Copy progress" name="Progress code" text={() => progressText(progress)} />
        <button type="button" onClick={() => setPasting(true)}>Load progress</button>
      </div>
      {pasting && (
        <PasteCode
          title="Load progress"
          hint="Paste the code from your other device here. Battles you have won on this one stay won."
          action="Load it"
          onClose={() => setPasting(false)}
          onRead={(text) => {
            const read = readProgress(text);
            if ('problem' in read) return read.problem;
            onProgress(read.progress);
            setPasting(false);
          }}
        />
      )}
    </main>
  );
}
