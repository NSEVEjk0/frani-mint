import {
  GENERATIVE_PALETTES,
  GENERATIVE_STYLES,
  type GenerativePaletteId,
  type GenerativeStyle,
} from "@/lib/shared/constants";

/** Deterministic 32-bit integer hash (FNV-1a) for names, seeds, and trait names. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Mulberry32 PRNG. The same seed always produces the same visual decisions. */
export function prng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeArtSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 1;
  return Math.abs(Math.floor(seed)) % 2_147_483_647 || 1;
}

export function isGenerativeStyle(value: string): value is GenerativeStyle {
  return GENERATIVE_STYLES.some((style) => style.id === value);
}

export function isGenerativePalette(value: string): value is GenerativePaletteId {
  return GENERATIVE_PALETTES.some((palette) => palette.id === value);
}

/** RGB triplets used for palette-reactive card glow and accent details. */
export const PALETTE_ACCENTS: Record<string, { accent: string; accent2: string }> = {
  champagne: { accent: "224 203 164", accent2: "184 147 92" },
  ember: { accent: "238 162 122", accent2: "184 92 74" },
  tide: { accent: "116 196 189", accent2: "60 132 142" },
  moss: { accent: "172 188 128", accent2: "104 128 88" },
  dusk: { accent: "196 164 224", accent2: "140 108 184" },
  mono: { accent: "218 211 198", accent2: "150 144 132" },
};

export function paletteAccent(id?: string | null): { accent: string; accent2: string } {
  return PALETTE_ACCENTS[id ?? ""] ?? PALETTE_ACCENTS.champagne;
}

export function paletteColors(id: string): readonly string[] {
  return (GENERATIVE_PALETTES.find((p) => p.id === id) ?? GENERATIVE_PALETTES[0]).colors;
}

export function styleLabel(id: string): string {
  return GENERATIVE_STYLES.find((s) => s.id === id)?.label ?? "Meridian";
}

export function paletteLabel(id: string): string {
  return GENERATIVE_PALETTES.find((p) => p.id === id)?.label ?? "Champagne";
}

export interface GenerativeTrait {
  traitType: string;
  value: string;
}

const DEFINITIONS = ["Still", "Orbit", "Vesper", "Gather", "Reverie", "Cinder", "Threshold", "Aurora"];
const DENSITIES = ["Quiet", "Balanced", "Layered", "Dense"];
const ALIGNMENTS = ["Centered", "Offset", "Diagonal", "Eccentric"];
const TEMPOS = ["Calm", "Steady", "Urgent", "Floating"];

export function deriveGenerativeTraits(
  style: string,
  palette: string,
  seed: number,
  editionNumber = 1
): GenerativeTrait[] {
  const normalizedSeed = normalizeArtSeed(seed);
  const rand = prng(normalizedSeed ^ hashString(`${style}:${palette}`));
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length) % items.length];
  const traits: GenerativeTrait[] = [
    { traitType: "Style", value: styleLabel(style) },
    { traitType: "Palette", value: paletteLabel(palette) },
    { traitType: "Formation", value: pick(DEFINITIONS) },
    { traitType: "Density", value: pick(DENSITIES) },
    { traitType: "Alignment", value: pick(ALIGNMENTS) },
    { traitType: "Tempo", value: pick(TEMPOS) },
  ];
  if (editionNumber > 0) {
    traits.push({ traitType: "Seed", value: String(normalizedSeed) });
  }
  return traits;
}

export function generativeMediaHash(style: string, palette: string, seed: number): string {
  return `generative:v1:${style}:${palette}:${normalizeArtSeed(seed)}`;
}

export interface ArtSpec {
  seed: number;
  style: GenerativeStyle;
  palette: GenerativePaletteId;
  colors: readonly string[];
}

export function artSpec(input: {
  seed?: number | null;
  style?: string | null;
  palette?: string | null;
}): ArtSpec {
  const style = input.style && isGenerativeStyle(input.style) ? input.style : "meridian";
  const palette = input.palette && isGenerativePalette(input.palette) ? input.palette : "champagne";
  return {
    seed: normalizeArtSeed(input.seed ?? 1),
    style,
    palette,
    colors: paletteColors(palette),
  };
}
