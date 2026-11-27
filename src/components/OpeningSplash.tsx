import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';

interface OpeningSplashProps {
  visible: boolean;
  onFinish: () => void;
}

const INTRO_DURATION_MS = 1150;

/**
 * Playful, snappy opening animation where Scripty bounces in, waves with sparkles,
 * and smoothly reveals the main ScriptShift workspace. Tap anywhere to skip early.
 */
export function OpeningSplash({ visible, onFinish }: OpeningSplashProps) {
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(onFinish, INTRO_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [visible, onFinish]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="presentation"
          data-testid="opening-splash"
          onClick={onFinish}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="scriptshift-canvas fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center select-none px-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.72, y: 28 }}
            animate={{
              opacity: 1,
              scale: [0.72, 1.07, 0.96, 1],
              y: [28, -10, 2, 0],
            }}
            exit={{ opacity: 0, scale: 0.9, y: -18 }}
            transition={{ duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center"
          >
            {/* Large waving Scripty intro character */}
            <div className="relative h-[136px] w-[124px]">
              <svg
                viewBox="0 0 96 106"
                fill="none"
                aria-hidden="true"
                className="h-full w-full overflow-visible"
              >
                <defs>
                  <radialGradient
                    id="intro-scripty-body"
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
                  <radialGradient
                    id="intro-scripty-limb"
                    cx="35%"
                    cy="30%"
                    r="70%"
                  >
                    <stop offset="0%" stopColor="#FF886E" />
                    <stop offset="65%" stopColor="#F5604A" />
                    <stop offset="100%" stopColor="#C93827" />
                  </radialGradient>
                  <radialGradient
                    id="intro-scripty-shadow"
                    cx="50%"
                    cy="50%"
                    r="50%"
                  >
                    <stop offset="0%" stopColor="#1E1E1E" stopOpacity="0.18" />
                    <stop offset="70%" stopColor="#1E1E1E" stopOpacity="0.06" />
                    <stop offset="100%" stopColor="#1E1E1E" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Reactive contact shadow */}
                <motion.ellipse
                  cx="48"
                  cy="99"
                  rx="26"
                  ry="5.5"
                  fill="url(#intro-scripty-shadow)"
                  animate={{ scaleX: [0.7, 1.08, 0.96, 1] }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  style={{ originX: '48px', originY: '99px' }}
                />

                <motion.g
                  animate={{
                    y: [0, -5, 0, -3, 0],
                    rotate: [0, -3, 3, -1, 0],
                  }}
                  transition={{
                    duration: 0.85,
                    delay: 0.2,
                    ease: 'easeInOut',
                  }}
                  style={{ originX: '48px', originY: '82px' }}
                >
                  {/* Stubby feet */}
                  <ellipse
                    cx="37"
                    cy="90"
                    rx="8"
                    ry="6"
                    fill="url(#intro-scripty-limb)"
                  />
                  <ellipse
                    cx="59"
                    cy="90"
                    rx="8"
                    ry="6"
                    fill="url(#intro-scripty-limb)"
                  />

                  {/* Left stubby arm */}
                  <ellipse
                    cx="20"
                    cy="62"
                    rx="7"
                    ry="10.5"
                    transform="rotate(24 20 62)"
                    fill="url(#intro-scripty-limb)"
                  />

                  {/* Enthusiastic waving right arm */}
                  <motion.g
                    style={{ originX: '72px', originY: '56px' }}
                    animate={{ rotate: [0, -24, 8, -22, 6, 0] }}
                    transition={{
                      duration: 0.9,
                      delay: 0.15,
                      ease: 'easeInOut',
                    }}
                  >
                    <ellipse
                      cx="78"
                      cy="45"
                      rx="6.8"
                      ry="11"
                      transform="rotate(36 78 45)"
                      fill="url(#intro-scripty-limb)"
                    />
                  </motion.g>

                  {/* Top curl */}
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

                  {/* Soft 3D bean body */}
                  <path
                    d="M48 18C67.5 18 76 34 75.5 56C75 77 67 90 48 90C29 90 21 77 20.5 56C20 34 28.5 18 48 18Z"
                    fill="url(#intro-scripty-body)"
                  />

                  {/* Glossy clay highlight */}
                  <ellipse
                    cx="35"
                    cy="31"
                    rx="10.5"
                    ry="5.5"
                    transform="rotate(-26 35 31)"
                    fill="#FFFFFF"
                    fillOpacity="0.3"
                  />

                  {/* Rosy cheeks */}
                  <ellipse
                    cx="30.5"
                    cy="56"
                    rx="5.5"
                    ry="3.2"
                    fill="#FFB3D1"
                    fillOpacity="0.55"
                  />
                  <ellipse
                    cx="65.5"
                    cy="56"
                    rx="5.5"
                    ry="3.2"
                    fill="#FFB3D1"
                    fillOpacity="0.55"
                  />

                  {/* Bright glossy eyes */}
                  <circle cx="37" cy="48" r="6.2" fill="#1E1E1E" />
                  <circle cx="35" cy="45.6" r="2.2" fill="#FFFFFF" />
                  <circle
                    cx="39.4"
                    cy="50.2"
                    r="1"
                    fill="#FFFFFF"
                    fillOpacity="0.85"
                  />

                  <circle cx="59" cy="48" r="6.2" fill="#1E1E1E" />
                  <circle cx="57" cy="45.6" r="2.2" fill="#FFFFFF" />
                  <circle
                    cx="61.4"
                    cy="50.2"
                    r="1"
                    fill="#FFFFFF"
                    fillOpacity="0.85"
                  />

                  {/* Happy open smile */}
                  <path
                    d="M42 57.5C44 62.5 52 62.5 54 57.5Z"
                    fill="#1E1E1E"
                  />

                  {/* Popping sparkles & cute pink heart */}
                  <motion.path
                    d="M12 22L13.8 26.6L18.4 28.4L13.8 30.2L12 34.8L10.2 30.2L5.6 28.4L10.2 26.6Z"
                    fill="#FFF176"
                    stroke="#1E1E1E"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: [0, 1.15, 1], opacity: [0, 1, 1] }}
                    transition={{ duration: 0.45, delay: 0.2 }}
                    style={{ originX: '12px', originY: '28px' }}
                  />
                  <motion.path
                    d="M84 14C82.4 11.4 78.4 12.2 78.4 15.2C78.4 18 82.4 20.4 84 22C85.6 20.4 89.6 18 89.6 15.2C89.6 12.2 85.6 11.4 84 14Z"
                    fill="#FF8AB8"
                    stroke="#1E1E1E"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                    initial={{ scale: 0, y: 8, opacity: 0 }}
                    animate={{ scale: [0, 1.2, 1], y: [8, -2, 0], opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.28 }}
                    style={{ originX: '84px', originY: '17px' }}
                  />
                </motion.g>
              </svg>
            </div>

            {/* Clean Wordmark */}
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                delay: 0.18,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="mt-3 text-[28px] font-bold tracking-[-0.04em] text-[#1E1E1E]"
            >
              ScriptShift
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
