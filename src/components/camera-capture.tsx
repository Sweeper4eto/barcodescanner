"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/auth-forms";
import { CancelButton } from "@/components/cancel-button";
import { ConfirmButton } from "@/components/confirm-button";
import { ForwardButton } from "@/components/forward-button";
import { BackArrowIcon, CameraIcon } from "@/components/app-nav-icons";
import { useT } from "@/components/i18n-provider";
import { ScannerViewfinderOverlay } from "@/components/scanner-viewfinder-overlay";
import { useScreenWakeLock } from "@/hooks/use-screen-wake-lock";
import { useViewportInsets } from "@/hooks/use-viewport-insets";
import {
  appButtonCancelFull,
  appButtonDangerFull,
  appButtonNeutralFull,
  appButtonPrimaryFull,
  appContentMaxW,
  appFooterButtonGrid,
} from "@/lib/app-ui";
import {
  cameraLabelScore,
  isLikelyBadCaptureCamera,
  pickPreferredCameraId,
} from "@/lib/camera-select";
import {
  captureCapacitorStill,
  isCapacitorNativeApp,
} from "@/lib/capacitor-camera";
import {
  DOCUMENT_FILE_ACCEPT,
  DOCUMENT_IMAGE_ACCEPT,
  ensureDataUrlMime,
  isAcceptedDocumentFile,
  isAcceptedImageFile,
} from "@/lib/document-upload-types";

type Props = {
  onCapture: (dataUrl: string) => void;
  /**
   * Called instead of `onCapture` when the user selects more than one file
   * at once from Upload (requires `allowFileUpload` + `allowMultipleFiles`).
   * Bypasses the single-photo preview step since reviewing many photos one
   * by one before continuing isn't useful for a multi-page document.
   */
  onMultipleCapture?: (pages: { dataUrl: string; name: string }[]) => void;
  onCancel?: () => void;
  /** Document preview: abandon this photo and return to the document start screen. */
  onNewDocument?: () => void;
  autoStart?: boolean;
  allowFileUpload?: boolean;
  /** Allow selecting multiple images at once (phone and PC). */
  allowMultipleFiles?: boolean;
  /**
   * Cap the live/preview image height so Capture / Upload / Cancel stay on
   * screen (needed on Add document where the phone camera is otherwise huge).
   */
  compact?: boolean;
  /**
   * Document scan layout: large viewfinder, Cancel + Upload as normal
   * outline buttons with circular Capture in the center.
   * Implies viewfinder corners when live.
   */
  variant?: "default" | "document";
  /** L-shaped corner guides over the live camera preview (document scanning). */
  showViewfinder?: boolean;
  /**
   * Always use the in-app getUserMedia preview (skip iOS native camera shortcut).
   * Useful for product photo changes that need Take / Retake / Save in-app.
   * Document scan always uses in-app camera so iOS does not re-prompt on every shot.
   */
  forceInAppCamera?: boolean;
  /**
   * Double-tap the live camera preview to take a photo (default on).
   */
  captureOnPreviewTap?: boolean;
  /**
   * Preview confirm button:
   * - `next` — document/scan flows (Continue)
   * - `save` — product photo flows (Save photo + Retake + Cancel)
   * - `instant` — apply photo immediately after capture (no Next / Save step)
   */
  confirmMode?: "next" | "save" | "instant";
  /**
   * When true, Cancel is labeled “Keep old picture” (discard the new shot).
   */
  keepOldPicture?: boolean;
  /**
   * Fired when the still-preview step appears or is cleared (live camera again).
   * Parents can hide chrome (page header) while the live view needs the space.
   */
  onPreviewChange?: (showingPreview: boolean) => void;
};

function UploadIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 16V5" />
      <path d="m8 9 4-4 4 4" />
      <path d="M4 19h16" />
    </svg>
  );
}

/**
 * Thin corner frame for the document shutter (no filled circle).
 * Bottom-weighted so corners share the Отказ / Качване baseline.
 * Stroke matches the lighter look of the old edge-clipped bottoms (~half of 0.9).
 */
function CaptureFrameIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="0.45"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5.5 14.5V11h4" />
      <path d="M18.5 14.5V11h-4" />
      <path d="M5.5 19.5v3h4" />
      <path d="M18.5 19.5v3h-4" />
    </svg>
  );
}

function FrameCameraIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="0.45"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4V8Z" />
      <circle cx="12" cy="13" r="3.25" />
    </svg>
  );
}

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // keep in sync with MAX_UPLOAD_FILE_BYTES in upload.ts

function isIosLike(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ may report as Mac with touch
  return (
    navigator.platform === "MacIntel" &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1
  );
}

/** Galaxy A53 5G model codes (SM-A536*) — aspect+[max-h] collapses preview width. */
export function isSamsungGalaxyA53(): boolean {
  if (typeof navigator === "undefined") return false;
  return /SM-A536/i.test(navigator.userAgent || "");
}

/**
 * Historically we preferred the system camera picker on iOS for sharper stills.
 * That path uses `<input capture>`, which can ask for camera access on every
 * open even after the user already allowed this website — so we never use it.
 * In-app getUserMedia reuses the granted origin permission.
 */
