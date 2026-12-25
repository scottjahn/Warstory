import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LOUDEST, type Settings } from '../game/settings';
import { Dialog } from './battle/Dialog';
import { chooseBoard, useBoard } from './battle/currentBoard';
import { change, deviceIsStill, useSettings, wantsStillness } from './settings';
import { sample } from './sound/player';

const MOTION: Record<Settings['motion'], string> = { device: 'As set on this device', full: 'Everything moves', less: 'As little as possible' };

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { sound, music, vibrate, motion } = useSettings();
  const board = useBoard();
  const still = wantsStillness();
  const volume = (label: string, value: number, onChange: (value: number) => void, onDone?: () => void) => (
    <label className="volume">
      <span>{label}</span>
      <input type="range" min={0} max={LOUDEST} step={1} value={value} aria-valuetext={value === 0 ? 'Off' : `${value} of ${LOUDEST}`} onChange={(e) => onChange(Number(e.target.value))} onPointerUp={onDone} onKeyUp={onDone} />
      <output>{value === 0 ? 'Off' : value}</output>
    </label>
  );
  return (
    <Dialog label="Settings" className="settings" onClose={onClose}>
      <h2>Settings</h2>
      {volume('Sounds', sound, (value) => change({ sound: value }), sample)}
      {volume('Music', music, (value) => change({ music: value }))}
      {'vibrate' in navigator && (
        <label className="check">
          <input type="checkbox" checked={vibrate} onChange={(e) => change({ vibrate: e.target.checked })} />
          <span>Vibrate when you are hit</span>
        </label>
      )}
      <label className="check">
        <input type="checkbox" checked={board === 'models'} disabled={still} onChange={(e) => chooseBoard(e.target.checked ? 'models' : 'flat')} />
        <span>
          Units in 3D
          <small>{still ? 'Not while motion is reduced' : 'Off shows flat cards, for older devices'}</small>
        </span>
      </label>
      <label className="choice">
        <span>Motion</span>
        <select value={motion} onChange={(e) => change({ motion: e.target.value as Settings['motion'] })}>
          {Object.entries(MOTION).map(([value, words]) => (
            <option key={value} value={value}>{words}</option>
          ))}
        </select>
        {motion === 'device' && deviceIsStill() && <small>This device asks for as little as possible.</small>}
      </label>
      {globalThis.matchMedia?.('(any-pointer: fine)').matches && <p className="keys">With a keyboard: the arrows move, Enter picks up and uses, Escape puts back.</p>}
      <footer>
        <button type="button" className="primary" onClick={onClose}>Done</button>
      </footer>
    </Dialog>
  );
}

/** The button, and the settings over whatever is open, another dialog too. */
export function SettingsButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Settings</button>
      {open && createPortal(<SettingsDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
