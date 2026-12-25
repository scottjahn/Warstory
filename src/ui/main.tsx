import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { keepOnDevice } from './install';
import { followDevice } from './settings';
import { listen } from './sound/player';
import './styles.css';
import './battle/battle.css';
import './battle/tables.css';
import './battle/models/models.css';
import './decks/decks.css';
import './online/online.css';
import './campaign/campaign.css';

followDevice();
listen();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
if (import.meta.env.PROD) void keepOnDevice();