export function prefersNativeCameraCapture(): boolean {
  return false;
}

/** Whether CameraCapture should open the native `capture=` picker instead of getUserMedia. */
export function resolveUseNativeCapture(
  _forceInAppCamera: boolean,
  _documentLayout: boolean,
  _prefersNative: boolean,
): boolean {
  // Always prefer in-app camera so a one-time Allow sticks for the site.
  return false;
}

function cameraErrorKey(
  error: unknown,
): "scanner.permissionDenied" | "scanner.insecureContext" | "scanner.noCamera" | "camera.unavailable" {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "scanner.insecureContext";
  }

  const name = error instanceof Error ? error.name : "";
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  if (name === "NotAllowedError" || message.includes("permission")) {
    return "scanner.permissionDenied";
  }
  if (name === "NotFoundError" || message.includes("not found")) {
    return "scanner.noCamera";
  }
  return "camera.unavailable";
}

function stopMediaStream(stream: MediaStream): void {
  stream.getTracks().forEach((track) => track.stop());
}

async function openStreamWithConstraints(
  constraints: MediaStreamConstraints[],
): Promise<MediaStream> {
  let lastError: unknown;
  for (const constraint of constraints) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraint);
      await maximizeTrackQuality(stream);
      return stream;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error("CAMERA_UNAVAILABLE");
}

/** High-res rear first; fall back so A53 / older WebViews still open. */
const FACING_CAMERA_CONSTRAINTS: MediaStreamConstraints[] = [
  {
    video: {
      facingMode: { exact: "environment" },
      width: { ideal: 4032 },
      height: { ideal: 3024 },
      frameRate: { ideal: 30 },
    },
    audio: false,
  },
  {
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 4032 },
      height: { ideal: 3024 },
    },
    audio: false,
  },
  {
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 3840 },
      height: { ideal: 2160 },
    },
    audio: false,
  },
  {
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
    audio: false,
  },
  { video: { facingMode: { ideal: "environment" } }, audio: false },
  {
    video: {
      facingMode: { ideal: "user" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
    audio: false,
  },
  { video: { facingMode: { ideal: "user" } }, audio: false },
  { video: true, audio: false },
];

function deviceIdConstraints(deviceId: string): MediaStreamConstraints[] {
  return [
    {
      video: {
        deviceId: { exact: deviceId },
        width: { ideal: 4032 },
        height: { ideal: 3024 },
      },
      audio: false,
    },
    {
      video: {
        deviceId: { ideal: deviceId },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    },
    { video: { deviceId: { ideal: deviceId } }, audio: false },
  ];
}

/**
 * Open the live document camera. After permission, re-pick the main rear lens
 * when Chrome handed us ultrawide/macro (common on Galaxy A53).
 */
async function openCameraStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("NO_MEDIA_DEVICES");
  }

  let stream = await openStreamWithConstraints(FACING_CAMERA_CONSTRAINTS);

  try {
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (device) => device.kind === "videoinput",
    );
    const preferredId = pickPreferredCameraId(
      devices.map((device) => ({
        deviceId: device.deviceId,
        label: device.label,
      })),
    );
    const track = stream.getVideoTracks()[0];
    const settings = track?.getSettings?.() ?? {};
    const currentId =
      typeof settings.deviceId === "string" ? settings.deviceId : "";
    const currentLabel =
      track?.label ||
      devices.find((device) => device.deviceId === currentId)?.label ||
      "";
    const preferredLabel =
      devices.find((device) => device.deviceId === preferredId)?.label || "";
    const shouldSwitch =
      Boolean(preferredId) &&
      preferredId !== currentId &&
      (isLikelyBadCaptureCamera(currentLabel) ||
        cameraLabelScore(preferredLabel) > cameraLabelScore(currentLabel) + 10);

    if (shouldSwitch && preferredId) {
      const next = await openStreamWithConstraints(
        deviceIdConstraints(preferredId),
      );
      stopMediaStream(stream);
      stream = next;
    }
  } catch {
    // Keep the facingMode stream if deviceId re-pick fails.
  }

  return stream;
}

function capabilityMax(
  range: ULongRange | undefined,
): number | undefined {
  return range && typeof range.max === "number" ? range.max : undefined;
}

