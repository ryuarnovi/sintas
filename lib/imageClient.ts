/**
 * @file Client Image Compression & Perceptual Hash - Compresses in-app camera photos (<=1280px WebP/JPEG) and computes a 64-bit dHash.
 */

"use client";

import { MAX_LOT_PHOTO_BYTES, MAX_LOT_PHOTO_WIDTH_PX } from "@/constants/ai";

export interface ProcessedCapturePhoto {
  readonly file: File;
  readonly previewUrl: string;
  readonly perceptualHash: string;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly sizeBytes: number;
  readonly mimeType: "image/webp" | "image/jpeg";
}

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Gagal membaca berkas foto."));
    };
    img.src = objectUrl;
  });
}

// Menghitung 64-bit difference hash (dHash) pada kanvas 9x8 grayscale untuk mendeteksi foto duplikat.
function computeDHashHex(img: HTMLImageElement): string {
  const hashCanvas = document.createElement("canvas");
  hashCanvas.width = 9;
  hashCanvas.height = 8;
  const ctx = hashCanvas.getContext("2d");
  if (!ctx) {
    return "0".repeat(16);
  }

  ctx.drawImage(img, 0, 0, 9, 8);
  const { data } = ctx.getImageData(0, 0, 9, 8);

  let bits = "";
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const leftIdx = (row * 9 + col) * 4;
      const rightIdx = (row * 9 + col + 1) * 4;
      const leftGray = data[leftIdx] * 0.299 + data[leftIdx + 1] * 0.587 + data[leftIdx + 2] * 0.114;
      const rightGray =
        data[rightIdx] * 0.299 + data[rightIdx + 1] * 0.587 + data[rightIdx + 2] * 0.114;
      bits += leftGray > rightGray ? "1" : "0";
    }
  }

  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: "image/webp" | "image/jpeg",
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function processCameraPhoto(rawFile: File): Promise<ProcessedCapturePhoto> {
  const img = await loadHtmlImage(rawFile);
  const scale = Math.min(1, MAX_LOT_PHOTO_WIDTH_PX / Math.max(img.width, img.height));
  const widthPx = Math.max(1, Math.round(img.width * scale));
  const heightPx = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung pemrosesan kanvas foto.");
  }

  ctx.drawImage(img, 0, 0, widthPx, heightPx);
  const perceptualHash = computeDHashHex(img);

  let mimeType: "image/webp" | "image/jpeg" = "image/webp";
  let blob = await canvasToBlob(canvas, "image/webp", 0.82);

  if (!blob || blob.type !== "image/webp") {
    mimeType = "image/jpeg";
    blob = await canvasToBlob(canvas, "image/jpeg", 0.82);
  }

  if (blob && blob.size > MAX_LOT_PHOTO_BYTES) {
    const smaller = await canvasToBlob(canvas, mimeType, 0.65);
    if (smaller) {
      blob = smaller;
    }
  }

  if (!blob) {
    throw new Error("Gagal mengompresi foto panen.");
  }

  const extension = mimeType === "image/webp" ? "webp" : "jpg";
  const compressedFile = new File([blob], `panen-${Date.now()}.${extension}`, {
    type: mimeType,
  });

  return {
    file: compressedFile,
    previewUrl: URL.createObjectURL(compressedFile),
    perceptualHash,
    widthPx,
    heightPx,
    sizeBytes: compressedFile.size,
    mimeType,
  };
}
