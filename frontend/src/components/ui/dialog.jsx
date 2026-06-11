import { cn } from '@/lib/utils';
import { X } from 'lucide-react';

// Modale légère sans dépendance Radix.
export function Dialog({ open, onClose, title, description, children, className }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={cn('w-full max-w-lg rounded-lg border bg-background p-6 shadow-lg', className)}>
        <div className="mb-4 flex items-start justify-between">
          <div className="space-y-1">
            {title && <h2 className="text-lg font-semibold leading-none tracking-tight">{title}</h2>}
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-sm opacity-70 transition-opacity hover:opacity-100"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
