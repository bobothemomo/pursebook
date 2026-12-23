import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { tt } from '../i18n/text';
import { useBackHandler } from '../utils/backButton';

/** A panel that slides up from the bottom. The back button, the backdrop and the X all close it. */
export const Sheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, description, children }) => {
  useBackHandler(onClose, open, 20);

  // The page slides in with a transform, and fixed panels inside it would move along, so the sheet lives in the body.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 380 }}
            onClick={(e) => e.stopPropagation()}
            className="sheet w-full max-w-md rounded-t-3xl bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 px-5 pt-5 space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold leading-tight">{title}</h3>
                {description && <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">{description}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={tt('Close')}
                className="w-11 h-11 -mr-2.5 -mt-2 flex items-center justify-center rounded-full text-gray-500 dark:text-slate-400 cursor-pointer active:bg-gray-100 dark:active:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
