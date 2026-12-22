import { legalCommands, nextInt, type Command, type Content, type PlayerView, type RngState } from '../engine';

/** Picks any legal command. It never tries to win, which makes it good at finding rules bugs. */
export function randomCommand(view: PlayerView, content: Content, rng: RngState): Command {
  const commands = legalCommands(view, content);
  return commands[nextInt(rng, 0, commands.length - 1)];
}
