/**
 * Browser helper for the OpenRouter-backed image generator.
 * One request returns the final compressed image; there is no external queue to poll.
 */

export interface GeneratedImage {
  image: string;
  model: string;
  quality: string;
  costUsd: number;
}

export async function generateImage(prompt: string, signal?: AbortSignal): Promise<GeneratedImage> {
  const res = await fetch("/api/image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
    signal,
  });
  const data = (await res.json().catch(() => ({}))) as Partial<GeneratedImage> & { error?: string };
  if (!res.ok || !data.image) {
    throw new Error(data.error || "The image could not be generated right now. Please try again.");
  }
  return {
    image: data.image,
    model: data.model || "openai/gpt-image-2",
    quality: data.quality || "low",
    costUsd: typeof data.costUsd === "number" ? data.costUsd : 0,
  };
}
