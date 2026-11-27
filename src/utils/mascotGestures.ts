export type MascotState = 'empty' | 'typing' | 'done' | 'sleepy';

export type CuteGesture = 'none' | 'wave' | 'hop' | 'peek' | 'heart' | 'wiggle';

export interface TapReaction {
  gesture: CuteGesture;
  bubble: string;
}

const EMPTY_GESTURE_CYCLE: CuteGesture[] = ['wave', 'peek', 'hop', 'wiggle'];
const TYPING_GESTURE_CYCLE: CuteGesture[] = ['peek', 'wiggle', 'heart'];

const TAP_REACTIONS: TapReaction[] = [
  { gesture: 'heart', bubble: 'Hehe! ✨' },
  { gesture: 'hop', bubble: 'Ready to shift!' },
  { gesture: 'wave', bubble: 'Hi there!' },
  { gesture: 'wiggle', bubble: 'You got this!' },
];

/**
 * Deterministically picks the next autonomous cute gesture for Scripty
 * based on current app state and cycle step.
 */
export function getNextIdleGesture(
  state: MascotState,
  step: number
): CuteGesture {
  const safeStep = Math.abs(Math.floor(step));
  if (state === 'sleepy') return 'none';
  if (state === 'done') return 'heart';
  if (state === 'typing') {
    return TYPING_GESTURE_CYCLE[safeStep % TYPING_GESTURE_CYCLE.length];
  }
  return EMPTY_GESTURE_CYCLE[safeStep % EMPTY_GESTURE_CYCLE.length];
}

/**
 * Returns a playful gesture and temporary speech bubble when the user taps Scripty.
 */
export function getTapReaction(tapCount: number): TapReaction {
  const index = Math.abs(Math.floor(tapCount)) % TAP_REACTIONS.length;
  return TAP_REACTIONS[index];
}

/**
 * Decides whether to bypass the opening animation (e.g. ?autostart=1 or reduced motion).
 */
export function shouldSkipOpening(
  search: string,
  prefersReducedMotion: boolean
): boolean {
  if (prefersReducedMotion) return true;
  try {
    const params = new URLSearchParams(search);
    return params.get('autostart') === '1';
  } catch {
    return false;
  }
}
