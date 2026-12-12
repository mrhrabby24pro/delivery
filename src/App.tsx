import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ClipboardList,
  FileText,
} from 'lucide-react';
import { SlipImagePreview } from './components/SlipImagePreview';
import { TodaysDeliveriesModal } from './components/TodaysDeliveriesModal';
import { WhatsappMessageCard } from './components/WhatsappMessageCard';
import {
  createSlipId,
  isToday,
  OUTLETS,
  VEHICLE_TYPES,
  type DispatchFormValues,
  type GeneratedSlip,
} from './lib/dispatch';

const STORAGE_KEY_DELIVERIES = 'delivery_history_v1';
const HEADER_LOGO_URL = 'https://ahmads.com.my/ahmads-logo-v2.png';

const INITIAL_FORM: DispatchFormValues = {
  outletName: '',
  driverName: '',
  vehicleType: '',
  vehicleNumber: '',
};

function readTodaysDeliveries(): GeneratedSlip[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DELIVERIES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is GeneratedSlip =>
          Boolean(item && typeof item.createdAt === 'string' && isToday(item.createdAt))
      );
    }
  } catch {
    // Ignore storage read error
  }
  return [];
}

export default function App() {
  const [form, setForm] = useState<DispatchFormValues>(INITIAL_FORM);
  const [generatedSlip, setGeneratedSlip] = useState<GeneratedSlip | null>(null);
  const [todaysDeliveries, setTodaysDeliveries] = useState<GeneratedSlip[]>(
    readTodaysDeliveries
  );
  const [isDeliveriesOpen, setIsDeliveriesOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [logoError, setLogoError] = useState<boolean>(false);
  const outputRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_DELIVERIES,
        JSON.stringify(todaysDeliveries)
      );
    } catch {
      // Ignore storage write error
    }
  }, [todaysDeliveries]);

  function handleFieldChange(field: keyof DispatchFormValues, value: string) {
    setForm((prev) => ({
      ...prev,
      [field]: field === 'vehicleNumber' ? value.toUpperCase() : value,
    }));
    if (errorMessage) {
      setErrorMessage('');
    }
  }

  function handleGenerate(e: FormEvent) {
    e.preventDefault();

    const trimmed: DispatchFormValues = {
      outletName: form.outletName.trim(),
      driverName: form.driverName.trim(),
      vehicleType: form.vehicleType.trim(),
      vehicleNumber: form.vehicleNumber.trim().toUpperCase(),
    };

    if (
      !trimmed.outletName ||
      !trimmed.driverName ||
      !trimmed.vehicleType ||
      !trimmed.vehicleNumber
    ) {
      setErrorMessage('Please fill in all 4 fields.');
      return;
    }

    const newSlip: GeneratedSlip = {
      ...trimmed,
      id: createSlipId(),
      createdAt: new Date().toISOString(),
    };

    setGeneratedSlip(newSlip);
    setTodaysDeliveries((prev) => [
      newSlip,
      ...prev.filter((item) => isToday(item.createdAt)),
    ]);
    setErrorMessage('');

    if (window.innerWidth < 1024 && outputRef.current) {
      window.setTimeout(() => {
        outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  function handleSelectDelivery(slip: GeneratedSlip) {
    setForm({
      outletName: slip.outletName,
      driverName: slip.driverName,
      vehicleType: slip.vehicleType,
      vehicleNumber: slip.vehicleNumber,
    });
    setGeneratedSlip(slip);
    setErrorMessage('');
  }

  function handleDeleteDelivery(id: string) {
    setTodaysDeliveries((prev) => prev.filter((item) => item.id !== id));
  }

  function handleClearDeliveries() {
    setTodaysDeliveries([]);
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col bg-modern-canvas text-slate-900">
      {/* Clean Mobile-First Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            {!logoError && (
              <>
                <img
                  src={HEADER_LOGO_URL}
                  alt="Logo"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-7 w-auto max-w-[104px] object-contain shrink-0 sm:h-9 sm:max-w-[140px]"
                />
                <span
                  aria-hidden="true"
                  className="h-6 w-px bg-slate-300 shrink-0 sm:h-7"
                />
              </>
            )}
            <span className="text-lg font-extrabold tracking-tight text-black leading-none whitespace-nowrap sm:text-xl">
              Delivery
            </span>
          </a>

          <button
            type="button"
            onClick={() => setIsDeliveriesOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0 sm:text-sm"
          >
            <ClipboardList className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="sm:hidden">Today ({todaysDeliveries.length})</span>
            <span className="hidden sm:inline">
              Today&apos;s Deliveries ({todaysDeliveries.length})
            </span>
          </button>
        </div>
      </header>

      <main
        id="top"
        className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 sm:px-6 sm:py-10"
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Left Column: 4 Boxes + Generate Button */}
          <section
            id="dispatch-form"
            className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-xs backdrop-blur-sm sm:p-7 lg:col-span-5"
          >
            <form onSubmit={handleGenerate} noValidate className="space-y-4 sm:space-y-5">
              {/* Box 1: Outlet Name Dropdown */}
              <div>
                <label
                  htmlFor="outlet-name"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Outlet Name
                </label>
                <div className="relative mt-1.5 sm:mt-2">
                  <select
                    id="outlet-name"
                    name="outletName"
                    value={form.outletName}
                    onChange={(e) => handleFieldChange('outletName', e.target.value)}
                    required
                    className="min-h-[48px] w-full appearance-none rounded-xl border border-slate-300 bg-white py-3 pr-10 pl-3.5 text-base font-medium text-slate-900 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:pl-4"
                  >
                    <option value="">Select Outlet</option>
                    {OUTLETS.map((outlet) => (
                      <option key={outlet} value={outlet}>
                        {outlet}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-3.5 h-5 w-5 -translate-y-1/2 text-slate-500"
                  />
                </div>
              </div>

              {/* Box 2: Driver Name */}
              <div>
                <label
                  htmlFor="driver-name"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Driver Name
                </label>
                <input
                  id="driver-name"
                  name="driverName"
                  type="text"
                  autoComplete="name"
                  value={form.driverName}
                  onChange={(e) => handleFieldChange('driverName', e.target.value)}
                  placeholder="Enter Driver Name"
                  required
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:mt-2 sm:px-4"
                />
              </div>

              {/* Box 3: Vehicle Type Dropdown */}
              <div>
                <label
                  htmlFor="vehicle-type"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Vehicle Type
                </label>
                <div className="relative mt-1.5 sm:mt-2">
                  <select
                    id="vehicle-type"
                    name="vehicleType"
                    value={form.vehicleType}
                    onChange={(e) => handleFieldChange('vehicleType', e.target.value)}
                    required
                    className="min-h-[48px] w-full appearance-none rounded-xl border border-slate-300 bg-white py-3 pr-10 pl-3.5 text-base font-medium text-slate-900 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:pl-4"
                  >
                    <option value="">Select Vehicle Type</option>
                    {VEHICLE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-3.5 h-5 w-5 -translate-y-1/2 text-slate-500"
                  />
                </div>
              </div>

              {/* Box 4: Vehicle Number */}
              <div>
                <label
                  htmlFor="vehicle-number"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Vehicle Number
                </label>
                <input
                  id="vehicle-number"
                  name="vehicleNumber"
                  type="text"
                  autoCapitalize="characters"
                  value={form.vehicleNumber}
                  onChange={(e) => handleFieldChange('vehicleNumber', e.target.value)}
                  placeholder="e.g. VAB 4821"
                  required
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base font-semibold tracking-wider text-slate-900 uppercase font-mono-plate placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:normal-case placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:mt-2 sm:px-4"
                />
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                className="flex min-h-[52px] w-full items-center justify-center rounded-xl bg-emerald-600 px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 whitespace-nowrap"
              >
                Generate
              </button>
            </form>
          </section>

          {/* Right Column: Generated Output */}
          <div ref={outputRef} className="space-y-5 sm:space-y-6 lg:col-span-7">
            {!generatedSlip ? (
              <section className="flex min-h-[200px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/75 px-5 py-8 text-center backdrop-blur-sm sm:min-h-[420px] sm:py-12">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500 sm:h-12 sm:w-12">
                  <FileText className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800 sm:mt-4 sm:text-base">
                  WhatsApp &amp; Image Preview
                </p>
              </section>
            ) : (
              <>
                <WhatsappMessageCard slip={generatedSlip} />
                <SlipImagePreview slip={generatedSlip} />
              </>
            )}
          </div>
        </div>
      </main>

      <TodaysDeliveriesModal
        isOpen={isDeliveriesOpen}
        deliveries={todaysDeliveries}
        onClose={() => setIsDeliveriesOpen(false)}
        onSelect={handleSelectDelivery}
        onDelete={handleDeleteDelivery}
        onClearAll={handleClearDeliveries}
      />
    </div>
  );
}
