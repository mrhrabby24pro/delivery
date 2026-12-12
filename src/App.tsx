import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  ChevronDown,
  ClipboardList,
  FileText,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import { CameraCaptureModal } from './components/CameraCaptureModal';
import { MultiOutletSelect } from './components/MultiOutletSelect';
import { SlipImagePreview } from './components/SlipImagePreview';
import { TodaysDeliveriesModal } from './components/TodaysDeliveriesModal';
import { WhatsappMessageCard } from './components/WhatsappMessageCard';
import {
  createDeliveryRecord,
  deleteDeliveryRecord,
  subscribeToDeliveries,
  updateDeliveryRecord,
} from './lib/deliveriesService';
import ahmadsLogoSrc from './assets/ahmads-logo.png';
import {
  isPaksuDriver,
  isToday,
  VEHICLE_TYPES,
  type DispatchFormValues,
  type GeneratedSlip,
} from './lib/dispatch';
import { detectPlateFromBlob } from './lib/plateScanner';

const HEADER_LOGO_URL = ahmadsLogoSrc;

const INITIAL_FORM: DispatchFormValues = {
  outletNames: [],
  driverName: '',
  vehicleType: '',
  vehicleNumber: '',
};

export default function App() {
  const [form, setForm] = useState<DispatchFormValues>(INITIAL_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedSlipId, setSelectedSlipId] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<GeneratedSlip[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDeliveriesOpen, setIsDeliveriesOpen] = useState(false);
  const [isPlateMenuOpen, setIsPlateMenuOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isDetectingPlate, setIsDetectingPlate] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [logoError, setLogoError] = useState<boolean>(false);
  const outputRef = useRef<HTMLDivElement | null>(null);
  const plateMenuRef = useRef<HTMLDivElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToDeliveries(
      (liveItems) => {
        setDeliveries(liveItems);
        setIsLoading(false);
      },
      () => {
        setErrorMessage('Unable to sync live deliveries. Please check your connection.');
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isPlateMenuOpen) return;

    function handleOutsideClick(event: MouseEvent) {
      if (
        plateMenuRef.current &&
        !plateMenuRef.current.contains(event.target as Node)
      ) {
        setIsPlateMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsPlateMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isPlateMenuOpen]);

  const todaysDeliveries = useMemo(
    () => deliveries.filter((item) => isToday(item.createdAt)),
    [deliveries]
  );

  const activeSlip = useMemo(() => {
    if (!selectedSlipId) return null;
    return deliveries.find((item) => item.id === selectedSlipId) ?? null;
  }, [deliveries, selectedSlipId]);

  function handleOutletsChange(nextOutlets: string[]) {
    setForm((prev) => ({ ...prev, outletNames: nextOutlets }));
    if (errorMessage) {
      setErrorMessage('');
    }
  }

  function handleFieldChange(
    field: 'driverName' | 'vehicleType' | 'vehicleNumber',
    value: string
  ) {
    setForm((prev) => {
      if (field === 'driverName') {
        const normalized = value.trim().toLowerCase();
        if (normalized === 'paksu' || normalized === 'pasu') {
          return {
            ...prev,
            driverName: value,
            vehicleType: 'Pickup 4x4',
            vehicleNumber: 'BQM3579',
          };
        }
        return { ...prev, driverName: value };
      }

      return {
        ...prev,
        [field]: field === 'vehicleNumber' ? value.toUpperCase() : value,
      };
    });
    if (errorMessage) {
      setErrorMessage('');
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const trimmed: DispatchFormValues = {
      outletNames: form.outletNames,
      driverName: form.driverName.trim(),
      vehicleType: form.vehicleType.trim(),
      vehicleNumber: form.vehicleNumber.trim().toUpperCase(),
    };

    if (
      trimmed.outletNames.length === 0 ||
      !trimmed.driverName ||
      !trimmed.vehicleType ||
      !trimmed.vehicleNumber
    ) {
      setErrorMessage('Please complete all 4 fields and select at least one outlet.');
      return;
    }

    if (trimmed.vehicleNumber.length < 2) {
      setErrorMessage('Vehicle Number must be at least 2 characters.');
      return;
    }

    setIsSaving(true);
    setErrorMessage('');

    try {
      if (editingId) {
        await updateDeliveryRecord(editingId, trimmed);
        setSelectedSlipId(editingId);
        setEditingId(null);
      } else {
        const created = await createDeliveryRecord(trimmed);
        setSelectedSlipId(created.id);
      }
      setForm(INITIAL_FORM);

      if (window.innerWidth < 1024 && outputRef.current) {
        window.setTimeout(() => {
          outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    } catch {
      setErrorMessage('Could not save delivery. Please check your input and try again.');
    } finally {
      setIsSaving(false);
    }
  }

  function handleStartEdit(slip: GeneratedSlip) {
    setEditingId(slip.id);
    setForm({
      outletNames:
        slip.outletNames.length > 0 ? slip.outletNames : [slip.outletName],
      driverName: slip.driverName,
      vehicleType: slip.vehicleType,
      vehicleNumber: slip.vehicleNumber,
    });
    setSelectedSlipId(slip.id);
    setErrorMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCancelEdit() {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setErrorMessage('');
  }

  function handleResetForm() {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setErrorMessage('');
    setIsPlateMenuOpen(false);
  }

  async function processPlateBlob(blob: Blob) {
    setIsDetectingPlate(true);
    setErrorMessage('');
    try {
      const detectedPlate = await detectPlateFromBlob(blob);
      setForm((prev) => ({
        ...prev,
        vehicleNumber: detectedPlate,
      }));
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not detect vehicle number from photo.'
      );
    } finally {
      setIsDetectingPlate(false);
    }
  }

  function handlePlateFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    void processPlateBlob(file);
  }

  const handleFallbackToNativeCamera = useCallback(() => {
    nativeCameraInputRef.current?.click();
  }, []);

  function handleSelectDelivery(slip: GeneratedSlip) {
    setSelectedSlipId(slip.id);
    setErrorMessage('');
    if (window.innerWidth < 1024 && outputRef.current) {
      window.setTimeout(() => {
        outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  async function handleDeleteDelivery(id: string) {
    try {
      await deleteDeliveryRecord(id);
      if (editingId === id) {
        setEditingId(null);
        setForm(INITIAL_FORM);
      }
      if (selectedSlipId === id) {
        setSelectedSlipId(null);
      }
    } catch {
      setErrorMessage('Failed to delete delivery record.');
    }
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
            <span className="font-display text-base font-bold tracking-tight text-black leading-none whitespace-nowrap sm:text-lg">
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
          {/* Left Column: 4 Boxes + Generate / Update Button */}
          <section
            id="dispatch-form"
            className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-xs backdrop-blur-sm sm:p-7 lg:col-span-5"
          >
            {editingId && (
              <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
                <span className="text-xs font-semibold text-emerald-900 font-mono-plate truncate">
                  Editing {editingId}
                </span>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
              {/* Box 1: Multi-Outlet Selector */}
              <MultiOutletSelect
                selected={form.outletNames}
                onChange={handleOutletsChange}
              />

              {/* Box 2: Driver Name */}
              <div>
                <label
                  htmlFor="driver-name"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Driver Name
                </label>
                <div className="relative mt-1.5 sm:mt-2">
                  <input
                    id="driver-name"
                    name="driverName"
                    type="text"
                    autoComplete="name"
                    maxLength={120}
                    value={form.driverName}
                    onChange={(e) => handleFieldChange('driverName', e.target.value)}
                    placeholder="Enter Driver Name"
                    required
                    className={`min-h-[48px] w-full rounded-xl border border-slate-300 bg-white py-3 pl-3.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:pl-4 ${
                      isPaksuDriver(form.driverName) ? 'pr-24' : 'pr-3.5 sm:pr-4'
                    }`}
                  />
                  {isPaksuDriver(form.driverName) && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm font-semibold text-slate-700"
                    >
                      {form.driverName.trim()}
                      <sup className="ml-0.5 text-[0.7em] font-bold text-slate-900">
                        BB
                      </sup>
                    </span>
                  )}
                </div>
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
                <div ref={plateMenuRef} className="relative mt-1.5 sm:mt-2">
                  <input
                    id="vehicle-number"
                    name="vehicleNumber"
                    type="text"
                    autoCapitalize="characters"
                    maxLength={24}
                    value={form.vehicleNumber}
                    onChange={(e) => handleFieldChange('vehicleNumber', e.target.value)}
                    placeholder="e.g. VAB 4821"
                    required
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white py-3 pr-13 pl-3.5 text-base font-semibold tracking-wider text-slate-900 uppercase font-mono-plate placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:normal-case placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 sm:pl-4"
                  />

                  <button
                    type="button"
                    disabled={isDetectingPlate || isSaving}
                    onClick={() => setIsPlateMenuOpen((prev) => !prev)}
                    aria-label="Scan vehicle number with camera or gallery"
                    aria-expanded={isPlateMenuOpen}
                    aria-haspopup="menu"
                    className="absolute top-1/2 right-1.5 flex min-h-[40px] min-w-[40px] -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isDetectingPlate ? (
                      <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                    ) : (
                      <Camera className="h-5 w-5" />
                    )}
                  </button>

                  {isPlateMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Choose image source"
                      className="absolute top-full right-0 z-20 mt-1.5 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsPlateMenuOpen(false);
                          setIsCameraOpen(true);
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-800 transition-colors hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        <Camera className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>Camera</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsPlateMenuOpen(false);
                          galleryInputRef.current?.click();
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-800 transition-colors hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        <ImageIcon className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>Gallery</span>
                      </button>
                    </div>
                  )}

                  <input
                    ref={nativeCameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePlateFileChange}
                    className="hidden"
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePlateFileChange}
                    className="hidden"
                  />
                </div>

                {isDetectingPlate && (
                  <p className="mt-1.5 text-xs font-medium text-emerald-700">
                    Detecting vehicle number...
                  </p>
                )}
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

              <div className="space-y-2.5 pt-0.5">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex min-h-[52px] w-full items-center justify-center rounded-xl bg-emerald-600 px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                >
                  {isSaving
                    ? editingId
                      ? 'Updating...'
                      : 'Saving...'
                    : editingId
                      ? 'Update Delivery'
                      : 'Generate'}
                </button>

                <button
                  type="button"
                  onClick={handleResetForm}
                  disabled={isSaving}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" />
                  <span>Reset</span>
                </button>
              </div>
            </form>
          </section>

          {/* Right Column: Generated Output */}
          <div ref={outputRef} className="space-y-5 sm:space-y-6 lg:col-span-7">
            {activeSlip ? (
              <>
                <WhatsappMessageCard slip={activeSlip} />
                <SlipImagePreview slip={activeSlip} />
              </>
            ) : (
              <section className="flex min-h-[200px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/75 px-5 py-7 text-center backdrop-blur-sm sm:min-h-[260px]">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                  <FileText className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  WhatsApp &amp; Image Preview
                </p>
              </section>
            )}
          </div>
        </div>
      </main>

      <TodaysDeliveriesModal
        isOpen={isDeliveriesOpen}
        isLoading={isLoading}
        deliveries={deliveries}
        onClose={() => setIsDeliveriesOpen(false)}
        onSelect={handleSelectDelivery}
        onEdit={handleStartEdit}
        onDelete={handleDeleteDelivery}
      />

      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={(blob) => {
          void processPlateBlob(blob);
        }}
        onFallbackToNativeCamera={handleFallbackToNativeCamera}
      />
    </div>
  );
}
