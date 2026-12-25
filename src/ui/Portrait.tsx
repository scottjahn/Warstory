import { NATION_MARKS } from './icons';

/** A leader's picture with the mark of their nation in the corner. Until the picture is there, the mark stands alone. */
export const Portrait = ({ leader }: { leader: string }) => (
  <span className="mark portrait">
    <img src={`art/leader-${leader}.webp`} alt="" decoding="async" draggable={false} />
    <i>{NATION_MARKS[leader]}</i>
  </span>
);