/** Max resolution + continuous focus/exposure when the browser exposes them. */
async function maximizeTrackQuality(stream: MediaStream): Promise<void> {
  const track = stream.getVideoTracks()[0];
  if (!track?.applyConstraints) return;

  const capabilities =
    typeof track.getCapabilities === "function"
      ? track.getCapabilities()
      : ({} as MediaTrackCapabilities);

  const widthMax = capabilityMax(capabilities.width);
  const heightMax = capabilityMax(capabilities.height);

  const advanced: Record<string, string>[] = [];
  const focusModes = (capabilities as { focusMode?: string[] }).focusMode;
  if (Array.isArray(focusModes)) {
    if (focusModes.includes("continuous")) advanced.push({ focusMode: "continuous" });
    else if (focusModes.includes("single-shot")) advanced.push({ focusMode: "single-shot" });
  }
  const exposureModes = (capabilities as { exposureMode?: string[] }).exposureMode;
  if (Array.isArray(exposureModes) && exposureModes.includes("continuous")) {
    advanced.push({ exposureMode: "continuous" });
  }
  const whiteBalanceModes = (capabilities as { whiteBalanceMode?: string[] }).whiteBalanceMode;
  if (Array.isArray(whiteBalanceModes) && whiteBalanceModes.includes("continuous")) {
    advanced.push({ whiteBalanceMode: "continuous" });
  }

  try {
    await track.applyConstraints({
      width: { ideal: widthMax ?? 4032 },
      height: { ideal: heightMax ?? 3024 },
      ...(advanced.length > 0 ? { advanced } : {}),
    } as MediaTrackConstraints);
  } catch {
    try {
      await track.applyConstraints({
        width: { ideal: widthMax ?? 1920 },
        height: { ideal: heightMax ?? 1080 },
      });
    } catch {
      // Keep whatever resolution getUserMedia already gave us.
    }
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("READ_FAILED"));
    };
    reader.onerror = () => reject(reader.error ?? new Error("READ_FAILED"));
    reader.readAsDataURL(file);
  });
}

async function blobToJpegDataUrl(blob: Blob, quality = 0.92): Promise<string> {
  const bitmap = await createImageBitmap(blob, {
    imageOrientation: "from-image",
  });
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("READ_FAILED");
    ctx.drawImage(bitmap, 0, 0);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    bitmap.close();
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Give autofocus a moment after the preview is live / before the still. */
async function settleAutofocus(track: MediaStreamTrack | undefined): Promise<void> {
  const ios = isIosLike();
  if (!track) {
    await wait(ios ? 400 : 200);
    return;
  }
  try {
    const caps =
      typeof track.getCapabilities === "function"
        ? track.getCapabilities()
        : ({} as MediaTrackCapabilities);
    const focusModes = (caps as { focusMode?: string[] }).focusMode;
    if (Array.isArray(focusModes) && focusModes.includes("single-shot")) {
      await track.applyConstraints({
        advanced: [{ focusMode: "single-shot" }],
      } as unknown as MediaTrackConstraints);
      await wait(ios ? 700 : 450);
      return;
    }
  } catch {
    // ignore
  }
  await wait(ios ? 500 : 280);
}

async function captureWithImageCapture(
  track: MediaStreamTrack,
): Promise<string | null> {
  if (typeof ImageCapture === "undefined") return null;
  try {
    const imageCapture = new ImageCapture(track);
    const photoSettings: PhotoSettings = {};
    try {
      const caps = await imageCapture.getPhotoCapabilities();
      if (caps.imageWidth?.max) photoSettings.imageWidth = caps.imageWidth.max;
      if (caps.imageHeight?.max) photoSettings.imageHeight = caps.imageHeight.max;
      const fill = (caps as { fillLightMode?: string[] }).fillLightMode;
      if (Array.isArray(fill) && fill.includes("flash")) {
        (photoSettings as { fillLightMode?: string }).fillLightMode = "off";
      }
    } catch {
      // optional
    }
    const blob = await imageCapture.takePhoto(
      Object.keys(photoSettings).length > 0 ? photoSettings : undefined,
    );
    if (blob.size > 0) return await blobToJpegDataUrl(blob);
  } catch {
    // try grabFrame next
  }

  try {
    const imageCapture = new ImageCapture(track) as ImageCapture & {
      grabFrame?: () => Promise<ImageBitmap>;
    };
    if (typeof imageCapture.grabFrame !== "function") return null;
    const bitmap = await imageCapture.grabFrame();
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0);
      return canvas.toDataURL("image/jpeg", 0.98);
    } finally {
      bitmap.close();
    }
  } catch {
    return null;
  }
}

async function captureFromVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): Promise<string> {
  if (!video.videoWidth) throw new Error("CAMERA_UNAVAILABLE");

  // Prefer the latest decoded frame when the browser supports it.
  if (typeof video.requestVideoFrameCallback === "function") {
    await new Promise<void>((resolve) => {
      const timeout = window.setTimeout(() => resolve(), 400);
      video.requestVideoFrameCallback(() => {
        window.clearTimeout(timeout);
        resolve();
      });
    });
  } else {
    // Safari: wait a couple of frames so autofocus can settle into the buffer.
    await wait(120);
  }

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("CAMERA_UNAVAILABLE");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(video, 0, 0);
  // Near-lossless JPEG so OCR keeps fine print (Safari path has no ImageCapture).
  return canvas.toDataURL("image/jpeg", 0.97);
}

/** Full-resolution still when possible; else highest-quality preview frame. */
async function captureHighQualityStill(
  stream: MediaStream,
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): Promise<string> {
  const track = stream.getVideoTracks()[0];
  // Re-bump resolution right before capture (Safari often starts lower).
  if (track) {
    await maximizeTrackQuality(stream);
    await settleAutofocus(track);
  } else {
    await settleAutofocus(undefined);
  }

  if (track) {
    const still = await captureWithImageCapture(track);
    if (still) return still;
  }

  return captureFromVideoFrame(video, canvas);
}

