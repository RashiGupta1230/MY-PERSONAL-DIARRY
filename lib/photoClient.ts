"use client";

import imageCompression from "browser-image-compression";
import exifr from "exifr";

export interface PreparedPhoto {
  file: File;
  takenAt: string | null;
  width: number;
  height: number;
  previewUrl: string;
}

async function readImageDimensions(
  file: Blob
): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      const dims = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return dims;
    } catch {
      // Fallback to Image element
    }
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth || 800, height: img.naturalHeight || 600 });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({ width: 800, height: 600 });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

export async function preparePhotoForUpload(rawFile: File): Promise<PreparedPhoto> {
  let takenAt: string | null = null;
  try {
    const exifData = (await exifr.parse(rawFile, [
      "DateTimeOriginal",
      "CreateDate",
    ])) as { DateTimeOriginal?: Date; CreateDate?: Date } | undefined;
    const rawDate = exifData?.DateTimeOriginal ?? exifData?.CreateDate;
    if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
      takenAt = rawDate.toISOString();
    }
  } catch {
    // Non-EXIF images (PNG, screenshots, pasted blobs) simply have null takenAt
  }

  const file: File = await imageCompression(rawFile, {
    maxSizeMB: 0.9,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
  });

  const { width, height } = await readImageDimensions(file);
  const previewUrl = URL.createObjectURL(file);

  return { file, takenAt, width, height, previewUrl };
}
