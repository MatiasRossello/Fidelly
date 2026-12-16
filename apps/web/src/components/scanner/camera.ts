/** Reads QR codes from the rear camera (CLAUDE.md §3: BarcodeDetector, zxing as fallback). */

interface DetectedBarcode {
  readonly rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<readonly DetectedBarcode[]>;
}
interface BarcodeDetectorConstructor {
  new (options: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
}

const SCAN_EVERY_MS = 250;

function nativeDetector(): BarcodeDetectorConstructor | null {
  const candidate = (globalThis as { BarcodeDetector?: BarcodeDetectorConstructor })
    .BarcodeDetector;
  return candidate ?? null;
}

async function withNativeDetector(
  Detector: BarcodeDetectorConstructor,
  video: HTMLVideoElement,
  onCode: (code: string) => void,
): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "environment" },
    audio: false,
  });
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();
  const detector = new Detector({ formats: ["qr_code"] });
  let active = true;
  // A function, not the variable: the stop callback changes it while a detection is awaited.
  const scanning = () => active;
  const tick = async () => {
    if (!scanning()) return;
    try {
      const [first] = await detector.detect(video);
      if (first !== undefined && scanning()) onCode(first.rawValue);
    } catch {
      // A frame that cannot be read yet (camera warming up); try the next one.
    }
    if (scanning()) setTimeout(() => void tick(), SCAN_EVERY_MS);
  };
  void tick();
  return () => {
    active = false;
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
  };
}

async function withZxing(video: HTMLVideoElement, onCode: (code: string) => void) {
  // Loaded only when the browser has no BarcodeDetector (Safari on iPhone, Firefox).
  const { BrowserQRCodeReader } = await import("@zxing/browser");
  const reader = new BrowserQRCodeReader(undefined, {
    delayBetweenScanAttempts: SCAN_EVERY_MS,
  });
  const controls = await reader.decodeFromVideoDevice(undefined, video, (result) => {
    if (result) onCode(result.getText());
  });
  return () => {
    controls.stop();
  };
}

/** Starts the camera into `video`; returns the function that stops it. */
export async function startCamera(
  video: HTMLVideoElement,
  onCode: (code: string) => void,
): Promise<() => void> {
  const Detector = nativeDetector();
  if (Detector !== null) {
    const formats = await Detector.getSupportedFormats().catch((): string[] => []);
    if (formats.includes("qr_code")) return withNativeDetector(Detector, video, onCode);
  }
  return withZxing(video, onCode);
}