export function CameraCapture({
  onCapture,
  onMultipleCapture,
  onCancel,
  onNewDocument,
  autoStart = false,
  allowFileUpload = false,
  allowMultipleFiles = false,
  compact = false,
  variant = "default",
  showViewfinder = false,
  forceInAppCamera = false,
  captureOnPreviewTap = true,
  confirmMode = "next",
  keepOldPicture = false,
  onPreviewChange,
}: Props) {
  const { t } = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const documentFileInputRef = useRef<HTMLInputElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [capturing, setCapturing] = useState(false);
  /** Next/Continue handed off to parent — keep UI busy until this screen unmounts. */
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [useNativeCapture, setUseNativeCapture] = useState(false);
  /** Capacitor iOS/Android shell: Camera plugin stills (saveToGallery: false). */
  const [useCapacitorCamera, setUseCapacitorCamera] = useState(false);
  const [platformReady, setPlatformReady] = useState(false);
  /** Document Upload: Picture vs file (PDF/Excel/…). */
  const [uploadSourceOpen, setUploadSourceOpen] = useState(false);
  /** Document: confirm before leaving live camera or discarding a still preview. */
  /** Only when discarding a still — live Отказ has nothing to lose. */
  const [pendingExit, setPendingExit] = useState<"discardPreview" | null>(null);
  /** Tall full-width preview only on Galaxy A53 — leave other phones on aspect-[3/4]. */
  const [a53TallPreview, setA53TallPreview] = useState(false);
  const autoStartedRef = useRef(false);
  const lastPreviewTapRef = useRef(0);
  const documentLayout = variant === "document";
  const showCorners = showViewfinder || documentLayout;
  const { offsetTop, keyboardInset } = useViewportInsets();

  useEffect(() => {
    if (!documentLayout) return;
    setA53TallPreview(isSamsungGalaxyA53());
  }, [documentLayout]);

  useScreenWakeLock(
    active || starting || capturing || submitting || Boolean(preview),
  );

  useEffect(() => {
    onPreviewChange?.(Boolean(preview));
    return () => {
      onPreviewChange?.(false);
    };
  }, [preview, onPreviewChange]);

  useEffect(() => {
    // Capacitor shell: sharp stills via Camera plugin (not saved to gallery).
    // Web Safari: keep in-app getUserMedia (input capture stays off).
    setUseCapacitorCamera(isCapacitorNativeApp());
    setUseNativeCapture(
      resolveUseNativeCapture(
        forceInAppCamera,
        documentLayout,
        prefersNativeCameraCapture(),
      ),
    );
    setPlatformReady(true);
  }, [documentLayout, forceInAppCamera]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream || !active) return;

    video.srcObject = stream;
    void video.play().catch(() => {
      setError(t("camera.unavailable"));
      stopCamera();
    });
  }, [active, stopCamera, t]);

  const startCamera = useCallback(async () => {
    if (starting || active) return;

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError(t("scanner.insecureContext"));
      return;
    }

    setStarting(true);
    setError("");

    try {
      stopCamera();
      const media = await openCameraStream();
      streamRef.current = media;
      setActive(true);
    } catch (caught) {
      setError(t(cameraErrorKey(caught)));
    } finally {
      setStarting(false);
    }
  }, [active, starting, stopCamera, t]);

  useEffect(() => {
    if (!autoStart || !platformReady || autoStartedRef.current) return;
    autoStartedRef.current = true;
    if (useCapacitorCamera) return;
    if (useNativeCapture && !forceInAppCamera) return;
    void startCamera();
  }, [
    autoStart,
    forceInAppCamera,
    platformReady,
    startCamera,
    useCapacitorCamera,
    useNativeCapture,
  ]);

  async function applyCapturedStill(dataUrl: string) {
    if (confirmMode === "instant") {
      stopCamera();
      onCapture(dataUrl);
      return;
    }
    // Document flow: keep the MediaStream alive so Retake / Back does not call
    // getUserMedia again (iOS otherwise re-prompts or flashes permission UI).
    if (!documentLayout) {
      stopCamera();
    }
    setPreview(dataUrl);
  }

  async function takeCapacitorPhoto() {
    if (capturing) return;
    setCapturing(true);
    setError("");
    try {
      const dataUrl = await captureCapacitorStill();
      await applyCapturedStill(dataUrl);
    } catch {
      setError(t("camera.unavailable"));
    } finally {
      setCapturing(false);
    }
  }

  async function takePhoto() {
    if (useCapacitorCamera) {
      await takeCapacitorPhoto();
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const stream = streamRef.current;
    if (!video || !canvas || !stream || capturing) return;

    setCapturing(true);
    setError("");
    try {
      const dataUrl = await captureHighQualityStill(stream, video, canvas);
      await applyCapturedStill(dataUrl);
    } catch {
      setError(t("camera.unavailable"));
    } finally {
      setCapturing(false);
    }
  }

  async function onImageFileSelected(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    if (files.length === 0) return;

    for (const file of files) {
      if (!isAcceptedImageFile(file)) {
        setError(t("errors.invalidFileFormat"));
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setError(t("errors.fileTooLarge"));
        return;
      }
    }

    setError("");
    try {
      if (files.length > 1 && onMultipleCapture) {
        const pages = await Promise.all(
          files.map(async (file) => ({
            dataUrl: ensureDataUrlMime(
              await readFileAsDataUrl(file),
              file.name,
            ),
            name: file.name?.trim() || "",
          })),
        );
        stopCamera();
        onMultipleCapture(pages);
        return;
      }
      const dataUrl = ensureDataUrlMime(
        await readFileAsDataUrl(files[0]),
        files[0].name,
      );
      stopCamera();
      if (confirmMode === "instant") {
        onCapture(dataUrl);
        return;
      }
      setPreview(dataUrl);
    } catch {
      setError(t("errors.uploadFailed"));
    }
  }

  /** PDF / Excel / CSV — skip still preview; hand off straight to OCR. */
  async function onDocumentFileSelected(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    if (files.length === 0) return;

    for (const file of files) {
      if (!isAcceptedDocumentFile(file)) {
        setError(t("errors.invalidDocumentFormat"));
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setError(t("errors.fileTooLarge"));
        return;
      }
    }

    setError("");
    try {
      if (files.length > 1 && onMultipleCapture) {
        const pages = await Promise.all(
          files.map(async (file) => ({
            dataUrl: ensureDataUrlMime(
              await readFileAsDataUrl(file),
              file.name,
            ),
            name: file.name?.trim() || "",
          })),
        );
        stopCamera();
        onMultipleCapture(pages);
        return;
      }
      const dataUrl = ensureDataUrlMime(
        await readFileAsDataUrl(files[0]),
        files[0].name,
      );
      stopCamera();
      onCapture(dataUrl);
    } catch {
      setError(t("errors.uploadFailed"));
    }
  }

  async function uploadAndContinue() {
    if (!preview || submitting) return;
    // Leaving the camera step — release the stream now.
    setSubmitting(true);
    stopCamera();
    onCapture(preview);
  }

  function streamIsLive(): boolean {
    return Boolean(
      streamRef.current
        ?.getVideoTracks()
        .some((track) => track.readyState === "live"),
    );
  }

  function retakePhoto() {
    setPreview(null);
    setError("");
    if (useCapacitorCamera) return;
    if (useNativeCapture && !forceInAppCamera) return;
    // Reuse the open stream when possible (document retake on iPhone).
    if (streamIsLive()) {
      setActive(true);
      // Video unmounts while preview is shown — reattach after it remounts.
      window.requestAnimationFrame(() => {
        const video = videoRef.current;
        const stream = streamRef.current;
        if (!video || !stream) return;
        video.srcObject = stream;
        void video.play().catch(() => {
          setError(t("camera.unavailable"));
          stopCamera();
        });
      });
      return;
    }
    void startCamera();
  }

  function handleNewDocument() {
    // Prefer in-place retake so we do not remount and re-request the camera.
    if (preview || streamIsLive()) {
      retakePhoto();
      return;
    }
    if (onNewDocument) {
      onNewDocument();
      return;
    }
    retakePhoto();
  }

  // Keep object-contain so live framing matches the captured still (see = get).
  const previewFrameClass = documentLayout
    ? "pointer-events-none h-full w-full object-contain"
    : compact
      ? "pointer-events-none h-full w-full object-contain"
      : "pointer-events-none max-h-[min(52dvh,24rem)] w-full object-contain";

  // Default: aspect-[3/4] (matches portrait stream, less side letterboxing).
  // Galaxy A53 only: drop aspect + use full-width height — otherwise max-h
  // shrinks width and the preview becomes a tiny window.
  const documentPreviewShellDefault =
    "relative mx-auto flex aspect-[3/4] max-h-[calc(100svh-var(--app-bottom-nav-frame)-env(safe-area-inset-bottom,0px)-7.5rem)] w-full items-center justify-center overflow-hidden rounded-2xl border border-card-border bg-black";
  const documentPreviewShellA53 =
    "relative mx-auto flex h-[calc(100dvh-var(--app-bottom-nav-frame)-env(safe-area-inset-bottom,0px)-8.75rem)] max-h-[calc(100svh-var(--app-bottom-nav-frame)-env(safe-area-inset-bottom,0px)-8.75rem)] min-h-[18rem] w-full items-center justify-center overflow-hidden rounded-2xl border border-card-border bg-black";
  const previewShellClass = documentLayout
    ? a53TallPreview
      ? documentPreviewShellA53
      : documentPreviewShellDefault
    : compact
      ? "relative mx-auto flex h-[min(28dvh,12.5rem)] w-full items-center justify-center overflow-hidden rounded-xl border border-card-border bg-black"
      : "relative mx-auto flex max-h-[min(52dvh,24rem)] w-full items-center justify-center overflow-hidden rounded-xl border border-card-border bg-black";

  const showNativePath =
    !useCapacitorCamera && useNativeCapture && !forceInAppCamera;
  /** Capacitor Camera plugin path (no live preview; shutter opens native camera). */
  const showPluginCameraPath = useCapacitorCamera;
  const productSaveFlow = confirmMode === "save";
  const cancelLabel = keepOldPicture
    ? t("camera.keepOldPicture")
    : t("common.cancel");

  function openUploadPicker() {
    if (documentLayout) {
      setUploadSourceOpen(true);
      return;
    }
    galleryInputRef.current?.click();
  }

  function chooseUploadPicture() {
    setUploadSourceOpen(false);
    galleryInputRef.current?.click();
  }

  function chooseUploadFile() {
    setUploadSourceOpen(false);
    documentFileInputRef.current?.click();
  }

  function triggerCapture() {
    if (showPluginCameraPath) {
      void takeCapacitorPhoto();
      return;
    }
    if (showNativePath && !active) {
      nativeCameraInputRef.current?.click();
      return;
    }
    if (!active) {
      void startCamera();
      return;
    }
    void takePhoto();
  }

  function handlePreviewDoubleTap() {
    if (!captureOnPreviewTap || !active || capturing || preview) return;
    const now = Date.now();
    if (now - lastPreviewTapRef.current < 350) {
      lastPreviewTapRef.current = 0;
      void takePhoto();
      return;
    }
    lastPreviewTapRef.current = now;
  }

  const fileInputs = (allowFileUpload || showNativePath) && (
    <>
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => void onImageFileSelected(event)}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept={DOCUMENT_IMAGE_ACCEPT}
        multiple={allowMultipleFiles}
        className="hidden"
        onChange={(event) => void onImageFileSelected(event)}
      />
      {documentLayout ? (
        <input
          ref={documentFileInputRef}
          type="file"
          accept={DOCUMENT_FILE_ACCEPT}
          multiple={allowMultipleFiles}
          className="hidden"
          onChange={(event) => void onDocumentFileSelected(event)}
        />
      ) : null}
    </>
  );

  function requestLeaveCamera() {
    // Live camera / retake: no still yet — leave immediately (first scan or review retake).
    onCancel?.();
  }

  function requestDiscardPreview() {
    if (documentLayout) {
      setPendingExit("discardPreview");
      return;
    }
    handleNewDocument();
  }

  function confirmPendingExit() {
    setPendingExit(null);
    handleNewDocument();
  }

  const bottomNav =
    "var(--app-bottom-nav-frame) + env(safe-area-inset-bottom, 0px)";
  const documentToolbarPinStyle = {
    bottom: `calc(${bottomNav})`,
  } as const;

  const documentToolbar = documentLayout && !preview && (
    <div
      className={`fixed inset-x-0 z-30 mx-auto grid w-full ${appContentMaxW} grid-cols-[1fr_auto_1fr] items-end gap-2 bg-background/95 px-4 pb-0 pt-0 backdrop-blur-sm supports-[backdrop-filter]:bg-background/90`}
      style={documentToolbarPinStyle}
    >
      <div className="min-w-0 self-end">
        {onCancel ? (
          <CancelButton disabled={capturing} onClick={requestLeaveCamera}>
            {t("common.cancel")}
          </CancelButton>
        ) : null}
      </div>

      <button
        type="button"
        onClick={triggerCapture}
        disabled={starting || capturing}
        className="relative h-28 w-28 shrink-0 self-end text-primary disabled:opacity-50"
        aria-label={
          capturing
            ? t("scanner.starting")
            : active || showNativePath || showPluginCameraPath
              ? t("camera.capture")
              : t("camera.start")
        }
      >
        <CaptureFrameIcon className="absolute inset-0 h-full w-full" />
        {/* Midpoint of the frame arms (y=11..22.5 → 16.75/24). */}
        <FrameCameraIcon className="absolute left-1/2 top-[69.8%] h-11 w-11 -translate-x-1/2 -translate-y-1/2" />
      </button>

      <div className="min-w-0 self-end">
        {allowFileUpload || showNativePath ? (
          <button
            type="button"
            onClick={openUploadPicker}
            disabled={starting || capturing}
            className={appButtonPrimaryFull}
            aria-label={t("camera.upload")}
          >
            <UploadIcon className="size-4 shrink-0" />
            {t("camera.upload")}
          </button>
        ) : null}
      </div>
    </div>
  );

  const documentPreviewToolbar = documentLayout && preview ? (
    <div
      className={`fixed inset-x-0 z-30 mx-auto w-full ${appContentMaxW} bg-background/95 px-4 pb-0 pt-0 backdrop-blur-sm supports-[backdrop-filter]:bg-background/90 ${appFooterButtonGrid}`}
      style={documentToolbarPinStyle}
    >
      <button
        type="button"
        onClick={requestDiscardPreview}
        disabled={submitting}
        className={appButtonCancelFull}
        aria-label={t("common.back")}
      >
        <BackArrowIcon className="size-4 shrink-0" />
        {t("common.back")}
      </button>
      <ForwardButton
        busy={submitting}
        onClick={() => void uploadAndContinue()}
      >
        {submitting ? t("addDocument.processing") : t("common.next")}
      </ForwardButton>
    </div>
  ) : null;
  const exitConfirmCopy =
    pendingExit === "discardPreview"
      ? {
          title: t("addDocument.discardPhotoTitle"),
          message: t("addDocument.discardPhotoMessage"),
          confirm: t("addDocument.discardPhotoConfirm"),
        }
      : null;

  return (
    <div className={`relative space-y-3 ${active && !preview ? "isolate" : ""}`}>
      {error ? <p className="text-sm text-error">{error}</p> : null}

      {!preview ? (
        <>
          {showNativePath && !documentLayout ? (
            <p className="text-xs text-muted">{t("camera.iosNativeHint")}</p>
          ) : null}
          {showPluginCameraPath && !documentLayout ? (
            <p className="text-xs text-muted">{t("camera.nativePluginHint")}</p>
          ) : null}

          {documentLayout ? (
            <div className={previewShellClass}>
              <div
                className={
                  active
                    ? `absolute inset-0${captureOnPreviewTap ? " cursor-pointer" : ""}`
                    : "pointer-events-none absolute inset-0 opacity-0"
                }
                aria-hidden={!active}
                onClick={handlePreviewDoubleTap}
              >
                <video
                  ref={videoRef}
                  className={previewFrameClass}
                  playsInline
                  muted
                  autoPlay
                />
              </div>
              {!active ? (
                <div className="relative z-[1] flex max-w-[16rem] flex-col items-center gap-3 px-6 text-center text-white/85">
                  <FrameCameraIcon className="h-10 w-10 opacity-80" />
                  <p className="text-sm leading-snug">
                    {starting
                      ? t("scanner.starting")
                      : showPluginCameraPath
                        ? t("camera.nativePluginHint")
                        : t("addDocument.frameHint")}
                  </p>
                </div>
              ) : null}
              {showCorners ? (
                <ScannerViewfinderOverlay
                  variant="document"
                />
              ) : null}
            </div>
          ) : (
            <div
              className={
                active
                  ? `${previewShellClass}${
                      captureOnPreviewTap ? " cursor-pointer" : ""
                    }`
                  : "pointer-events-none absolute h-px w-px overflow-hidden opacity-0"
              }
              aria-hidden={!active}
              onClick={handlePreviewDoubleTap}
            >
              <video
                ref={videoRef}
                className={previewFrameClass}
                playsInline
                muted
                autoPlay
              />
              {showCorners ? (
                <ScannerViewfinderOverlay
                  variant="document"
                />
              ) : null}
            </div>
          )}

          {documentLayout ? (
            <>
              {documentToolbar}
              {fileInputs}
            </>
          ) : (
            <div className="flex flex-col gap-2">
              {showPluginCameraPath ? (
                <PrimaryButton
                  onClick={() => void takeCapacitorPhoto()}
                  disabled={capturing || starting}
                  icon={<CameraIcon className="size-4 shrink-0" />}
                >
                  {t("camera.capture")}
                </PrimaryButton>
              ) : showNativePath && !active ? (
                <PrimaryButton
                  onClick={() => nativeCameraInputRef.current?.click()}
                  disabled={starting}
                  icon={<CameraIcon className="size-4 shrink-0" />}
                >
                  {t("camera.capture")}
                </PrimaryButton>
              ) : !active ? (
                autoStart && !error ? (
                  <p className="text-center text-sm text-muted">
                    {t("scanner.starting")}
                  </p>
                ) : (
                  <PrimaryButton
                    onClick={() => void startCamera()}
                    disabled={starting}
                    icon={<CameraIcon className="size-4 shrink-0" />}
                  >
                    {starting ? t("scanner.starting") : t("camera.start")}
                  </PrimaryButton>
                )
              ) : (
                <PrimaryButton
                  onClick={() => void takePhoto()}
                  disabled={capturing || starting}
                  icon={<CameraIcon className="size-4 shrink-0" />}
                >
                  {t("camera.capture")}
                </PrimaryButton>
              )}
              {allowFileUpload || showNativePath || showPluginCameraPath ? (
                <>
                  <SecondaryButton
                    onClick={openUploadPicker}
                    disabled={starting}
                  >
                    {t("camera.upload")}
                  </SecondaryButton>
                  {showNativePath && !active && !forceInAppCamera ? (
                    <SecondaryButton
                      onClick={() => void startCamera()}
                      disabled={starting}
                    >
                      {starting ? t("scanner.starting") : t("camera.startBrowser")}
                    </SecondaryButton>
                  ) : null}
                  {fileInputs}
                </>
              ) : null}
              {onCancel ? (
                <CancelButton onClick={onCancel}>{cancelLabel}</CancelButton>
              ) : null}
            </div>
          )}
        </>
      ) : documentLayout ? (
        <>
          <div className={previewShellClass}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt={t("camera.productPhoto")}
              className="h-full w-full object-contain"
            />
          </div>
          {documentPreviewToolbar}
        </>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt={t("camera.productPhoto")}
            className={
              compact
                ? "mx-auto max-h-[min(28dvh,12.5rem)] w-full rounded-xl border border-card-border bg-black object-contain"
                : "mx-auto max-h-[min(52dvh,24rem)] w-full rounded-xl border border-card-border bg-black object-contain"
            }
          />
          <div className="flex flex-col gap-2">
            {productSaveFlow ? (
              <ConfirmButton
                busy={submitting}
                onClick={() => void uploadAndContinue()}
              >
                {t("camera.savePhoto")}
              </ConfirmButton>
            ) : (
              <ForwardButton
                busy={submitting}
                onClick={() => void uploadAndContinue()}
              >
                {t("common.next")}
              </ForwardButton>
            )}
            <SecondaryButton
              onClick={retakePhoto}
              disabled={submitting}
              icon={<CameraIcon className="size-4 shrink-0" />}
            >
              {productSaveFlow ? t("camera.retakePhoto") : t("camera.newPhoto")}
            </SecondaryButton>
            {productSaveFlow && onCancel ? (
              <CancelButton onClick={onCancel}>{cancelLabel}</CancelButton>
            ) : null}
            {!productSaveFlow && (allowFileUpload || showNativePath) ? (
              <>
                {showNativePath ? (
                  <SecondaryButton onClick={() => nativeCameraInputRef.current?.click()}>
                    {t("camera.capture")}
                  </SecondaryButton>
                ) : null}
                <SecondaryButton onClick={openUploadPicker}>
                  {t("camera.upload")}
                </SecondaryButton>
                {fileInputs}
              </>
            ) : null}
            {!productSaveFlow && onCancel ? (
              <CancelButton onClick={onCancel}>{cancelLabel}</CancelButton>
            ) : null}
          </div>
        </>
      )}

      <canvas ref={canvasRef} className="hidden" />

      {exitConfirmCopy ? (
        <div
          className="fixed inset-x-0 z-[70] flex items-center justify-center bg-black/60 px-5"
          style={{
            top: offsetTop,
            bottom: `calc(${bottomNav} + ${keyboardInset}px)`,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="camera-exit-confirm-title"
          onClick={() => setPendingExit(null)}
        >
          <div
            className="w-full max-w-[22rem] rounded-2xl border border-card-border bg-background px-5 pb-5 pt-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/icon-192.png?v=10"
                alt=""
                width={112}
                height={112}
                className="size-28 object-contain"
                decoding="async"
              />
            </div>
            <h2
              id="camera-exit-confirm-title"
              className="mt-4 text-center text-[1.35rem] font-semibold leading-tight text-foreground"
            >
              {exitConfirmCopy.title}
            </h2>
            <p className="mt-3 text-center text-[0.95rem] leading-relaxed text-muted">
              {exitConfirmCopy.message}
            </p>
            <div className={`mt-6 ${appFooterButtonGrid}`}>
              <CancelButton onClick={() => setPendingExit(null)}>
                {t("app.startOverStay")}
              </CancelButton>
              <button
                type="button"
                className={appButtonDangerFull}
                onClick={confirmPendingExit}
              >
                {exitConfirmCopy.confirm}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {uploadSourceOpen ? (
        <div
          className="fixed inset-x-0 z-[70] flex items-center justify-center bg-black/60 px-5"
          style={{
            top: offsetTop,
            bottom: `calc(${bottomNav} + ${keyboardInset}px)`,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="camera-upload-source-title"
          onClick={() => setUploadSourceOpen(false)}
        >
          <div
            className="w-full max-w-[22rem] rounded-2xl border border-card-border bg-background px-5 pb-5 pt-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="camera-upload-source-title"
              className="text-center text-[1.35rem] font-semibold leading-tight text-foreground"
            >
              {t("camera.uploadSourceTitle")}
            </h2>
            <p className="mt-3 text-center text-sm leading-relaxed text-muted">
              {t("camera.uploadSourceHint")}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                className={appButtonPrimaryFull}
                onClick={chooseUploadPicture}
              >
                {t("camera.uploadPicture")}
              </button>
              <button
                type="button"
                className={appButtonNeutralFull}
                onClick={chooseUploadFile}
              >
                {t("camera.uploadFile")}
              </button>
              <CancelButton onClick={() => setUploadSourceOpen(false)}>
                {t("common.cancel")}
              </CancelButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

async function uploadImage(dataUrl: string): Promise<string> {
  const { prepareProductPhoto } = await import("@/lib/product-photo");
  const prepared = await prepareProductPhoto(dataUrl);
  const blob = await fetch(prepared).then((response) => response.blob());
  const form = new FormData();
  form.append("file", blob, "photo.jpg");

  const response = await fetch("/api/upload", {
    method: "POST",
    credentials: "same-origin",
    body: form,
  });
  const data = (await response.json().catch(() => null)) as {
    path?: string;
    error?: string;
  } | null;
  if (!response.ok) {
    throw new Error(
      typeof data?.error === "string" && data.error
        ? data.error
        : "Upload failed",
    );
  }
  if (typeof data?.path !== "string" || !data.path) {
    throw new Error("Upload failed");
  }
  return data.path;
}

export {
  assessDocumentPhotoQuality,
  prepareDocumentImage,
} from "@/lib/document-image";
export { uploadImage };
