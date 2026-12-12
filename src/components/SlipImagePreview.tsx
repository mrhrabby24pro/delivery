import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { buildSafeFilename, type GeneratedSlip } from '../lib/dispatch';
import { generateSlipPngDataUrl, renderSlipToCanvas } from '../lib/slipCanvas';

interface SlipImagePreviewProps {
  slip: GeneratedSlip;
}

export function SlipImagePreview({ slip }: SlipImagePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;

    renderSlipToCanvas(canvas, slip).catch(() => {
      if (!active) return;
    });

    return () => {
      active = false;
    };
  }, [slip]);

  async function handleDownload() {
    setIsDownloading(true);
    try {
      const dataUrl = await generateSlipPngDataUrl(slip);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = buildSafeFilename(slip);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <section
      id="image-slip"
      className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-xs backdrop-blur-sm sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900">High-Res Image</h3>
        <span className="text-xs font-medium text-slate-500 font-mono-plate whitespace-nowrap shrink-0">
          1440×1800 PNG
        </span>
      </div>

      <div className="mt-3.5 flex justify-center rounded-xl bg-slate-100/90 p-2.5 sm:mt-4 sm:p-5">
        <canvas
          ref={canvasRef}
          aria-label="High-Resolution Delivery Image"
          className="h-auto w-full max-w-[380px] rounded-xl shadow-sm"
        />
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={handleDownload}
          disabled={isDownloading}
          className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{isDownloading ? 'Downloading...' : 'Download PNG'}</span>
        </button>
      </div>
    </section>
  );
}
