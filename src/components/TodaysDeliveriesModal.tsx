import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  FileText,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {
  countOutletDeliveries,
  formatDateKeyLabel,
  formatOutletsWithCheck,
  formatTimeOnly,
  getLocalDateKey,
  getTodayDateKey,
  groupDateCounts,
  splitDriverNameBB,
  type GeneratedSlip,
} from '../lib/dispatch';
import {
  generateDailyReportA4Images,
  generateDailyReportA4PdfBlob,
} from '../lib/slipCanvas';

interface TodaysDeliveriesModalProps {
  isOpen: boolean;
  isLoading?: boolean;
  deliveries: GeneratedSlip[];
  onClose: () => void;
  onSelect: (slip: GeneratedSlip) => void;
  onEdit: (slip: GeneratedSlip) => void;
  onDelete: (id: string) => void;
}

export function TodaysDeliveriesModal({
  isOpen,
  isLoading = false,
  deliveries,
  onClose,
  onSelect,
  onEdit,
  onDelete,
}: TodaysDeliveriesModalProps) {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateKey);
  const [isDownloadingImg, setIsDownloadingImg] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedDate(getTodayDateKey());
    }
  }, [isOpen]);

  const dateGroups = useMemo(() => groupDateCounts(deliveries), [deliveries]);

  const selectedDeliveries = useMemo(
    () =>
      deliveries.filter(
        (item) => getLocalDateKey(item.createdAt) === selectedDate
      ),
    [deliveries, selectedDate]
  );

  const selectedOutletCount = useMemo(
    () => countOutletDeliveries(selectedDeliveries),
    [selectedDeliveries]
  );

  if (!isOpen) return null;

  async function handleDownloadA4Images() {
    if (selectedDeliveries.length === 0) return;
    setIsDownloadingImg(true);
    try {
      const pages = await generateDailyReportA4Images(
        selectedDate,
        selectedDeliveries
      );
      pages.forEach((dataUrl, idx) => {
        const suffix = pages.length > 1 ? `-p${idx + 1}` : '';
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `deliveries-${selectedDate}-A4${suffix}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      });
    } finally {
      setIsDownloadingImg(false);
    }
  }

  async function handleDownloadA4Pdf() {
    if (selectedDeliveries.length === 0) return;
    setIsDownloadingPdf(true);
    try {
      const pdfBlob = await generateDailyReportA4PdfBlob(
        selectedDate,
        selectedDeliveries
      );
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `deliveries-${selectedDate}-A4.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } finally {
      setIsDownloadingPdf(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="deliveries-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex max-h-[88vh] w-full flex-col rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:max-w-xl sm:rounded-2xl">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" />

        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2
              id="deliveries-modal-title"
              className="text-base font-bold text-slate-900 sm:text-lg"
            >
              Deliveries by Date
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {formatDateKeyLabel(selectedDate)} · {selectedOutletCount}{' '}
              {selectedOutletCount === 1 ? 'delivery' : 'deliveries'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <label
              htmlFor="delivery-date-picker"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap"
            >
              <Calendar className="h-3.5 w-3.5 text-emerald-600" />
              <span>Date</span>
            </label>
            <input
              id="delivery-date-picker"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="min-h-[40px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 font-mono-plate focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
            {dateGroups.map((group) => {
              const active = group.dateKey === selectedDate;
              return (
                <button
                  key={group.dateKey}
                  type="button"
                  onClick={() => setSelectedDate(group.dateKey)}
                  className={`min-h-[36px] shrink-0 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {group.label} ({group.count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-2 sm:px-6">
          {isLoading ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-500">
                Loading deliveries...
              </p>
            </div>
          ) : selectedDeliveries.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-500">
                No deliveries recorded on this date.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {selectedDeliveries.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-3.5"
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
                      <span className="text-xs font-mono-plate text-slate-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>
                        {formatOutletsWithCheck(item.outletNames, item.outletName)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono-plate">{item.vehicleNumber}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-6 text-xs text-slate-500">
                      <span>
                        {(() => {
                          const { baseName, hasBB } = splitDriverNameBB(
                            item.driverName
                          );
                          return (
                            <>
                              {baseName}
                              {hasBB && (
                                <sup className="ml-0.5 text-[0.7em] font-bold text-slate-700">
                                  BB
                                </sup>
                              )}
                            </>
                          );
                        })()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.vehicleType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-plate">
                        {formatTimeOnly(item.createdAt)}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onEdit(item);
                        onClose();
                      }}
                      aria-label="Edit delivery"
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label="Remove delivery"
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {selectedDeliveries.length > 0 && (
          <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-3.5 sm:px-6">
            <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
              <button
                type="button"
                onClick={handleDownloadA4Images}
                disabled={isDownloadingImg || isDownloadingPdf}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap sm:text-sm"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>
                  {isDownloadingImg ? 'Preparing...' : 'Download Image (A4)'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadA4Pdf}
                disabled={isDownloadingImg || isDownloadingPdf}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap sm:text-sm"
              >
                <FileText className="h-4 w-4 shrink-0" />
                <span>
                  {isDownloadingPdf ? 'Preparing...' : 'Download PDF (A4)'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
