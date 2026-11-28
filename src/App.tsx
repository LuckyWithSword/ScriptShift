import {
  Check,
  Copy,
  Download,
  Loader2,
  MoreHorizontal,
  Upload,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { OpeningSplash } from './components/OpeningSplash';
import { OptionsSheet } from './components/OptionsSheet';
import { PillSelect } from './components/PillSelect';
import {
  type MascotState,
  ScriptyAvatar,
  ScriptyMascot,
} from './components/ScriptyMascot';
import { ToastContainer } from './components/ToastContainer';
import type { DownloadOption, ScriptSettings } from './types/script';
import { DEFAULT_SETTINGS, FORMAT_OPTIONS } from './types/script';
import { downloadScript } from './utils/binaryExporters';
import { copyTextToClipboard } from './utils/clipboard';
import { shouldSkipOpening } from './utils/mascotGestures';
import { computeScriptStats, importScriptFile } from './utils/scriptParser';

const STORAGE_KEYS = {
  text: 'scriptshift:mobile:text:v1',
  settings: 'scriptshift:mobile:settings:v1',
  format: 'scriptshift:mobile:format:v1',
};

const IDLE_SLEEP_MS = 30_000;

function loadText(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.text) ?? '';
  } catch {
    return '';
  }
}

function loadSettings(): ScriptSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadFormat(): DownloadOption {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.format);
    if (raw && FORMAT_OPTIONS.some((o) => o.value === raw)) {
      return raw as DownloadOption;
    }
  } catch {
    // ignore
  }
  return 'pdf';
}

