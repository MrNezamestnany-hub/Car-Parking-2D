import { useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handlePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function PWAInstallButton({ en }: { en: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#30d158]/40 bg-[#18291e] px-3 text-xs font-medium text-[#30d158] hover:bg-[#1f3627]"
        title={en ? 'Install app offline' : 'Nainstalovat jako aplikaci (offline)'}
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden md:inline">{en ? 'Install' : 'Instalovat'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/15 bg-[#1b2029] px-3 text-xs font-medium text-zinc-100 hover:bg-[#252d3a]"
        >
          <Download className="h-3.5 w-3.5 text-[#30d158]" />
          <span className="hidden md:inline">{en ? 'Install' : 'Instalovat'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-xl border border-white/12 bg-[#141922] p-5 text-left shadow-2xl">
              <h3 className="font-display text-2xl font-bold text-[#f2f2f7]">
                {en ? 'Install on iPhone / iPad' : 'Instalace na iPhone / iPad'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                {en ? (
                  <>
                    1. Tap the <strong>Share</strong> icon in Safari.<br />
                    2. Choose <strong>Add to Home Screen</strong>.
                  </>
                ) : (
                  <>
                    1. Klepni na tlačítko <strong>Sdílet</strong> v Safari.<br />
                    2. Vyber <strong>Přidat na plochu</strong>.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full cursor-pointer rounded-md bg-[#30d158] py-2 text-xs font-semibold text-[#0b120d]"
              >
                {en ? 'Close' : 'Zavřít'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator({ en }: { en: boolean }) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-md border border-[#ff9f0a]/45 bg-[#1b160d]/95 px-3 py-1.5 text-xs font-medium text-[#ff9f0a] shadow-lg">
      <WifiOff className="h-3.5 w-3.5" />
      <span>{en ? 'Offline mode active' : 'Offline režim aktivní'}</span>
    </div>
  );
}
