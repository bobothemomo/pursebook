import React,{ useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { tt } from '../i18n/text';

export interface ToastState {
  message: string;
  type?: 'success' | 'info' | 'error';
  id: number;
  onUndo?: () => void;
}

/** A message above the tab bar. It stays longer when it can be undone. */
export const Toast: React.FC<{ toast: ToastState | null; onClose: () => void }> = ({ toast, onClose }) => {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, toast.onUndo ? 6000 : 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          role="status"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] inset-x-0 z-[60] max-w-md mx-auto px-4 pointer-events-none"
        >
          <div
            className={`pointer-events-auto min-h-12 pl-4 pr-2 py-1.5 rounded-2xl flex items-center gap-3 text-[15px] font-medium shadow-lg ${
              toast.type === 'error' ? 'bg-rose-700 text-white' : 'bg-gray-900 text-white dark:bg-slate-100 dark:text-gray-900'
            }`}
          >
            <p className="flex-1 leading-snug">{toast.message}</p>
            {toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo!();
                  onClose();
                }}
                className="min-h-10 px-3 rounded-xl font-semibold text-coin dark:text-blue-600 cursor-pointer"
              >
                {tt('Undo')}
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
