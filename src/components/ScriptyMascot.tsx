import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type CuteGesture,
  type MascotState,
  getNextIdleGesture,
  getTapReaction,
} from '../utils/mascotGestures';

export type { MascotState };

interface ScriptyMascotProps {
  state: MascotState;
  onInteract?: () => void;
}

const BUBBLE_TEXT: Record<MascotState, string | null> = {
  empty: 'Paste your script!',
  typing: 'Nice one…',
  done: 'Done! ✓',
  sleepy: null,
};

/**
 * Tiny clay-style Scripty face avatar for the header menu button.
 */
export function ScriptyAvatar({
  className = 'h-7 w-7',
}: {
  className?: string;
}) {
  return (
    <motion.svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={className}
      whileHover={{ rotate: [0, -8, 8, 0] }}
      transition={{ duration: 0.45, ease: 'easeInOut' }}
    >
      <defs>
        <radialGradient id="scripty-avatar-grad" cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FF967D" />
          <stop offset="52%" stopColor="#F5604A" />
          <stop offset="100%" stopColor="#CE3A28" />
        </radialGradient>
      </defs>
      {/* Cute little top curl */}
      <path
        d="M19.5 8.5C19.2 4.8 23.5 3.6 24.4 6.3C24.9 7.8 23.1 9.1 21.8 8.8"
        stroke="#F5604A"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Round clay bean head */}
      <circle cx="20" cy="22" r="14" fill="url(#scripty-avatar-grad)" />
      {/* Soft top-left specular sheen */}
      <ellipse
        cx="14.5"
        cy="15.5"
        rx="4"
        ry="2.2"
        transform="rotate(-28 14.5 15.5)"
        fill="#FFFFFF"
        fillOpacity="0.28"
      />
      {/* Glossy eyes */}
      <circle cx="15.2" cy="21.5" r="2.7" fill="#1E1E1E" />
      <circle cx="24.8" cy="21.5" r="2.7" fill="#1E1E1E" />
      <circle cx="14.3" cy="20.4" r="1" fill="#FFFFFF" />
      <circle cx="23.9" cy="20.4" r="1" fill="#FFFFFF" />
      {/* Gentle smile */}
      <path
        d="M17.2 26.2C18.4 27.6 21.6 27.6 22.8 26.2"
        stroke="#1E1E1E"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

/**
 * "Scripty" — soft 3D clay-like coral red (#F5604A) bean character with
 * 4 reactive states, lively autonomous movement, cute periodic gestures,
 * natural blinking, and tap-to-say-hi reactions.
 */
export function ScriptyMascot({ state, onInteract }: ScriptyMascotProps) {
  const [blinking, setBlinking] = useState(false);
  const [gesture, setGesture] = useState<CuteGesture>('none');
  const [tapBubble, setTapBubble] = useState<string | null>(null);
  const [gestureNonce, setGestureNonce] = useState(0);

  const tapCountRef = useRef(0);
  const idleStepRef = useRef(0);
  const gestureTimerRef = useRef<number | null>(null);
  const tapBubbleTimerRef = useRef<number | null>(null);

  // Occasional natural blink when awake
  useEffect(() => {
    if (state === 'sleepy') {
      setBlinking(false);
      return;
    }

    let timeoutId: number;
    let blinkEndId: number;
    const scheduleBlink = () => {
      const delay = 2800 + Math.random() * 2400;
      timeoutId = window.setTimeout(() => {
        setBlinking(true);
        blinkEndId = window.setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 130);
      }, delay);
    };

    scheduleBlink();
    return () => {
      window.clearTimeout(timeoutId);
      window.clearTimeout(blinkEndId);
    };
  }, [state]);

  // Autonomous cute idle gestures every few seconds while awake
  useEffect(() => {
    if (state === 'sleepy') {
      setGesture('none');
      return;
    }

    if (state === 'done') {
      setGesture('heart');
      return;
    }

    const triggerIdleGesture = () => {
      const next = getNextIdleGesture(state, idleStepRef.current);
      idleStepRef.current += 1;
      setGesture(next);
      setGestureNonce((n) => n + 1);
      if (gestureTimerRef.current) window.clearTimeout(gestureTimerRef.current);
      gestureTimerRef.current = window.setTimeout(() => {
        setGesture('none');
      }, 1500);
    };

    // Perform an initial greeting gesture shortly after appearing
    const firstTimer = window.setTimeout(triggerIdleGesture, 1600);
    const intervalId = window.setInterval(triggerIdleGesture, 4600);

    return () => {
      window.clearTimeout(firstTimer);
      window.clearInterval(intervalId);
      if (gestureTimerRef.current) window.clearTimeout(gestureTimerRef.current);
    };
  }, [state]);

  // Clean up tap bubble timer on unmount
  useEffect(() => {
    return () => {
      if (tapBubbleTimerRef.current) {
        window.clearTimeout(tapBubbleTimerRef.current);
      }
    };
  }, []);

  const handleTap = useCallback(() => {
    onInteract?.();
    const reaction = getTapReaction(tapCountRef.current);
    tapCountRef.current += 1;

    setGesture(reaction.gesture);
    setGestureNonce((n) => n + 1);
    setTapBubble(reaction.bubble);

    if (gestureTimerRef.current) window.clearTimeout(gestureTimerRef.current);
    gestureTimerRef.current = window.setTimeout(() => {
      setGesture('none');
    }, 1550);

    if (tapBubbleTimerRef.current) {
      window.clearTimeout(tapBubbleTimerRef.current);
    }
    tapBubbleTimerRef.current = window.setTimeout(() => {
      setTapBubble(null);
    }, 1900);
  }, [onInteract]);

  const activeBubble = tapBubble ?? BUBBLE_TEXT[state];
  const isHappyEyes = gesture === 'heart' || state === 'done';
  const isPeeking = gesture === 'peek';
  const isWaving = gesture === 'wave' || (state === 'empty' && gesture === 'none');
  const isCheering = state === 'done' || gesture === 'heart';

  // Expressive body motion combining state + active cute gesture
  const bodyMotion =
    state === 'done'
      ? {
          y: [0, -8, 1, -5, 0],
          x: [0, 1.5, 0, -1.5, 0],
          rotate: [0, -4, 4, -2, 0],
          scaleY: [1, 1.06, 0.94, 1.03, 1],
          scaleX: [1, 0.96, 1.05, 0.98, 1],
          transition: {
            duration: 0.85,
            repeat: Infinity,
            repeatDelay: 0.25,
            ease: 'easeInOut' as const,
          },
        }
      : gesture === 'hop'
        ? {
            y: [0, 2.5, -11, 1.5, -5.5, 0],
            x: [0, 0, 2, 0, -1, 0],
            rotate: [0, 0, -4, 2, 3, 0],
            scaleY: [1, 0.89, 1.09, 0.93, 1.04, 1],
            scaleX: [1, 1.08, 0.94, 1.05, 0.97, 1],
            transition: { duration: 0.95, ease: 'easeInOut' as const },
          }
        : gesture === 'heart'
          ? {
              y: [0, -7, 1, -3, 0],
              rotate: [0, -5, 5, -2, 0],
              scaleY: [1, 1.06, 0.95, 1.02, 1],
              scaleX: [1, 0.96, 1.04, 0.99, 1],
              transition: { duration: 0.9, ease: 'easeInOut' as const },
            }
          : gesture === 'wiggle'
            ? {
                y: [0, -2.5, 0, -2.5, 0],
                x: [0, -2.5, 2.5, -1.5, 1.5, 0],
                rotate: [0, -7, 7, -5, 4, 0],
                transition: { duration: 0.85, ease: 'easeInOut' as const },
              }
            : gesture === 'peek'
              ? {
                  x: [0, 4, 4, 0],
                  y: [0, -2, -2, 0],
                  rotate: [0, 8, 8, 0],
                  transition: { duration: 1.35, ease: 'easeInOut' as const },
                }
              : gesture === 'wave'
                ? {
                    y: [0, -3.5, 0, -2, 0],
                    rotate: [0, -4, 3, -2, 0],
                    transition: { duration: 1.1, ease: 'easeInOut' as const },
                  }
                : state === 'sleepy'
                  ? {
                      y: [3, 4.8, 3],
                      rotate: [-1.5, 1.5, -1.5],
                      scaleY: [0.95, 0.92, 0.95],
                      scaleX: [1.02, 1.04, 1.02],
                      transition: {
                        duration: 3.4,
                        repeat: Infinity,
                        ease: 'easeInOut' as const,
                      },
                    }
                  : state === 'typing'
                    ? {
                        y: [0, -2, 0, -1.5, 0],
                        x: [0, 1.5, 0, -1, 0],
                        rotate: [0, 3, 1.5, -1.5, 0],
                        transition: {
                          duration: 3.6,
                          repeat: Infinity,
                          ease: 'easeInOut' as const,
                        },
                      }
                    : {
                        y: [0, -3, 0, -2, 0],
                        x: [0, 2.5, 0, -2, 0],
                        rotate: [0, 2.5, 0, -2.5, 0],
                        scaleY: [1, 1.02, 1, 1.01, 1],
                        transition: {
                          duration: 3.4,
                          repeat: Infinity,
                          ease: 'easeInOut' as const,
                        },
                      };

  const shadowScale =
    gesture === 'hop' || gesture === 'heart' || state === 'done'
      ? {
          scaleX: [1, 0.78, 1.05, 0.88, 1],
          opacity: [1, 0.65, 1, 0.8, 1],
          transition: {
            duration: 0.9,
            repeat: state === 'done' ? Infinity : 0,
            repeatDelay: 0.25,
          },
        }
      : { scaleX: 1, opacity: 1 };

  const eyeOffsetX = isPeeking ? 2.6 : state === 'typing' ? 1.2 : 0;
  const eyeOffsetY = isPeeking ? -1.4 : state === 'typing' ? -2 : 0;

  return (
    <div
      className="pointer-events-none relative flex items-end select-none"
      data-testid="scripty-mascot"
      data-mascot-state={state}
      data-mascot-gesture={gesture}
    >
      {/* Interactive Tappable 3D Clay Bean Character */}
      <button
        type="button"
        onClick={handleTap}
        aria-label="Say hi to Scripty"
        className="pointer-events-auto relative h-[86px] w-[78px] shrink-0 cursor-pointer rounded-3xl active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB8]"
      >
        <svg
          viewBox="0 0 96 106"
          fill="none"
          aria-hidden="true"
          className="h-full w-full overflow-visible"
        >
          <defs>
            {/* Soft 3D clay body gradient */}
            <radialGradient
              id="scripty-body"
              cx="34%"
              cy="26%"
              r="74%"
              fx="30%"
              fy="22%"
            >
              <stop offset="0%" stopColor="#FF977E" />
              <stop offset="46%" stopColor="#F5604A" />
              <stop offset="86%" stopColor="#DA412F" />
              <stop offset="100%" stopColor="#BC3020" />
            </radialGradient>

            {/* Limb clay shading */}
            <radialGradient id="scripty-limb" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FF886E" />
              <stop offset="65%" stopColor="#F5604A" />
              <stop offset="100%" stopColor="#C93827" />
            </radialGradient>

            {/* Warm rim light bounce on lower belly */}
            <linearGradient
              id="scripty-rim"
              x1="50%"
              y1="65%"
              x2="50%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#FFF176" stopOpacity="0" />
              <stop offset="100%" stopColor="#FFB3D1" stopOpacity="0.28" />
            </linearGradient>

            {/* Soft ground contact shadow */}
            <radialGradient id="scripty-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#1E1E1E" stopOpacity="0.2" />
              <stop offset="70%" stopColor="#1E1E1E" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#1E1E1E" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Reactive ground shadow */}
          <motion.ellipse
            cx="48"
            cy="99"
            rx="25"
            ry="5.5"
            fill="url(#scripty-shadow)"
            animate={shadowScale}
            style={{ originX: '48px', originY: '99px' }}
          />

          {/* Animated Character Group */}
          <motion.g
            key={`${state}-${gesture}-${gestureNonce}`}
            animate={bodyMotion}
            style={{ originX: '48px', originY: '88px' }}
          >
            {/* Stubby little feet with subtle playful bounce */}
            <motion.ellipse
              cx={state === 'sleepy' ? 35 : 37}
              cy={state === 'sleepy' ? 91 : 90}
              rx="8"
              ry="6"
              fill="url(#scripty-limb)"
              animate={
                gesture === 'hop' || gesture === 'wiggle'
                  ? { y: [0, -2, 0, -1.5, 0] }
                  : { y: 0 }
              }
              transition={{ duration: 0.7 }}
            />
            <motion.ellipse
              cx={state === 'sleepy' ? 61 : 59}
              cy={state === 'sleepy' ? 91 : 90}
              rx="8"
              ry="6"
              fill="url(#scripty-limb)"
              animate={
                gesture === 'hop' || gesture === 'wiggle'
                  ? { y: [0, -1, -2.5, 0] }
                  : { y: 0 }
              }
              transition={{ duration: 0.7, delay: 0.08 }}
            />

            {/* Left stubby arm */}
            {isCheering ? (
              <motion.path
                d="M23 56C15 47 13 38 17 34C21 30 26 36 28 45"
                fill="url(#scripty-limb)"
                animate={{ rotate: [0, -10, 6, -8, 0] }}
                transition={{
                  duration: 0.75,
                  repeat: state === 'done' ? Infinity : 0,
                  ease: 'easeInOut',
                }}
                style={{ originX: '25px', originY: '52px' }}
              />
            ) : (
              <motion.ellipse
                cx="20"
                cy={state === 'sleepy' ? 68 : 64}
                rx="7"
                ry="10.5"
                transform={`rotate(${state === 'sleepy' ? 18 : 24} 20 ${state === 'sleepy' ? 68 : 64})`}
                fill="url(#scripty-limb)"
                animate={
                  gesture === 'wiggle' || gesture === 'hop'
                    ? { rotate: [0, -14, 10, -8, 0] }
                    : state === 'empty'
                      ? { rotate: [0, -6, 0, 5, 0] }
                      : { rotate: 0 }
                }
                transition={{
                  duration: gesture === 'none' ? 3.2 : 0.85,
                  repeat: gesture === 'none' && state === 'empty' ? Infinity : 0,
                  ease: 'easeInOut',
                }}
                style={{ originX: '24px', originY: '58px' }}
              />
            )}

            {/* Right stubby arm — reactive to state and gestures */}
            {isCheering && (
              <motion.path
                d="M73 56C81 47 83 38 79 34C75 30 70 36 68 45"
                fill="url(#scripty-limb)"
                animate={{ rotate: [0, 10, -6, 8, 0] }}
                transition={{
                  duration: 0.75,
                  repeat: state === 'done' ? Infinity : 0,
                  ease: 'easeInOut',
                }}
                style={{ originX: '71px', originY: '52px' }}
              />
            )}

            {!isCheering && isWaving && (
              <motion.g
                style={{ originX: '72px', originY: '58px' }}
                animate={{
                  rotate:
                    gesture === 'wave'
                      ? [0, -24, 8, -22, 6, -16, 0]
                      : [0, -16, 4, -14, 0],
                }}
                transition={{
                  duration: gesture === 'wave' ? 1.1 : 1.8,
                  repeat: gesture === 'wave' ? 0 : Infinity,
                  repeatDelay: 1.5,
                  ease: 'easeInOut',
                }}
              >
                <ellipse
                  cx="78"
                  cy="47"
                  rx="6.8"
                  ry="11"
                  transform="rotate(36 78 47)"
                  fill="url(#scripty-limb)"
                />
              </motion.g>
            )}

            {!isCheering && !isWaving && state !== 'typing' && (
              <motion.ellipse
                cx="76"
                cy={state === 'sleepy' ? 68 : 64}
                rx="7"
                ry="10.5"
                transform={`rotate(${state === 'sleepy' ? -18 : -22} 76 ${state === 'sleepy' ? 68 : 64})`}
                fill="url(#scripty-limb)"
                animate={
                  gesture === 'hop' || gesture === 'wiggle'
                    ? { rotate: [0, 16, -8, 12, 0] }
                    : { rotate: 0 }
                }
                transition={{ duration: 0.85, ease: 'easeInOut' }}
                style={{ originX: '72px', originY: '58px' }}
              />
            )}

            {/* Bouncy clay curl on top of the head */}
            <motion.g
              style={{ originX: '48px', originY: '20px' }}
              animate={
                state === 'sleepy'
                  ? { rotate: [0, 2, 0] }
                  : gesture !== 'none' || state === 'done'
                    ? { rotate: [0, -10, 8, -5, 0] }
                    : { rotate: [0, 5, 0, -4, 0] }
              }
              transition={{
                duration: gesture !== 'none' ? 0.85 : 3.2,
                repeat: gesture === 'none' ? Infinity : 0,
                ease: 'easeInOut',
              }}
            >
              <path
                d="M46 21C44 10 55 7 58 14C60 18.5 55 22 51 20.5"
                stroke="#F5604A"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <path
                d="M47 17.5C47.5 12.5 53 11 55 14"
                stroke="#FF9D85"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeOpacity="0.65"
              />
            </motion.g>

            {/* Soft 3D bean torso/head */}
            <path
              d="M48 18C67.5 18 76 34 75.5 56C75 77 67 90 48 90C29 90 21 77 20.5 56C20 34 28.5 18 48 18Z"
              fill="url(#scripty-body)"
            />
            {/* Ambient bounce highlight */}
            <path
              d="M48 18C67.5 18 76 34 75.5 56C75 77 67 90 48 90C29 90 21 77 20.5 56C20 34 28.5 18 48 18Z"
              fill="url(#scripty-rim)"
            />

            {/* Soft clay top-left glossy highlight */}
            <ellipse
              cx="35"
              cy="31"
              rx="10.5"
              ry="5.5"
              transform="rotate(-26 35 31)"
              fill="#FFFFFF"
              fillOpacity="0.3"
            />

            {/* Soft rosy cheeks (glow warmer on cute gestures) */}
            <ellipse
              cx="30.5"
              cy="56"
              rx={isHappyEyes ? 6 : 5.2}
              ry={isHappyEyes ? 3.5 : 3}
              fill="#FFB3D1"
              fillOpacity={isHappyEyes ? 0.65 : 0.45}
            />
            <ellipse
              cx="65.5"
              cy="56"
              rx={isHappyEyes ? 6 : 5.2}
              ry={isHappyEyes ? 3.5 : 3}
              fill="#FFB3D1"
              fillOpacity={isHappyEyes ? 0.65 : 0.45}
            />

            {/* Eyes — reactive per state & cute gesture */}
            {state === 'sleepy' ? (
              <g>
                <path
                  d="M32 49C34.5 52.5 39.5 52.5 42 49"
                  stroke="#1E1E1E"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <path
                  d="M54 49C56.5 52.5 61.5 52.5 64 49"
                  stroke="#1E1E1E"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </g>
            ) : gesture === 'heart' ? (
              /* Cute joyful ^ ^ happy squint eyes */
              <g>
                <path
                  d="M32 50C34.5 45.5 39.5 45.5 42 50"
                  stroke="#1E1E1E"
                  strokeWidth="2.9"
                  strokeLinecap="round"
                />
                <path
                  d="M54 50C56.5 45.5 61.5 45.5 64 50"
                  stroke="#1E1E1E"
                  strokeWidth="2.9"
                  strokeLinecap="round"
                />
              </g>
            ) : blinking ? (
              <g>
                <line
                  x1="32"
                  y1="48"
                  x2="42"
                  y2="48"
                  stroke="#1E1E1E"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <line
                  x1="54"
                  y1="48"
                  x2="64"
                  y2="48"
                  stroke="#1E1E1E"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </g>
            ) : (
              <motion.g
                animate={
                  state === 'typing' && gesture === 'none'
                    ? { x: [-1.5, 2, -1.5] }
                    : { x: 0 }
                }
                transition={{
                  duration: 3.4,
                  repeat: state === 'typing' && gesture === 'none' ? Infinity : 0,
                  ease: 'easeInOut',
                }}
              >
                {/* Left big glossy eye */}
                <circle
                  cx={37 + eyeOffsetX}
                  cy={48 + eyeOffsetY}
                  r="6.2"
                  fill="#1E1E1E"
                />
                <circle
                  cx={35 + eyeOffsetX}
                  cy={45.6 + eyeOffsetY}
                  r="2.2"
                  fill="#FFFFFF"
                />
                <circle
                  cx={39.4 + eyeOffsetX}
                  cy={50.2 + eyeOffsetY}
                  r="1.0"
                  fill="#FFFFFF"
                  fillOpacity="0.85"
                />

                {/* Right big glossy eye */}
                <circle
                  cx={59 + eyeOffsetX}
                  cy={48 + eyeOffsetY}
                  r="6.2"
                  fill="#1E1E1E"
                />
                <circle
                  cx={57 + eyeOffsetX}
                  cy={45.6 + eyeOffsetY}
                  r="2.2"
                  fill="#FFFFFF"
                />
                <circle
                  cx={61.4 + eyeOffsetX}
                  cy={50.2 + eyeOffsetY}
                  r="1.0"
                  fill="#FFFFFF"
                  fillOpacity="0.85"
                />
              </motion.g>
            )}

            {/* Mouth — reactive per state & cute gesture */}
            {(state === 'done' || gesture === 'heart' || gesture === 'hop') && (
              <path
                d="M41.5 57.5C43.5 63 52.5 63 54.5 57.5Z"
                fill="#1E1E1E"
              />
            )}
            {state === 'empty' && gesture !== 'heart' && gesture !== 'hop' && (
              <path
                d={
                  gesture === 'peek'
                    ? 'M45 58.5C46.5 60.5 49.5 60.5 51 58.5'
                    : 'M42.5 58.5C45 61.8 51 61.8 53.5 58.5'
                }
                stroke="#1E1E1E"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            )}
            {state === 'typing' && gesture !== 'heart' && gesture !== 'hop' && (
              <path
                d="M44.5 59C46.8 60.4 50.5 60 52 58.2"
                stroke="#1E1E1E"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
            {state === 'sleepy' && (
              <ellipse cx="48" cy="59.5" rx="2.6" ry="2" fill="#1E1E1E" />
            )}

            {/* Thinking arm raised onto chin with subtle thoughtful tap */}
            {state === 'typing' && !isCheering && !isWaving && (
              <motion.g
                animate={{ y: [0, -1.3, 0, -0.8, 0] }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              >
                <path
                  d="M73 66C76 62 71 57 62 59.5C57 61 55.5 65 59.5 67.5C64 70 70.5 69.5 73 66Z"
                  fill="url(#scripty-limb)"
                />
                <ellipse
                  cx="59.5"
                  cy="63"
                  rx="4.8"
                  ry="4"
                  fill="#FF8A70"
                  fillOpacity="0.55"
                />
              </motion.g>
            )}

            {/* Floating cute pink heart for heart gesture */}
            {gesture === 'heart' && state !== 'done' && (
              <motion.path
                d="M80 18C78.4 15.4 74.4 16.2 74.4 19.2C74.4 22 78.4 24.4 80 26C81.6 24.4 85.6 22 85.6 19.2C85.6 16.2 81.6 15.4 80 18Z"
                fill="#FF8AB8"
                stroke="#1E1E1E"
                strokeWidth="0.9"
                strokeLinejoin="round"
                initial={{ opacity: 0, y: 8, scale: 0.4 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  y: [8, -4, -10, -14],
                  scale: [0.4, 1.15, 1, 0.85],
                }}
                transition={{ duration: 1.4, ease: 'easeOut' }}
                style={{ originX: '80px', originY: '21px' }}
              />
            )}

            {/* Playful yellow sparkle pop on hop */}
            {gesture === 'hop' && state !== 'done' && (
              <motion.path
                d="M14 20L15.6 24.4L20 26L15.6 27.6L14 32L12.4 27.6L8 26L12.4 24.4Z"
                fill="#FFF176"
                stroke="#1E1E1E"
                strokeWidth="0.9"
                strokeLinejoin="round"
                initial={{ opacity: 0, scale: 0.3 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  scale: [0.3, 1.15, 0.95, 0.4],
                }}
                transition={{ duration: 1.1, ease: 'easeOut' }}
                style={{ originX: '14px', originY: '26px' }}
              />
            )}

            {/* Celebration sparkles for "done" state */}
            {state === 'done' && (
              <g>
                <motion.path
                  d="M14 20L15.6 24.4L20 26L15.6 27.6L14 32L12.4 27.6L8 26L12.4 24.4Z"
                  fill="#FFF176"
                  stroke="#1E1E1E"
                  strokeWidth="0.9"
                  strokeLinejoin="round"
                  animate={{
                    scale: [0.85, 1.15, 0.85],
                    opacity: [0.8, 1, 0.8],
                  }}
                  transition={{ duration: 1.1, repeat: Infinity }}
                  style={{ originX: '14px', originY: '26px' }}
                />
                <motion.path
                  d="M82 14L83.4 17.6L87 19L83.4 20.4L82 24L80.6 20.4L77 19L80.6 17.6Z"
                  fill="#FFB3D1"
                  stroke="#1E1E1E"
                  strokeWidth="0.9"
                  strokeLinejoin="round"
                  animate={{
                    scale: [1.1, 0.8, 1.1],
                    opacity: [1, 0.75, 1],
                  }}
                  transition={{ duration: 1.2, repeat: Infinity }}
                  style={{ originX: '82px', originY: '19px' }}
                />
                <circle cx="86" cy="31" r="2.3" fill="#FFF176" />
              </g>
            )}

            {/* Sleepy floating zZz */}
            {state === 'sleepy' && (
              <motion.g
                animate={{ y: [0, -5, 0], opacity: [0.45, 1, 0.45] }}
                transition={{
                  duration: 2.6,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              >
                <text
                  x="68"
                  y="24"
                  fill="#6D6A75"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="Manrope, sans-serif"
                >
                  z
                </text>
                <text
                  x="76"
                  y="14"
                  fill="#6D6A75"
                  fontSize="14"
                  fontWeight="700"
                  fontFamily="Manrope, sans-serif"
                >
                  Z
                </text>
              </motion.g>
            )}
          </motion.g>
        </svg>
      </button>

      {/* Speech Bubble */}
      <AnimatePresence mode="wait">
        {activeBubble && (
          <motion.div
            key={activeBubble}
            initial={{ opacity: 0, y: 4, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -3, scale: 0.94 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none relative mb-11 -ml-1 rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#1E1E1E] shadow-[0_6px_18px_rgba(30,30,30,0.08)] border border-black/[0.04] whitespace-nowrap"
          >
            {/* Tiny speech bubble tail pointing toward Scripty */}
            <span
              aria-hidden="true"
              className="absolute -left-1.5 bottom-2 h-2.5 w-2.5 rotate-45 rounded-[2px] bg-white border-l border-b border-black/[0.04]"
            />
            <span className="relative z-10">{activeBubble}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
