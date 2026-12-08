import { Check, Copy, Download, ExternalLink, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'settings' | 'banner';
  onDismissBanner?: () => void;
}

export function PWAInstallButton({ variant = 'sidebar', onDismissBanner }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const appHref =
    typeof window !== 'undefined' ? window.location.origin : '';
  const isInsideIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setGuideOpen(true);
  };

  const handleCopyUrl = async () => {
    if (!appHref) return;
    try {
      await navigator.clipboard.writeText(appHref);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  if (isInstalled && (variant === 'sidebar' || variant === 'banner')) {
    return null;
  }

  if (variant === 'banner') {
    if (!isInstallable) return null;
    return (
      <div className="bg-teal-50 border-b border-teal-200 px-4 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Smartphone className="w-4 h-4 text-teal-700 shrink-0" />
          <span className="text-xs font-medium text-teal-900 truncate">
            Pasang WARUNG FOSMECH di perangkat
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleClick}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-white bg-teal-700 rounded hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Install
          </button>
          {onDismissBanner && (
            <button
              type="button"
              onClick={onDismissBanner}
              aria-label="Tutup banner install"
              className="p-1 text-teal-700 hover:text-teal-900 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleClick}
          className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100/70 transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{isInstallable ? 'Install Aplikasi' : 'Download Aplikasi Web'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          disabled={isInstalled}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5" />
          {isInstalled
            ? 'Sudah Terpasang di Perangkat'
            : isInstallable
              ? 'Download & Install Aplikasi'
              : 'Download Aplikasi Web'}
        </button>
      )}

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 id="pwa-guide-title" className="text-sm font-semibold text-slate-900">
                Download Aplikasi Web ke HP / Laptop
              </h2>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
                aria-label="Tutup panduan instalasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700 leading-relaxed">
              {isInsideIframe && appHref && (
                <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-md space-y-2">
                  <p className="font-semibold text-teal-900">
                    Buka di Tab Browser Utama untuk Download
                  </p>
                  <p className="text-[11px] text-teal-800">
                    Saat ini aplikasi sedang dibuka di jendela preview. Buka di tab browser penuh agar tombol download/install otomatis muncul.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <a
                      href={appHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-white bg-teal-700 rounded hover:bg-teal-800 transition-colors"
                    >
                      Buka Aplikasi Web
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-teal-900 bg-white border border-teal-200 rounded hover:bg-teal-100/60 transition-colors"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Link Disalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Salin Link
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {isIOS ? (
                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-900">Pengguna iPhone / iPad (Safari):</p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-600">
                    <li>Buka link aplikasi ini langsung di browser <strong>Safari</strong>.</li>
                    <li>Ketuk ikon <strong>Bagikan (Share)</strong> di bilah bawah Safari.</li>
                    <li>Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-900">
                    Cara Pasang di HP Android / Chrome:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-600">
                    <li>Buka link aplikasi ini di <strong>Google Chrome</strong> (atau klik tombol di atas).</li>
                    <li>Ketuk menu titik tiga <strong>⋮</strong> di pojok kanan atas browser.</li>
                    <li>Pilih <strong>Install aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>. Ikon WARUNG FOSMECH akan langsung terpasang dan bisa dipakai offline.</li>
                  </ol>
                </div>
              )}

              {!isInsideIframe && appHref && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-500 truncate font-mono">{appHref}</span>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 transition-colors shrink-0"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Salin Link
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
