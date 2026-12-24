/** Nothing can draw models where the tests run, so every page falls back to the flat board. Tests of the models bring their own. */
import { vi } from 'vitest';

vi.mock('../src/ui/battle/models/board', () => ({
  openBoard: () => {
    throw new Error('Nothing can be drawn here');
  },
}));
