import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 motion-safe-transition ${
          compact
            ? 'border border-[#273349] bg-[#141b27] px-3 py-1.5 text-xs text-slate-200 hover:border-slate-400 hover:text-white'
            : 'accent-bg px-4 py-2 text-sm font-semibold'
        }`}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        Install
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#273349] bg-[#141b27] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-400 whitespace-nowrap shrink-0 motion-safe-transition"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Install
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#232d40] bg-[#10151f] p-6">
              <div className="flex items-start justify-between gap-4">
                <h2 id="ios-install-title" className="text-lg font-semibold text-slate-100">
                  Add to Home Screen
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close instructions"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-[#192232] hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm text-slate-300 list-decimal list-inside">
                <li>Tap Share in Safari.</li>
                <li>Choose Add to Home Screen.</li>
                <li>Launch offline as a standalone window.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="accent-bg mt-6 w-full rounded-lg px-4 py-2.5 text-sm font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
