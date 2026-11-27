export type MascotState = 'empty' | 'typing' | 'done' | 'sleepy';

export type MascotGesture =
  | 'wave'
  | 'peekTilt'
  | 'happyHop'
  | 'shyBlush'
  | 'thinkTap'
  | 'celebrate'
  | 'snooze'
  | 'boop';

export const BOOP_PHRASES = [
  'Hehe! ✨',
  'Boop!',
  'Let’s shift!',
  'You got this!',
] as const;

const GESTURE_CYCLES: Record<MascotState, readonly MascotGesture[]> = {
  empty: ['wave', 'peekTilt', 'happyHop', 'shyBlush'],
  typing: ['thinkTap', 'peekTilt', 'shyBlush'],
  done: ['celebrate'],
  sleepy: ['snooze'],
};

/**
 * Returns the default starting gesture for a given mascot app state.
 */
export function getDefaultGesture(state: MascotState): MascotGesture {
  return GESTURE_CYCLES[state][0];
}

/**
 * Advances to the next cute autonomous gesture within the current state's cycle.
 */
export function getNextGesture(
  state: MascotState,
  current: MascotGesture
): MascotGesture {
  const cycle = GESTURE_CYCLES[state];
  const idx = cycle.indexOf(current);
  if (idx === -1) return cycle[0];
  return cycle[(idx + 1) % cycle.length];
}

/**
 * Returns a playful boop phrase cycling deterministically by tap count.
 */
export function getBoopPhrase(tapCount: number): string {
  const safeIndex = Math.abs(tapCount) % BOOP_PHRASES.length;
  return BOOP_PHRASES[safeIndex];
}

/**
 * Resolves the speech bubble text given the app state and whether Scripty was just booped.
 */
export function getMascotBubbleText(
  state: MascotState,
  boopPhrase: string | null
): string | null {
  if (boopPhrase) return boopPhrase;
  switch (state) {
    case 'empty':
      return 'Paste your script!';
    case 'typing':
      return 'Nice one…';
    case 'done':
      return 'Done! ✓';
    case 'sleepy':
      return null;
  }
}

/**
 * Determines whether the opening animation should be skipped (e.g. via ?autostart=1 or reduced motion).
 */
export function shouldSkipOpeningAnimation(
  search: string,
  prefersReducedMotion: boolean
): boolean {
  if (prefersReducedMotion) return true;
  const params = new URLSearchParams(search);
  return params.get('autostart') === '1';
}
