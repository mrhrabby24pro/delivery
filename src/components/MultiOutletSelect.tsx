import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { OUTLETS } from '../lib/dispatch';

interface MultiOutletSelectProps {
  selected: string[];
  onChange: (nextSelected: string[]) => void;
}

export function MultiOutletSelect({
  selected,
  onChange,
}: MultiOutletSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  function toggleOutlet(outlet: string) {
    if (selected.includes(outlet)) {
      onChange(selected.filter((item) => item !== outlet));
    } else {
      // Preserve canonical outlet ordering
      const nextSet = new Set([...selected, outlet]);
      onChange(OUTLETS.filter((item) => nextSet.has(item)));
    }
  }

  function handleSelectAll() {
    onChange([...OUTLETS]);
  }

  function handleClear() {
    onChange([]);
  }

  const triggerText =
    selected.length === 0
      ? 'Select Outlet(s)'
      : selected.length === 1
        ? selected[0]
        : `${selected[0]} + ${selected.length - 1} more (${selected.length})`;

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor="outlet-select-trigger"
        className="block text-sm font-semibold text-slate-800"
      >
        Outlet Name
      </label>

      <button
        id="outlet-select-trigger"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`mt-1.5 flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border bg-white py-3 pr-3.5 pl-3.5 text-left text-base transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:mt-2 sm:pl-4 ${
          selected.length > 0
            ? 'border-slate-300 font-medium text-slate-900'
            : 'border-slate-300 font-normal text-slate-500'
        }`}
      >
        <span className="truncate">{triggerText}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                className="min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 whitespace-nowrap"
              >
                Select All
              </button>
              {selected.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 whitespace-nowrap"
                >
                  Clear
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="min-h-[34px] rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              Done
            </button>
          </div>

          <ul
            role="listbox"
            aria-multiselectable="true"
            className="max-h-64 divide-y divide-slate-100 overflow-y-auto py-1"
          >
            {OUTLETS.map((outlet) => {
              const checked = selected.includes(outlet);
              return (
                <li key={outlet}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={checked}
                    onClick={() => toggleOutlet(outlet)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm transition-colors ${
                      checked
                        ? 'bg-emerald-50/70 font-semibold text-emerald-950'
                        : 'font-medium text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span>{outlet}</span>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        checked
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {selected.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {selected.map((outlet) => (
            <button
              key={outlet}
              type="button"
              onClick={() => toggleOutlet(outlet)}
              aria-label={`Remove ${outlet}`}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 whitespace-nowrap"
            >
              <span>{outlet}</span>
              <X className="h-3 w-3 shrink-0 text-emerald-700" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
