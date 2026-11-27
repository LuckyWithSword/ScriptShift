import { AlertCircle, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface ToastProps {
  message: string | null;
  variant?: 'default' | 'error';
}

export function ToastContainer({ message, variant = 'default' }: ToastProps) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-4 bottom-[132px] z-50 flex justify-center"
    >
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            role="status"
            initial={{ opacity: 0, y: 10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.94 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-[#1E1E1E] shadow-[0_12px_32px_rgba(30,30,30,0.12)] border border-black/[0.04]"
          >
            {variant === 'error' ? (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F5604A]/15 text-[#F5604A]">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFF176] text-[#1E1E1E]">
                <Check className="h-3.5 w-3.5 stroke-[2.8]" aria-hidden="true" />
              </span>
            )}
            <span>{message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
