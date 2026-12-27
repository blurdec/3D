/** Milestone photographs shared with the public growth slider. */
export const milestones = [0, 15, 60, 150, 320] as const;
export function scenery(rounds: number): string {
  const stage = milestones.reduce<number>((last, at) => rounds >= at ? at : last, 0);
  return `/i/grow-${stage}-640.webp`;
}
