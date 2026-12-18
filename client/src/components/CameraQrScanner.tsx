import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

interface Props {
  onDecoded: (decodedText: string) => void;
  onClose: () => void;
}

const CameraQrScanner: React.FC<Props> = ({ onDecoded, onClose }) => {
  const rawId = useId();
  const readerId = `parkit-qr-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [cameraError, setCameraError] = useState('');
  const [starting, setStarting] = useState(true);
  const onDecodedRef = useRef(onDecoded);

  useEffect(() => {
    onDecodedRef.current = onDecoded;
  }, [onDecoded]);

  useEffect(() => {
    let mounted = true;
    let decodedOnce = false;
    const scanner = new Html5Qrcode(readerId);

    const startScanner = async () => {
      try {
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 200, height: 200 } },
          (decodedText) => {
            if (!mounted || decodedOnce) return;
            decodedOnce = true;
            scanner
              .stop()
              .catch(() => undefined)
              .finally(() => {
                if (mounted) onDecodedRef.current(decodedText.trim());
              });
          },
          () => {
            // Frame had no QR code; keep scanning quietly
          }
        );
        if (mounted) setStarting(false);
      } catch (err: unknown) {
        if (!mounted) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Camera access unavailable. Allow webcam permission or paste a signed token.';
        setCameraError(msg);
        setStarting(false);
      }
    };

    startScanner();

    return () => {
      mounted = false;
      if (scanner.isScanning) {
        scanner.stop().catch(() => undefined);
      }
      try {
        scanner.clear();
      } catch {
        // Ignore clear errors if DOM node already unmounted
      }
    };
  }, [readerId]);

  return (
    <div className="rounded-[2px] bg-[#16181D] border border-[#F5C400] p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="font-mono-tech text-[10px] font-bold text-[#F5C400] flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#F5C400] animate-pulse" />
          LIVE BARRIER CAMERA · HOLD DRIVER QR PASS IN FRAME
        </span>
        <button
          type="button"
          onClick={onClose}
          className="px-2 py-0.5 rounded-[2px] bg-[#262930] hover:bg-[#E11D48] font-mono-tech text-[10px] font-bold text-white cursor-pointer"
        >
          CLOSE
        </button>
      </div>

      {starting && !cameraError && (
        <div className="py-6 text-center font-mono-tech text-[11px] text-[#A1A6B2]">
          INITIALIZING CAMERA STREAM...
        </div>
      )}

      {cameraError ? (
        <div className="p-3 rounded-[2px] bg-[#2B1518] border border-[#E11D48] font-mono-tech text-[11px] text-[#FDA4AF]">
          {cameraError}
        </div>
      ) : (
        <div
          id={readerId}
          className="w-full overflow-hidden rounded-[2px] bg-black [&>video]:w-full [&>video]:rounded-[2px]"
        />
      )}
    </div>
  );
};

export default CameraQrScanner;
