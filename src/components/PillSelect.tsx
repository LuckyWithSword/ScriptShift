import { Check, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';

export interface PillSelectOption<T extends string> {
  value: T;
  label: string;
}

interface PillSelectProps<T extends string> {
  id: string;
  ariaLabel: string;
  value: T;
  options: PillSelectOption<T>[];
  onChange: (value: T) => void;
  onInteract?: () => void;
  variant?: 'white' | 'soft';
  direction?: 'up' | 'down';
}

export function PillSelect<T extends string>({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  onInteract,
  variant = 'white',
  direction = 'up',
}: PillSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value)
    )
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();

  const selectedOption =
    options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  const openMenu = () => {
    onInteract?.();
    const currentIndex = options.findIndex((o) => o.value === value);
    setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0);
    setOpen(true);
  };

  const commitOption = (nextValue: T) => {
    onInteract?.();
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      setHighlightedIndex((prev) =>
        e.key === 'ArrowDown'
          ? (prev + 1) % options.length
          : (prev - 1 + options.length) % options.length
      );
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      setHighlightedIndex(options.length - 1);
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const target = options[highlightedIndex];
      if (target) commitOption(target.value);
    } else if (e.key === 'Tab' && open) {
      setOpen(false);
    }
  };

  const triggerStyles =
    variant === 'white'
      ? 'bg-white shadow-[0_8px_24px_rgba(30,30,30,0.06)] hover:bg-[#FFF9FC] text-[14.5px] font-semibold pl-4 pr-3.5'
      : 'bg-[#F4F2F6] hover:bg-[#EFEBF4] text-[15px] font-medium pl-5 pr-4';

  const popoverPosition =
    direction === 'up' ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]';

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => {
          if (open) {
            onInteract?.();
            setOpen(false);
          } else {
            openMenu();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`flex h-12 w-full items-center justify-between gap-2 rounded-full text-left text-[#1E1E1E] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB8] ${
          open ? 'ring-2 ring-[#FF8AB8] bg-white' : ''
        } ${triggerStyles}`}
      >
        <span className="truncate">{selectedOption?.label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#6F6C79] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#1E1E1E]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{
              opacity: 0,
              y: direction === 'up' ? 6 : -6,
              scale: 0.97,
            }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: direction === 'up' ? 4 : -4,
              scale: 0.97,
              pointerEvents: 'none',
            }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute left-0 z-40 ${popoverPosition} w-full min-w-[216px] max-h-[min(360px,55dvh)] overflow-y-auto rounded-[24px] border border-[#ECE9F2] bg-white p-1.5 shadow-[0_16px_40px_rgba(30,30,30,0.12)]`}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => {
                    // Prevent button blur flash before click registers
                    e.preventDefault();
                  }}
                  onClick={() => commitOption(opt.value)}
                  className={`flex min-h-[48px] cursor-pointer items-center justify-between gap-2 rounded-full px-3.5 py-2 text-[14.5px] transition-colors select-none ${
                    isSelected
                      ? 'bg-[#FFE3EE] font-semibold text-[#1E1E1E]'
                      : isHighlighted
                        ? 'bg-[#FFF3F8] font-medium text-[#1E1E1E]'
                        : 'font-medium text-[#1E1E1E] hover:bg-[#FFF3F8]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF176] text-[#1E1E1E]">
                      <Check
                        className="h-3.5 w-3.5 stroke-[2.8]"
                        aria-hidden="true"
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
