import { mapSize, onMap, type Campaign, type CampaignBattle } from '../../content/campaigns';
import type { Progress } from '../../game/progress';
import { LEVEL_NAMES } from '../Picks';
import { FINLAND, LAKES, LAND } from './coasts';

interface Props {
  campaign: Campaign;
  progress: Progress;
  chosen: CampaignBattle;
  onChoose: (battle: CampaignBattle) => void;
}

/** Where the battles were. Many lie close together, so each button stands clear of the others with a line to its place. */
export function CampaignMap({ campaign: { map, battles }, progress, chosen, onChoose }: Props) {
  const { width, height } = mapSize(map);
  const points = (shape: [number, number][]) => shape.map(([east, north]) => onMap(map, [north, east]).map((n) => n.toFixed(2)).join()).join(' ');
  return (
    <div className="campaign-map" style={{ aspectRatio: `${width} / ${height}` }}>
      <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        {LAND.map((shape, i) => <polygon key={i} points={points(shape)} />)}
        {LAKES.map((shape, i) => <polygon key={i} className="lake" points={points(shape)} />)}
        {map.borders && FINLAND.map((part, i) => <polyline key={i} points={points(part)} />)}
        {battles.map(({ id, place, badge }) => {
          const [[x, y], [bx, by]] = [onMap(map, place), onMap(map, badge)];
          return (
            <g key={id} className={id === chosen.id ? 'chosen' : ''}>
              <line x1={x} y1={y} x2={bx} y2={by} />
              <circle cx={x} cy={y} r={width / 100} />
            </g>
          );
        })}
      </svg>
      {battles.map((battle, i) => {
        const [x, y] = onMap(map, battle.badge);
        const won = progress[battle.id];
        return (
          <button
            key={battle.id}
            type="button"
            className={`badge${won ? ' won' : ''}`}
            style={{ left: `${(100 * x) / width}%`, top: `${(100 * y) / height}%` }}
            aria-pressed={battle.id === chosen.id}
            aria-label={`Battle ${i + 1}: ${battle.name}${won ? `, won on ${LEVEL_NAMES[won]}` : ''}`}
            onClick={() => onChoose(battle)}
          >
            {i + 1}
          </button>
        );
      })}
    </div>
  );
}
