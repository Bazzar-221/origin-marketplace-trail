import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DetectedCode {
  rawValue: string;
}
interface Detector {
  detect: (source: HTMLVideoElement) => Promise<DetectedCode[]>;
}
type DetectorCtor = new (options: { formats: string[] }) => Detector;

function getDetectorCtor(): DetectorCtor | undefined {
  return (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
}

export function QrCamera({ onDetected }: { onDetected: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");

  function stop() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActive(false);
  }

  async function start() {
    setMessage("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("This browser can't open the camera. Type the code instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setActive(true);
    } catch {
      setMessage("Camera access was blocked or no camera was found. Type the code instead.");
    }
  }

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const video = videoRef.current;
    if (video && streamRef.current) {
      video.srcObject = streamRef.current;
      void video.play().catch(() => undefined);
    }
    const Ctor = getDetectorCtor();
    if (!Ctor) {
      setMessage(
        "The camera is on, but this browser can't read QR codes automatically. Type the code printed under the QR instead.",
      );
      return;
    }
    const detector = new Ctor({ formats: ["qr_code"] });
    let cancelled = false;
    const timer = window.setInterval(() => {
      const v = videoRef.current;
      if (!v || v.readyState < 2) return;
      detector
        .detect(v)
        .then((codes) => {
          const first = codes[0];
          if (first && !cancelled) {
            cancelled = true;
            onDetected(first.rawValue);
            stop();
          }
        })
        .catch(() => undefined);
    }, 400);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // onDetected is stable enough for a scan session; restarting on each render would drop frames.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return (
    <div>
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-espresso text-primary-foreground">
        <video
          ref={videoRef}
          muted
          playsInline
          className={active ? "size-full object-cover" : "hidden"}
        />
        {active ? (
          <div className="pointer-events-none absolute inset-[18%] rounded-lg border-2 border-gold" />
        ) : (
          <div className="flex flex-col items-center gap-2 px-6 text-center">
            <Camera className="size-10 text-gold" aria-hidden="true" />
            <p className="text-sm text-primary-foreground/80">
              Point your camera at the QR label on an ORIGIN product.
            </p>
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {active ? (
          <Button variant="outline" onClick={stop}>
            <CameraOff aria-hidden="true" />
            Stop camera
          </Button>
        ) : (
          <Button onClick={() => void start()}>
            <Camera aria-hidden="true" />
            Start camera
          </Button>
        )}
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
