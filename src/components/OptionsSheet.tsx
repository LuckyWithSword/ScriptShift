import { Download, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { FontSizePreset, ScriptSettings } from '../types/script';
import { sanitizeFileName } from '../utils/scriptParser';
import { PillSelect, type PillSelectOption } from './PillSelect';
import { ScriptyAvatar } from './ScriptyMascot';

const FONT_SIZE_OPTIONS: PillSelectOption<FontSizePreset>[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

interface OptionsSheetProps {
  open: boolean;
  onClose: () => void;
  settings: ScriptSettings;
  onUpdateSettings: (patch: Partial<ScriptSettings>) => void;
}

export function OptionsSheet({
  open,
  onClose,
  settings,
  onUpdateSettings,
}: OptionsSheetProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSHint, setShowIOSHint] = useState(false);

  useEffect(() => {
    if (!open) {
      setShowIOSHint(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filePlaceholder = settings.title.trim()
    ? sanitizeFileName('', settings.title)
    : 'my-script';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Script options"
        >
          {/* Soft backdrop */}
          <motion.button
            type="button"
            aria-label="Close options"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: 'none' }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-[#1E1E1E]/26 cursor-default"
          />

          {/* Rounded Pastel Bottom Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', pointerEvents: 'none' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg rounded-t-[32px] bg-white px-6 pt-3.5 pb-[max(1.75rem,env(safe-area-inset-bottom))] shadow-[0_-18px_48px_rgba(30,30,30,0.12)]"
          >
            {/* Drag Handle */}
            <div
              aria-hidden="true"
              className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-[#E6E3EC]"
            />

            {/* Header */}
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ScriptyAvatar className="h-7 w-7" />
                <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#1E1E1E]">
                  Script details
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="-mr-2 flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F2F6] text-[#1E1E1E] hover:bg-[#EAE7F0] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB8]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Fields */}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="sheet-filename"
                  className="mb-1.5 block pl-1 text-[12.5px] font-medium text-[#8A8794]"
                >
                  File name
                </label>
                <input
                  id="sheet-filename"
                  type="text"
                  value={settings.fileName}
                  onChange={(e) =>
                    onUpdateSettings({ fileName: e.target.value })
                  }
                  placeholder={filePlaceholder}
                  className="h-12 w-full rounded-full bg-[#F4F2F6] px-5 text-[15px] font-medium text-[#1E1E1E] placeholder:text-[#A8A5B2] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF8AB8] transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="sheet-title"
                    className="mb-1.5 block pl-1 text-[12.5px] font-medium text-[#8A8794]"
                  >
                    Title (optional)
                  </label>
                  <input
                    id="sheet-title"
                    type="text"
                    value={settings.title}
                    onChange={(e) =>
                      onUpdateSettings({ title: e.target.value })
                    }
                    placeholder="My story"
                    className="h-12 w-full rounded-full bg-[#F4F2F6] px-5 text-[15px] font-medium text-[#1E1E1E] placeholder:text-[#A8A5B2] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF8AB8] transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sheet-author"
                    className="mb-1.5 block pl-1 text-[12.5px] font-medium text-[#8A8794]"
                  >
                    Author (optional)
                  </label>
                  <input
                    id="sheet-author"
                    type="text"
                    value={settings.author}
                    onChange={(e) =>
                      onUpdateSettings({ author: e.target.value })
                    }
                    placeholder="Your name"
                    className="h-12 w-full rounded-full bg-[#F4F2F6] px-5 text-[15px] font-medium text-[#1E1E1E] placeholder:text-[#A8A5B2] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF8AB8] transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sheet-font-size"
                  className="mb-1.5 block pl-1 text-[12.5px] font-medium text-[#8A8794]"
                >
                  Font size (PDF / DOCX)
                </label>
                <PillSelect
                  id="sheet-font-size"
                  ariaLabel="Font size (PDF / DOCX)"
                  value={settings.fontSize}
                  options={FONT_SIZE_OPTIONS}
                  onChange={(next) => onUpdateSettings({ fontSize: next })}
                  variant="soft"
                  direction="up"
                />
              </div>
            </div>

            {/* Optional PWA Install Prompt inside Menu */}
            {!isInstalled && (isInstallable || isIOS) && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    if (isInstallable) {
                      void install();
                    } else {
                      setShowIOSHint((prev) => !prev);
                    }
                  }}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FFF176]/75 px-5 text-[14px] font-semibold text-[#1E1E1E] hover:bg-[#FFF176] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB8]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Add to Home Screen</span>
                </button>
                {showIOSHint && (
                  <p className="mt-2 rounded-2xl bg-[#F4F2F6] px-4 py-2.5 text-[13px] leading-relaxed text-[#524F5A]">
                    Tap <strong>Share</strong> in Safari, then choose{' '}
                    <strong>Add to Home Screen</strong>.
                  </p>
                )}
              </div>
            )}

            {/* Pink "Done" Pill Button */}
            <button
              type="button"
              onClick={onClose}
              className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#FF8AB8] px-6 text-[15px] font-bold text-[#1E1E1E] shadow-[0_8px_22px_rgba(255,138,184,0.38)] hover:bg-[#FF79AE] active:scale-[0.97] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5C9D] focus-visible:ring-offset-2"
            >
              Done
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