export default function App() {
  const [skipIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    return shouldSkipOpening(window.location.search, Boolean(reduced));
  });
  const [showIntro, setShowIntro] = useState<boolean>(() => !skipIntro);
  const [text, setText] = useState<string>(loadText);
  const [settings, setSettings] = useState<ScriptSettings>(loadSettings);
  const [format, setFormat] = useState<DownloadOption>(loadFormat);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [justDownloaded, setJustDownloaded] = useState(false);
  const [justCopied, setJustCopied] = useState(false);
  const [isSleepy, setIsSleepy] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    variant: 'default' | 'error';
  } | null>(null);

  const handleFinishIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const deferredText = useDeferredValue(text);
  const stats = useMemo(
    () => computeScriptStats(deferredText),
    [deferredText]
  );

  const resetIdleTimer = useCallback(() => {
    setIsSleepy(false);
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setIsSleepy(true);
    }, IDLE_SLEEP_MS);
  }, []);

  // Track 30-second inactivity for Scripty's sleepy state
  useEffect(() => {
    resetIdleTimer();
    const wake = () => resetIdleTimer();
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [resetIdleTimer]);

  const showToast = useCallback(
    (message: string, variant: 'default' | 'error' = 'default') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, variant });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 2600);
    },
    []
  );

  // Debounced auto-save so long scripts stay lag-free
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.text, text);
      } catch {
        // ignore quota errors
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.format, format);
    } catch {
      // ignore
    }
  }, [format]);

  const handleTextChange = (value: string) => {
    setText(value);
    setJustDownloaded(false);
    resetIdleTimer();
  };

  const handleUpdateSettings = useCallback(
    (patch: Partial<ScriptSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      resetIdleTimer();
    },
    [resetIdleTimer]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    resetIdleTimer();
    try {
      const imported = await importScriptFile(file);
      setText(imported.text);
      setJustDownloaded(false);
      if (imported.suggestedFileName) {
        setSettings((prev) => ({
          ...prev,
          fileName: prev.fileName || imported.suggestedFileName,
        }));
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not read that file.',
        'error'
      );
    }
  };

  const handleDownload = async () => {
    if (!text.trim() || isDownloading) return;
    resetIdleTimer();
    setIsDownloading(true);
    try {
      const result = await downloadScript(format, text, settings);
      if (result.outcome === 'saved') {
        showToast('Saved');
      } else {
        showToast('Downloaded ✓');
        setJustDownloaded(true);
        if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
        doneTimerRef.current = window.setTimeout(() => {
          setJustDownloaded(false);
        }, 3600);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not save the file.',
        'error'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopy = async () => {
    if (!text.trim()) return;
    resetIdleTimer();
    try {
      await copyTextToClipboard(text);
      setJustCopied(true);
      showToast('Copied ✓');
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setJustCopied(false);
      }, 1800);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not copy to clipboard.',
        'error'
      );
    }
  };

  const handleClear = () => {
    setText('');
    setJustDownloaded(false);
    setJustCopied(false);
    resetIdleTimer();
  };

  const hasText = text.trim().length > 0;

  const mascotState: MascotState = justDownloaded
    ? 'done'
    : isSleepy
      ? 'sleepy'
      : hasText
        ? 'typing'
        : 'empty';

  const revealReady = !showIntro;

  return (
    <div className="scriptshift-canvas flex min-h-dvh w-full flex-col justify-between text-[#1E1E1E]">
      <OpeningSplash visible={showIntro} onFinish={handleFinishIntro} />

      {/* Upper & Main Content */}
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 pt-7 pb-5 sm:px-8 sm:pt-10">
        {/* 1. Header: Big two-line headline + round "⋯" menu button with tiny Scripty avatar */}
        <motion.header
          initial={skipIntro ? false : { opacity: 0, y: 14 }}
          animate={revealReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="mb-6 flex items-start justify-between gap-4 sm:mb-8"
        >
          <h1 className="text-[44px] sm:text-[52px] font-bold leading-[0.98] tracking-[-0.04em] text-[#1E1E1E]">
            Shift your
            <br />
            script.
          </h1>

          <button
            type="button"
            onClick={() => {
              resetIdleTimer();
              setMenuOpen(true);
            }}
            aria-label="Open options"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            className="mt-1 inline-flex h-12 items-center gap-1.5 rounded-full bg-white pl-2.5 pr-3.5 text-[#1E1E1E] shadow-[0_8px_24px_rgba(30,30,30,0.07)] hover:bg-[#FFF9FC] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB8]"
          >
            <ScriptyAvatar className="h-7 w-7 shrink-0" />
            <MoreHorizontal className="h-5 w-5 text-[#1E1E1E]" aria-hidden="true" />
          </button>
        </motion.header>

        {/* 2. White Script Card + 3. Overlapping Mini-Card + 4. Mascot Scripty */}
        <main className="flex flex-1 flex-col">
          <motion.div
            initial={skipIntro ? false : { opacity: 0, y: 20, scale: 0.985 }}
            animate={
              revealReady
                ? { opacity: 1, y: 0, scale: 1 }
                : { opacity: 0, y: 20, scale: 0.985 }
            }
            transition={{
              duration: 0.46,
              delay: skipIntro ? 0 : 0.08,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative flex flex-1 flex-col"
          >
            {/* Main 32px-rounded White Card */}
            <div className="relative flex flex-1 flex-col rounded-[32px] bg-white px-5 pt-4 pb-12 sm:px-7 sm:pt-5 sm:pb-12 shadow-[0_18px_48px_rgba(30,30,30,0.06)]">
              {/* Top Row inside Card: tiny muted label + round upload icon button */}
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="script-input"
                  className="pl-1 text-[13px] font-medium tracking-tight text-[#8A8794]"
                >
                  script
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.markdown,.docx"
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                  aria-label="Upload script file"
                />
                <button
                  type="button"
                  onClick={() => {
                    resetIdleTimer();
                    fileInputRef.current?.click();
                  }}
                  aria-label="Upload file"
                  title="Upload .txt, .md, or .docx"
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F2F6] text-[#1E1E1E] hover:bg-[#EAE7F0] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB8]"
                >
                  <Upload className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              </div>

              {/* Large Text Area */}
              <textarea
                id="script-input"
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder="Paste or write your script here…"
                spellCheck
                className="min-h-[210px] sm:min-h-[260px] w-full flex-1 resize-none bg-transparent px-1 py-1 text-[16px] sm:text-[17px] leading-[1.68] text-[#1E1E1E] placeholder:text-[#A8A5B2] focus:outline-none"
              />
            </div>

            {/* 3. Softer Slightly Overlapping Mini-Card + 4. Mascot Peeking Over Bottom-Left */}
            <div className="relative -mt-5 px-3 sm:px-4">
              {/* Mascot anchored at bottom-left, partly peeking over card edge */}
              <motion.div
                initial={skipIntro ? false : { opacity: 0, y: 16, scale: 0.85 }}
                animate={
                  revealReady
                    ? { opacity: 1, y: 0, scale: 1 }
                    : { opacity: 0, y: 16, scale: 0.85 }
                }
                transition={{
                  duration: 0.48,
                  delay: skipIntro ? 0 : 0.18,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute -top-9 left-2 sm:left-4 z-20"
              >
                <ScriptyMascot state={mascotState} onInteract={resetIdleTimer} />
              </motion.div>

              {/* Softer overlapping stats mini-card (solid crisp surface, no blur) */}
              <div
                data-testid="stats-mini-card"
                className="relative z-10 flex min-h-[48px] items-center justify-end rounded-[24px] bg-[#F9F8FB] pl-[92px] pr-5 py-2.5 shadow-[0_10px_28px_rgba(30,30,30,0.05)] border border-[#EAE6F0]"
              >
                <p className="text-[13px] font-medium tabular-nums text-[#6F6C79] whitespace-nowrap">
                  Words: <span className="font-semibold text-[#1E1E1E]">{stats.words.toLocaleString()}</span>
                  <span aria-hidden="true" className="mx-1.5 text-[#B5B2BE]">·</span>
                  ~{stats.readingMinutes} min read
                </p>
              </div>
            </div>
          </motion.div>

          {/* 5. Bottom Action Row (Thumb-Friendly Pill Controls, ≥48px) */}
          <motion.div
            initial={skipIntro ? false : { opacity: 0, y: 16 }}
            animate={revealReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
            transition={{
              duration: 0.44,
              delay: skipIntro ? 0 : 0.16,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="mt-6 flex items-center gap-3"
          >
            {/* Left: Custom White Pill Format Dropdown (pink/yellow active highlight) */}
            <div className="flex-1 sm:flex-none sm:w-52">
              <PillSelect
                id="format-select"
                ariaLabel="Export format"
                value={format}
                options={FORMAT_OPTIONS}
                onChange={(next) => setFormat(next)}
                onInteract={resetIdleTimer}
                variant="white"
                direction="up"
              />
            </div>

            {/* Right: Pink Pill Download Button */}
            <button
              type="button"
              disabled={!hasText || isDownloading}
              onClick={() => void handleDownload()}
              className="flex h-12 flex-[1.15] sm:flex-1 items-center justify-center gap-2 rounded-full bg-[#FF8AB8] px-6 text-[15px] font-bold text-[#1E1E1E] shadow-[0_10px_26px_rgba(255,138,184,0.42)] hover:bg-[#FF79AE] active:scale-[0.96] disabled:opacity-45 disabled:shadow-none disabled:pointer-events-none transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5C9D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4F2F6]"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4 stroke-[2.4]" aria-hidden="true" />
              )}
              <span>{isDownloading ? 'Saving…' : 'Download'}</span>
            </button>
          </motion.div>
        </main>
      </div>

      {/* 6. Thin Dark (#1E1E1E) Bottom Strip with Rounded Top Corners */}
      <motion.footer
        initial={skipIntro ? false : { opacity: 0, y: 20 }}
        animate={revealReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
        transition={{
          duration: 0.42,
          delay: skipIntro ? 0 : 0.22,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="w-full px-0 sm:px-6"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-3 items-center rounded-t-[26px] bg-[#1E1E1E] px-4 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] text-white">
          <div className="flex justify-start">
            <button
              type="button"
              disabled={!hasText}
              onClick={handleClear}
              className="inline-flex h-12 items-center rounded-full px-3 text-[13.5px] font-medium text-white/85 hover:text-white active:scale-95 disabled:opacity-35 disabled:pointer-events-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF176]"
            >
              Clear
            </button>
          </div>

          <div className="flex justify-center">
            <span className="text-[13px] font-medium tabular-nums text-white/85 whitespace-nowrap">
              {stats.words.toLocaleString()}{' '}
              {stats.words === 1 ? 'word' : 'words'}
            </span>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!hasText}
              onClick={() => void handleCopy()}
              aria-label="Copy script to clipboard"
              className="inline-flex h-12 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-medium text-white/85 hover:text-white active:scale-95 disabled:opacity-35 disabled:pointer-events-none transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF176]"
            >
              {justCopied ? (
                <Check
                  className="h-3.5 w-3.5 text-[#FFF176] stroke-[2.8]"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{justCopied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </motion.footer>

      <OptionsSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
      />

      <ToastContainer
        message={toast?.message ?? null}
        variant={toast?.variant}
      />
    </div>
  );
}
