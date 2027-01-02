import { useEffect } from 'react';
import { IconCloudOff, IconRefresh, IconShare, IconX } from '@tabler/icons-react';
import { AriaButton, AriaModal } from './EditorUI';
import type { PwaState } from '../pwa/usePwa';

interface PwaManagerProps {
  pwa: PwaState;
  island: string;
  hoverItem: string;
  iosGuideOpen: boolean;
  onCloseIosGuide: () => void;
  notify: (msg: string) => void;
}

export function PwaManager({
  pwa,
  island,
  hoverItem,
  iosGuideOpen,
  onCloseIosGuide,
  notify,
}: PwaManagerProps) {
  useEffect(() => {
    if (pwa.offlineReady) {
      notify('WireBoard Pro is ready for offline use');
      pwa.dismissOfflineReady();
    }
  }, [pwa, notify]);

  return (
    <>
      {!pwa.isOnline && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 right-4 z-40 flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium shadow-md ${island}`}
        >
          <IconCloudOff size={15} stroke={2} className="shrink-0 text-amber-500" aria-hidden="true" />
          <span>Offline · Saved locally</span>
        </div>
      )}

      {pwa.updateAvailable && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs shadow-xl ${island}`}
        >
          <IconRefresh size={16} stroke={2} className="shrink-0 text-[#6965db]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold leading-tight">Update available</p>
            <p className="text-[11px] opacity-70">Your board is saved before reload.</p>
          </div>
          <AriaButton
            onPress={() => void pwa.applyUpdate()}
            className="h-7 shrink-0 rounded-lg bg-[#6965db] px-2.5 text-[11px] font-semibold text-white"
          >
            Update
          </AriaButton>
          <AriaButton
            onPress={pwa.dismissUpdate}
            title="Dismiss update notification"
            aria-label="Dismiss update notification"
            className={`h-7 w-7 shrink-0 rounded-lg ${hoverItem}`}
          >
            <IconX size={14} stroke={2} />
          </AriaButton>
        </div>
      )}

      <AriaModal
        label="Install WireBoard Pro on iOS"
        heading="Install WireBoard Pro"
        isOpen={iosGuideOpen}
        onClose={onCloseIosGuide}
        className={`${island} max-w-sm p-4`}
      >
        <div className="mt-2 space-y-2.5 text-xs leading-relaxed opacity-85">
          <p>Install WireBoard Pro to your Home Screen for full-screen offline access:</p>
          <ol className="list-decimal space-y-1.5 pl-4">
            <li className="flex items-center gap-1.5">
              <span>Tap the Safari Share button</span>
              <IconShare size={14} stroke={2} className="inline shrink-0 text-[#6965db]" aria-hidden="true" />
            </li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong> to launch WireBoard Pro as a standalone app.</li>
          </ol>
        </div>
        <div className="mt-4 flex justify-end">
          <AriaButton
            onPress={onCloseIosGuide}
            className="h-8 rounded-lg bg-[#6965db] px-3 text-xs font-semibold text-white"
          >
            Got it
          </AriaButton>
        </div>
      </AriaModal>
    </>
  );
}
