import { Trash2, X } from 'lucide-react';
import { formatTimeOnly, type GeneratedSlip } from '../lib/dispatch';

interface TodaysDeliveriesModalProps {
  isOpen: boolean;
  deliveries: GeneratedSlip[];
  onClose: () => void;
  onSelect: (slip: GeneratedSlip) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function TodaysDeliveriesModal({
  isOpen,
  deliveries,
  onClose,
  onSelect,
  onDelete,
  onClearAll,
}: TodaysDeliveriesModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="todays-deliveries-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex max-h-[85vh] w-full flex-col rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:max-w-lg sm:rounded-2xl">
        {/* Grab handle on mobile */}
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" />

        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-baseline gap-2.5">
            <h2
              id="todays-deliveries-title"
              className="text-base font-bold text-slate-900 sm:text-lg"
            >
              Today&apos;s Deliveries
            </h2>
            <span className="text-xs font-medium text-slate-500 font-mono-plate">
              {deliveries.length} total
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {deliveries.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex min-h-[40px] items-center rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 whitespace-nowrap"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-2 sm:px-6">
          {deliveries.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-500">
                No deliveries generated today.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {deliveries.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-left transition-opacity hover:opacity-80"
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-slate-900">
                      <span>{item.outletName}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono-plate">{item.vehicleNumber}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span>{item.driverName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.vehicleType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-plate">
                        {formatTimeOnly(item.createdAt)}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label="Remove delivery"
                    className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
