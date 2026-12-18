import { Capacitor } from "@capacitor/core";

/** True only inside the Capacitor iOS/Android WebView (not Safari/Chrome). */
export function isCapacitorNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Full-resolution still via the Capacitor Camera plugin.
 * Never writes to the device gallery unless saveToGallery is flipped on.
 */
export async function captureCapacitorStill(): Promise<string> {
  const { Camera, CameraResultType, CameraSource } = await import(
    "@capacitor/camera"
  );
  const photo = await Camera.getPhoto({
    quality: 97,
    allowEditing: false,
    resultType: CameraResultType.DataUrl,
    source: CameraSource.Camera,
    saveToGallery: false,
    correctOrientation: true,
  });
  if (!photo.dataUrl) {
    throw new Error("CAMERA_UNAVAILABLE");
  }
  return photo.dataUrl;
}
