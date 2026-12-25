import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { useLang } from '../lib/i18n';
import { useDialog } from '../lib/useDialog';
import { Close } from './icons';

interface SheetProps {
  id: string;
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Bottom sheet. Closes by button, backdrop, Escape, or dragging the top edge down. */
export function Sheet({ id, open, onClose, title, children, footer }: SheetProps) {
  const { t } = useLang();
  const drag = useDragControls();
  const ref = useDialog<HTMLDivElement>(open, onClose);

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="sheet" key={id}>
          <motion.div
            className="sheet__backdrop"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <motion.div
            className="sheet__panel"
            id={id}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            ref={ref}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: 0.2, ease: 'easeIn' } }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.8 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onClose();
            }}
          >
            <div className="sheet__head" onPointerDown={(event) => drag.start(event)}>
              <h2>{title}</h2>
              <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
                <Close size={18} />
              </button>
            </div>
            <div className="sheet__body">{children}</div>
            {footer ? <div className="sheet__foot">{footer}</div> : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
