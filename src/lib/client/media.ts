"use client";

import { MAX_IMAGE_DIMENSION } from "@/lib/shared/constants";
import { apiFetch } from "@/lib/client/api";

export interface ProcessedImage {
  dataUrl: string;
  width: number;
  height: number;
  blurDataUrl: string;
  mime: string;
  bytes: number;
}

export interface UploadedMedia {
  id: string;
  url: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  blurDataUrl: string | null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That file could not be read as an image."));
    image.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("That file could not be read."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export async function processImage(
  file: File,
  options?: { maxDim?: number; quality?: number }
): Promise<ProcessedImage> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a JPEG, PNG, or WebP image.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Upload a JPEG, PNG, or WebP image. Other formats are not supported.");
  }
  if (file.size > 25 * 1024 * 1024) throw new Error("That image is larger than 25 MB. Choose a smaller file.");
  const maxDim = options?.maxDim ?? MAX_IMAGE_DIMENSION;
  const quality = options?.quality ?? 0.86;
  const original = await readFileAsDataUrl(file);
  const image = await loadImage(original);
  const scale = Math.min(1, maxDim / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot prepare images for upload.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);

  let dataUrl = canvas.toDataURL("image/webp", quality);
  let mime = "image/webp";
  if (!dataUrl.startsWith("data:image/webp")) {
    dataUrl = canvas.toDataURL("image/jpeg", quality);
    mime = "image/jpeg";
  }

  const blurCanvas = document.createElement("canvas");
  blurCanvas.width = 20;
  blurCanvas.height = 20;
  const blurCtx = blurCanvas.getContext("2d");
  let blurDataUrl = "";
  if (blurCtx) {
    blurCtx.drawImage(image, 0, 0, 20, 20);
    blurDataUrl = blurCanvas.toDataURL("image/jpeg", 0.45);
  }

  const comma = dataUrl.indexOf(",");
  const bytes = Math.ceil(((dataUrl.length - comma - 1) * 3) / 4);
  if (bytes > 3 * 1024 * 1024) {
    throw new Error("The compressed image is still larger than 3 MB. Choose a smaller or simpler image.");
  }
  return { dataUrl, width, height, blurDataUrl, mime, bytes };
}

export async function uploadProcessedImage(image: ProcessedImage): Promise<UploadedMedia> {
  return apiFetch<UploadedMedia>("/api/media", {
    method: "POST",
    body: JSON.stringify({
      dataUrl: image.dataUrl,
      width: image.width,
      height: image.height,
      blurDataUrl: image.blurDataUrl,
    }),
  });
}

export async function processAndUploadImage(file: File): Promise<UploadedMedia> {
  const processed = await processImage(file);
  return uploadProcessedImage(processed);
}

export function validateAnimationUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Enter a direct link to the media file.";
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "The media link must use http or https.";
    if (url.protocol === "http:" && typeof window !== "undefined" && window.location.protocol === "https:") {
      return "Use an https link so the media loads securely on this page.";
    }
    return null;
  } catch {
    return "Enter a complete URL that points directly to the media file.";
  }
}
