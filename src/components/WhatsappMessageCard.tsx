import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { formatWhatsappMessage, type GeneratedSlip } from '../lib/dispatch';

interface WhatsappMessageCardProps {
  slip: GeneratedSlip;
}

export function WhatsappMessageCard({ slip }: WhatsappMessageCardProps) {
  const [copied, setCopied] = useState(false);
  const message = formatWhatsappMessage(slip);
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;

  async function handleCopy() {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(message);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = message;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  function renderFormattedLine(line: string, lineIndex: number) {
    const parts = line.split(/(\*[^*]+\*)/g);
    return (
      <div key={lineIndex}>
        {parts.map((part, partIdx) => {
          const isBold = part.startsWith('*') && part.endsWith('*') && part.length > 2;
          const text = isBold ? part.slice(1, -1) : part;
          const bbSegments = text.split('\u1D2E\u1D2E');
          const content = bbSegments.map((seg, segIdx) => (
            <span key={segIdx}>
              {seg}
              {segIdx < bbSegments.length - 1 && (
                <sup className="ml-0.5 text-[0.72em] font-bold">BB</sup>
              )}
            </span>
          ));

          return isBold ? (
            <strong key={partIdx} className="font-bold text-slate-950">
              {content}
            </strong>
          ) : (
            <span key={partIdx}>{content}</span>
          );
        })}
      </div>
    );
  }

  return (
    <section
      id="whatsapp-output"
      className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-xs backdrop-blur-sm sm:p-6"
    >
      <h3 className="text-base font-semibold text-slate-900">WhatsApp Text</h3>

      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/90 p-3.5 sm:mt-3.5 sm:p-4">
        <div className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-slate-800 select-all sm:text-sm">
          {message.split('\n').map((line, index) => renderFormattedLine(line, index))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 sm:gap-3">
        <button
          type="button"
          onClick={handleCopy}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 shrink-0" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 shrink-0" />
              <span>Copy Text</span>
            </>
          )}
        </button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>WhatsApp</span>
        </a>
      </div>
    </section>
  );
}
