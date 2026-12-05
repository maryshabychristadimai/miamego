export type CelebrationStep = 'gifts' | 'addons' | 'confirm';
export function nextCelebrationStep(step: CelebrationStep): CelebrationStep {
  return step === 'gifts' ? 'addons' : 'confirm';
}