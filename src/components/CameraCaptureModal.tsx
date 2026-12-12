import { useEffect, useRef, useState } from 'react';
import { Camera, Smartphone, X } from 'lucide-react';

interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (blob: Blob) => void;
  onFallbackToNativeCamera: () => void;
}

export function CameraCaptureModal({
  isOpen,
  onClose,
  onCapture,
  onFallbackToNativeCamera,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setIsReady(false);

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        onClose();
        onFallbackToNativeCamera();
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setIsReady(true);
      } catch {
        if (!cancelled) {
          onClose();
          onFallbackToNativeCamera();
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen, onClose, onFallbackToNativeCamera]);

  if (!isOpen) return null;

  function handleTakeSnapshot() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          onClose();
          onCapture(blob);
        }
      },
      'image/jpeg',
      0.9
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-capture-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex w-full flex-col overflow-hidden rounded-t-2xl border border-slate-800 bg-slate-900 text-white shadow-2xl sm:max-w-md sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5">
          <h2 id="camera-capture-title" className="text-sm font-semibold text-white sm:text-base">
            Scan Vehicle Number
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative aspect-[4/3] w-full bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="h-full w-full object-cover"
          />

          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="h-24 w-4/5 max-w-[280px] rounded-xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>

          {!isReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 text-sm font-medium text-slate-300">
              Starting camera...
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2.5 bg-slate-900 px-4 py-4 sm:px-5">
          <button
            type="button"
            onClick={handleTakeSnapshot}
            disabled={!isReady}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            <Camera className="h-4 w-4 shrink-0" />
            <span>Capture Photo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onFallbackToNativeCamera();
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap"
          >
            <Smartphone className="h-4 w-4 shrink-0" />
            <span>Use Phone Camera App</span>
          </button>
        </div>
      </div>
    </div>
  );
}
