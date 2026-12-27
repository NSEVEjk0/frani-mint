"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { CollectionCard as CollectionCardData, NftCardData, Trait } from "@/lib/shared/types";
import {
  GENERATIVE_PALETTES,
  GENERATIVE_STYLES,
  MAX_EDITION_SIZE,
  MAX_TRAITS,
  type GenerativePaletteId,
  type GenerativeStyle,
} from "@/lib/shared/constants";
import { apiFetch } from "@/lib/client/api";
import { processAndUploadImage, processImage, uploadProcessedImage, validateAnimationUrl, type ProcessedImage, type UploadedMedia } from "@/lib/client/media";
import { HORDE_MODELS, submitHorde, waitForHorde } from "@/lib/aihorde";
import { useWallet } from "@/components/providers/wallet-provider";
import { GenerativeArt } from "@/components/generative-art";
import { NftMedia } from "@/components/nft-media";
import { NftCard } from "@/components/nft-card";
import { Avatar } from "@/components/avatar";
import { CollectionEditorDialog } from "@/components/collection-editor-dialog";
import { ListingDialog } from "@/components/listing-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type ArtSource = "generative" | "upload" | "ai" | "video" | "audio";
type Step = 0 | 1 | 2 | 3;

const STEPS = [
  { key: "collection", label: "Collection", note: "Where the work lives." },
  { key: "artwork", label: "Artwork", note: "Upload, generate, or link media." },
  { key: "details", label: "Details", note: "Title, traits, and edition." },
  { key: "review", label: "Publish", note: "Sign and mint on Unicity." },
] as const;

function randomSeed(): number {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return (arr[0] % 2_147_483_646) + 1;
  }
  return Math.floor(Math.random() * 2_000_000_000) + 1;
}

function mediaTypeFor(source: ArtSource): "generative" | "image" | "ai" | "video" | "audio" {
  if (source === "upload") return "image";
  return source;
}

async function dataUrlToFile(dataUrl: string, name: string): Promise<File> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], name, { type: blob.type || "image/jpeg" });
}

export function CreateClient({ initialCollectionId }: { initialCollectionId?: string }) {
  const router = useRouter();
  const { wallet, account, ready, ensureAuth, signMessage, openConnect } = useWallet();
  const [step, setStep] = useState<Step>(0);
  const [collectionId, setCollectionId] = useState(initialCollectionId ?? "");
  const [collectionDialogOpen, setCollectionDialogOpen] = useState(false);
  const [source, setSource] = useState<ArtSource>("generative");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editionSize, setEditionSize] = useState(1);

  // generative
  const [seed, setSeed] = useState(1);
  const [style, setStyle] = useState<GenerativeStyle>("meridian");
  const [palette, setPalette] = useState<GenerativePaletteId>("champagne");

  // upload / ai
  const [processed, setProcessed] = useState<ProcessedImage | null>(null);
  const [media, setMedia] = useState<UploadedMedia | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiModel, setAiModel] = useState<string>(HORDE_MODELS[0]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState("");

  // video / audio
  const [animationUrl, setAnimationUrl] = useState("");
  const [posterMedia, setPosterMedia] = useState<UploadedMedia | null>(null);
  const [posterUploading, setPosterUploading] = useState(false);

  // traits
  const [traits, setTraits] = useState<Array<{ id: string; traitType: string; value: string }>>([]);

  const [publishing, setPublishing] = useState(false);
  const [publishStage, setPublishStage] = useState("");
  const [publishProgress, setPublishProgress] = useState(0);
  const [error, setError] = useState("");
  const [minted, setMinted] = useState<NftCardData[] | null>(null);
  const [listNft, setListNft] = useState<NftCardData | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const posterRef = useRef<HTMLInputElement | null>(null);
  const aiRunRef = useRef(0);

  const connected = wallet?.status === "connected";
  const locked = wallet?.status === "locked";
  const needsReconnect = wallet?.status === "needs_reconnect";

  const { data: collectionData, isLoading: collectionsLoading, error: collectionsError, mutate: mutateCollections } = useSWR<{ collections: CollectionCardData[] }>(
    connected && wallet?.chainPubkey ? `/api/collections?creator=${wallet.chainPubkey}` : null,
    (url: string) => apiFetch(url),
    { revalidateOnFocus: true }
  );
  const collections = collectionData?.collections ?? [];
  const selectedCollection = collections.find((c) => c.id === collectionId) ?? null;

  useEffect(() => {
    setSeed(randomSeed());
  }, []);

  useEffect(() => {
    if (initialCollectionId) setCollectionId(initialCollectionId);
  }, [initialCollectionId]);

  useEffect(() => {
    if (!collectionId && collections.length > 0 && !initialCollectionId) {
      setCollectionId(collections[0].id);
    }
  }, [collections, collectionId, initialCollectionId]);

  const cleanTraits = useMemo<Trait[]>(
    () =>
      traits
        .filter((t) => t.traitType.trim() && t.value.trim())
        .map((t) => ({ traitType: t.traitType.trim(), value: t.value.trim() })),
    [traits]
  );

  const previewMedia = useMemo(() => {
    if (source === "generative") {
      return { kind: "generative" as const };
    }
    return { kind: "media" as const };
  }, [source]);

  const artworkReady = (() => {
    if (source === "generative") return Boolean(seed && style && palette);
    if (source === "upload" || source === "ai") return Boolean(media);
    return Boolean(animationUrl.trim() && !validateAnimationUrl(animationUrl));
  })();

  const stepValid = (() => {
    if (step === 0) return Boolean(selectedCollection);
    if (step === 1) return artworkReady;
    if (step === 2) return name.trim().length > 0 && editionSize >= 1 && editionSize <= MAX_EDITION_SIZE;
    return true;
  })();

  function cancelAiRun() {
    aiRunRef.current += 1;
    setAiBusy(false);
    setAiStatus("");
  }

  function chooseSource(next: ArtSource) {
    if (aiBusy) cancelAiRun();
    if (next !== source && (next === "upload" || next === "ai")) {
      setProcessed(null);
      setMedia(null);
    }
    setSource(next);
    setError("");
  }

  function goTo(next: Step) {
    setError("");
    setStep(next);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleContinue() {
    if (!stepValid) {
      setError(
        step === 0
          ? "Choose a collection or create a new one to continue."
          : step === 1
            ? source === "video" || source === "audio"
              ? "Add a valid direct link to the media file before continuing."
              : "Upload or generate an image before continuing."
            : "Give the work a title before continuing."
      );
      return;
    }
    setError("");
    goTo((step + 1) as Step);
  }

  async function handleUploadFile(file: File | undefined | null) {
    if (!file) return;
    if (aiBusy) cancelAiRun();
    setError("");
    setUploading(true);
    try {
      const image = await processImage(file);
      setProcessed(image);
      const uploaded = await uploadProcessedImage(image);
      setMedia(uploaded);
      setSource("upload");
      toast.success("Artwork ready.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The image could not be prepared.");
      setProcessed(null);
      setMedia(null);
    } finally {
      setUploading(false);
    }
  }

  async function handlePosterFile(file: File | undefined | null) {
    if (!file) return;
    setError("");
    setPosterUploading(true);
    try {
      const uploaded = await processAndUploadImage(file);
      setPosterMedia(uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The poster image could not be uploaded.");
    } finally {
      setPosterUploading(false);
    }
  }

  async function handleAiGenerate() {
    if (!aiPrompt.trim()) {
      setError("Describe the image you want to create.");
      return;
    }
    setError("");
    const run = ++aiRunRef.current;
    setAiBusy(true);
    setAiStatus("Queuing your request with AI Horde…");
    try {
      const { id } = await submitHorde(aiPrompt.trim(), aiModel);
      if (run !== aiRunRef.current) return;
      const dataUrl = await waitForHorde(id, (status) => {
        if (run !== aiRunRef.current) return;
        if (status.queue != null && status.queue > 0) setAiStatus(`Waiting in the Horde queue — position ${status.queue + 1}.`);
        else if (status.processing) setAiStatus("A worker is painting your image now.");
        else setAiStatus("Preparing your image…");
      });
      if (run !== aiRunRef.current) return;
      setAiStatus("Optimizing and storing the image…");
      const file = await dataUrlToFile(dataUrl, "ai-artwork.jpg");
      const image = await processImage(file);
      const uploaded = await uploadProcessedImage(image);
      if (run !== aiRunRef.current) return;
      setProcessed(image);
      setMedia(uploaded);
      setSource("ai");
      toast.success("AI image created and ready to mint.");
    } catch (err) {
      if (run !== aiRunRef.current) return;
      setError(err instanceof Error ? err.message : "The AI generation could not be completed.");
    } finally {
      if (run === aiRunRef.current) {
        setAiBusy(false);
        setAiStatus("");
      }
    }
  }

  function addTrait() {
    if (traits.length >= MAX_TRAITS) return;
    setTraits((prev) => [...prev, { id: `t_${Date.now().toString(36)}_${prev.length}`, traitType: "", value: "" }]);
  }

  function updateTrait(id: string, patch: Partial<{ traitType: string; value: string }>) {
    setTraits((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  function removeTrait(id: string) {
    setTraits((prev) => prev.filter((t) => t.id !== id));
  }

  async function handlePublish() {
    if (!selectedCollection || publishing) return;
    setError("");
    setPublishing(true);
    setPublishProgress(8);
    setPublishStage("Preparing your creation manifest…");
    try {
      await ensureAuth();
      setPublishProgress(24);
      const payload = {
        collectionId: selectedCollection.id,
        name: name.trim(),
        description: description.trim(),
        editionSize,
        mediaType: mediaTypeFor(source),
        mediaId: source === "upload" || source === "ai" ? media?.id ?? null : null,
        animationUrl: source === "video" || source === "audio" ? animationUrl.trim() : null,
        posterMediaId: source === "video" || source === "audio" ? posterMedia?.id ?? null : null,
        artSeed: source === "generative" ? seed : null,
        artStyle: source === "generative" ? style : null,
        artPalette: source === "generative" ? palette : null,
        traits: cleanTraits,
      };
      const draft = await apiFetch<{ draftId: string; message: string }>("/api/nfts/prepare", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setPublishProgress(48);
      setPublishStage("Signing the creator manifest with your wallet…");
      const signature = await signMessage(draft.message);
      setPublishProgress(68);
      setPublishStage("Countersigning and writing to the registry…");
      const result = await apiFetch<{ nfts: NftCardData[]; collectionSlug: string }>("/api/nfts", {
        method: "POST",
        body: JSON.stringify({ draftId: draft.draftId, signature }),
      });
      setPublishProgress(100);
      setPublishStage("Published.");
      setMinted(result.nfts);
      toast.success(
        result.nfts.length > 1
          ? `${result.nfts.length} works minted and signed.`
          : `${result.nfts[0]?.name ?? "Your work"} is now on Frani Mint.`
      );
      void mutateCollections();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The work could not be published.");
    } finally {
      setPublishing(false);
    }
  }

  function resetWizard() {
    setMinted(null);
    setStep(0);
    setName("");
    setDescription("");
    setEditionSize(1);
    setTraits([]);
    setProcessed(null);
    setMedia(null);
    setAiPrompt("");
    setAnimationUrl("");
    setPosterMedia(null);
    setSource("generative");
    setSeed(randomSeed());
    setError("");
    setPublishProgress(0);
    setListNft(null);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-5 py-20 text-center sm:px-8">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
        <p className="mt-4 text-sm text-muted-foreground">Preparing your studio…</p>
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border border-primary/25 bg-primary/[0.08] text-primary">
          <Sparkles className="h-7 w-7" />
        </div>
        <p className="eyebrow mt-7">Start creating</p>
        <h1 className="display mt-3 text-4xl text-foreground sm:text-5xl">Every work begins with a wallet.</h1>
        <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
          Connect or create a Unicity wallet to sign your manifest, publish collections, and receive UCT when your work
          sells. Your keys stay in your own custody from the first signature onward.
        </p>
        <Button className="mt-8 h-12 gap-2 px-7" onClick={() => openConnect("choose")}>
          Connect wallet <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  if (needsReconnect) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <p className="eyebrow">Wallet connection</p>
        <h1 className="display mt-3 text-4xl text-foreground">Reconnect to publish.</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
          Your Unicity wallet connection needs to be refreshed before it can sign a creation manifest.
        </p>
        <Button className="mt-7 gap-2" onClick={() => openConnect("choose")}>Reconnect wallet</Button>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <p className="eyebrow">Wallet locked</p>
        <h1 className="display mt-3 text-4xl text-foreground">Unlock to sign your work.</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
          Publishing requires a creator signature. Unlock the wallet on this device to continue.
        </p>
        <Button className="mt-7 gap-2" onClick={() => openConnect("unlock")}>Unlock wallet</Button>
      </div>
    );
  }

  if (minted) {
    const first = minted[0];
    return (
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="surface-elevated overflow-hidden rounded-[2rem]">
          <div className="border-b border-border/60 bg-[radial-gradient(ellipse_at_top,rgba(213,193,154,0.14),transparent_65%)] px-6 py-12 text-center sm:px-12">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-primary/35 bg-primary/15 text-primary">
              <Check className="h-6 w-6" />
            </div>
            <p className="eyebrow mt-5">Signed and published</p>
            <h1 className="display mt-3 text-4xl text-foreground sm:text-5xl">
              {minted.length > 1 ? `${minted.length} works are now on Unicity.` : `${first.name} is now on Unicity.`}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
              The creator manifest is signed, the metadata digest is recorded, and the registry has countersigned your
              mint. The work sits in your collection with a complete provenance record from this moment forward.
            </p>
          </div>
          <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_1fr]">
            <div>
              {first ? (
                <NftCard nft={first} priority />
              ) : null}
            </div>
            <div className="flex flex-col justify-center">
              <div className="flex flex-wrap gap-2">
                <Badge variant="success" className="gap-1.5"><Check className="h-3 w-3" /> Minted</Badge>
                <Badge variant="secondary">{selectedCollection?.name}</Badge>
                <Badge variant="secondary">{editionSize > 1 ? `Edition of ${editionSize}` : "1 of 1"}</Badge>
              </div>
              <h2 className="display mt-4 text-3xl text-foreground">What would you like to do next?</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Publish the work for sale right away, or leave it in your collection while you decide on a price. You can
                list, auction, or invite offers at any time from the studio.
                {minted.length > 1 ? " Listings apply per copy; each edition can be priced separately from its work page or the studio." : ""}
              </p>
              <div className="mt-7 grid gap-2">
                {first ? (
                  <Button
                    className="h-12 gap-2"
                    onClick={() => setListNft(first)}
                  >
                    <Tag className="h-4 w-4" /> List or auction it now
                  </Button>
                ) : null}
                {first ? (
                  <Button asChild variant="outline" className="h-11 gap-2">
                    <Link href={`/asset/${first.id}`}>
                      Open the work page <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                ) : null}
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild variant="outline">
                    <Link href={`/collections/${selectedCollection?.slug ?? ""}`}>View collection</Link>
                  </Button>
                  <Button variant="ghost" onClick={resetWizard}>Mint another</Button>
                </div>
              </div>
            </div>
          </div>
        </div>
        {minted.length > 1 ? (
          <div className="mt-10">
            <p className="eyebrow mb-4">All {minted.length} works in this release</p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {minted.map((item) => (
                <Link key={item.id} href={`/asset/${item.id}`} className="surface card-lift overflow-hidden">
                  <div className="media-shell aspect-square overflow-hidden">
                    <NftMedia nft={item} />
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">Edition {item.editionNumber} of {item.editionSize}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
        {listNft ? (
          <ListingDialog
            nft={listNft}
            open={Boolean(listNft)}
            onOpenChange={(open) => { if (!open) setListNft(null); }}
            onDone={() => router.push(`/asset/${listNft.id}`)}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="mb-8 flex flex-col gap-4 border-b border-border/60 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="mb-3 inline-flex items-center gap-2.5">
            <span className="h-px w-8 bg-gradient-to-r from-primary via-ember/80 to-petrol/85" />
            <span className="h-1 w-1 rotate-45 bg-primary/90" />
            <span className="eyebrow">Create</span>
          </p>
          <h1 className="display text-[2.6rem] leading-[1.02] text-foreground sm:text-[3.5rem]">
            Publish a work with a
            <br className="hidden sm:block" />{" "}
            <span className="display-italic text-foil text-[1.08em] leading-[0.9]">record built in</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
            Choose a collection, prepare the artwork, describe the piece, and sign a manifest with your wallet. Frani
            Mint records the metadata digest and countersigns the mint so the work carries verifiable provenance from
            day one.
          </p>
        </div>
        <div className="flex items-center gap-2.5 rounded-2xl border border-border/70 bg-card/45 px-4 py-3">
          <Avatar name={account?.displayName ?? "Creator"} src={account?.avatarUrl} seed={wallet.chainPubkey} size={34} />
          <div>
            <p className="text-xs font-medium text-foreground">{account?.displayName ?? "Creator"}</p>
            <p className="text-[11px] text-muted-foreground">@{account?.handle ?? "studio"}</p>
          </div>
        </div>
      </div>

      <div className="mb-8 flex flex-wrap items-center gap-2">
        {STEPS.map((item, index) => (
          <div key={item.key} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (index < step) goTo(index as Step);
              }}
              disabled={index > step || publishing}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors",
                index === step
                  ? "border-primary/55 bg-primary/10 text-primary"
                  : index < step
                    ? "border-border/70 bg-card/50 text-foreground hover:border-primary/35"
                    : "border-border/50 text-muted-foreground/60"
              )}
            >
              <span className={cn(
                "flex h-5 w-5 items-center justify-center rounded-full text-[10px]",
                index === step ? "bg-primary text-primary-foreground" : index < step ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"
              )}>
                {index < step ? <Check className="h-3 w-3" /> : index + 1}
              </span>
              {item.label}
            </button>
            {index < STEPS.length - 1 ? <span className="hidden h-px w-6 bg-border/70 sm:block" /> : null}
          </div>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
        {/* Form */}
        <div className="min-w-0">
          <div className="surface p-5 sm:p-7">
            {step === 0 ? (
              <div className="animate-fade-up">
                <p className="eyebrow mb-2">Step one</p>
                <h2 className="display text-3xl text-foreground">Choose the collection.</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Every work belongs to a collection with its own page, story, and royalty terms. Pick one of your
                  existing collections or create a new home for this piece.
                </p>

                {collectionsLoading ? (
                  <div className="mt-6 flex items-center gap-3 rounded-2xl border border-border/70 bg-background/35 px-4 py-5 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading your collections…
                  </div>
                ) : collectionsError ? (
                  <div className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/[0.06] p-5 text-sm text-destructive">
                    <span>{collectionsError instanceof Error ? collectionsError.message : "Your collections could not be loaded."}</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => void mutateCollections()}>Try again</Button>
                  </div>
                ) : collections.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-dashed border-border/80 bg-background/35 p-8 text-center">
                    <p className="display text-2xl text-foreground">You have not created a collection yet.</p>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                      A collection takes less than a minute to set up. Add a name, a description, and a creator royalty,
                      then return here to mint your first work into it.
                    </p>
                    <Button className="mt-5 gap-2" onClick={() => setCollectionDialogOpen(true)}>
                      <Plus className="h-4 w-4" /> Create a collection
                    </Button>
                  </div>
                ) : (
                  <div className="mt-6 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {collections.map((collection) => {
                        const selected = collection.id === collectionId;
                        return (
                          <button
                            key={collection.id}
                            type="button"
                            onClick={() => setCollectionId(collection.id)}
                            className={cn(
                              "flex items-start gap-3 rounded-2xl border p-4 text-left transition-all",
                              selected
                                ? "border-primary/55 bg-primary/[0.07] ring-1 ring-primary/25"
                                : "border-border/70 bg-background/30 hover:border-primary/35"
                            )}
                          >
                            <span className="media-shell relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border/70">
                              {collection.coverUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={collection.coverUrl} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <GenerativeArt seed={collection.id.length * 97} style="meridian" palette="champagne" title={collection.name} />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5 truncate text-sm font-medium text-foreground">
                                {collection.name}
                                {selected ? <Check className="h-3.5 w-3.5 shrink-0 text-primary" /> : null}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                                {collection.category} · {collection.stats.items} work{collection.stats.items === 1 ? "" : "s"} · {collection.royaltyBps / 100}% royalty
                              </span>
                              {collection.description ? (
                                <span className="mt-1.5 line-clamp-2 block text-[11px] leading-relaxed text-muted-foreground/85">{collection.description}</span>
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setCollectionDialogOpen(true)} className="gap-1.5">
                      <Plus className="h-3.5 w-3.5" /> New collection
                    </Button>
                  </div>
                )}
              </div>
            ) : null}

            {step === 1 ? (
              <div className="animate-fade-up">
                <p className="eyebrow mb-2">Step two</p>
                <h2 className="display text-3xl text-foreground">Prepare the artwork.</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Create a deterministic generative composition, upload your own image, generate an image with AI Horde,
                  or link a piece of moving image or audio. Every choice records a media digest for the certificate.
                </p>

                <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {[
                    { value: "generative" as ArtSource, label: "Generative", icon: Sparkles },
                    { value: "upload" as ArtSource, label: "Upload", icon: Upload },
                    { value: "ai" as ArtSource, label: "AI image", icon: Wand2 },
                    { value: "video" as ArtSource, label: "Video", icon: ImagePlus },
                    { value: "audio" as ArtSource, label: "Audio", icon: Tag },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => chooseSource(option.value)}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-xs font-medium transition-all",
                        source === option.value
                          ? "border-primary/55 bg-primary/[0.08] text-primary"
                          : "border-border/70 text-muted-foreground hover:border-primary/30 hover:text-foreground"
                      )}
                    >
                      <option.icon className="h-4 w-4" />
                      {option.label}
                    </button>
                  ))}
                </div>

                {source === "generative" ? (
                  <div className="mt-6 space-y-5">
                    <div>
                      <Label className="mb-2 block">Series</Label>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {GENERATIVE_STYLES.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setStyle(option.id)}
                            className={cn(
                              "rounded-xl border p-3 text-left transition-all",
                              style === option.id ? "border-primary/55 bg-primary/[0.07]" : "border-border/70 hover:border-primary/30"
                            )}
                          >
                            <span className="block text-xs font-medium text-foreground">{option.label}</span>
                            <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">{option.description}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label className="mb-2 block">Palette</Label>
                      <div className="flex flex-wrap gap-2">
                        {GENERATIVE_PALETTES.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setPalette(option.id)}
                            className={cn(
                              "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] transition-colors",
                              palette === option.id ? "border-primary/55 bg-primary/10 text-primary" : "border-border/70 text-muted-foreground hover:text-foreground"
                            )}
                          >
                            <span className="flex -space-x-1">
                              {option.colors.slice(0, 3).map((color) => (
                                <span key={color} className="h-3.5 w-3.5 rounded-full border border-black/20" style={{ background: color }} />
                              ))}
                            </span>
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="art-seed" className="text-xs">Seed</Label>
                        <Input
                          id="art-seed"
                          type="number"
                          min={1}
                          max={2_147_483_646}
                          value={seed}
                          onChange={(e) => setSeed(Math.max(1, Math.min(2_147_483_646, Number(e.target.value) || 1)))}
                          className="h-10 w-40 font-mono text-xs"
                        />
                      </div>
                      <Button type="button" variant="outline" size="sm" className="h-10 gap-1.5" onClick={() => setSeed(randomSeed())}>
                        <RefreshCw className="h-3.5 w-3.5" /> New composition
                      </Button>
                      <p className="max-w-xs text-[11px] leading-relaxed text-muted-foreground">
                        Each seed creates a stable artwork. Minting multiple copies gives every edition its own derived seed.
                      </p>
                    </div>
                  </div>
                ) : null}

                {source === "upload" ? (
                  <div className="mt-6">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => void handleUploadFile(e.target.files?.[0])}
                    />
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Upload artwork image"
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click(); } }}
                      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={(e) => { e.preventDefault(); setDragging(false); void handleUploadFile(e.dataTransfer.files?.[0]); }}
                      onClick={() => fileRef.current?.click()}
                      className={cn(
                        "flex aspect-[4/3] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed text-center transition-colors",
                        dragging ? "border-primary bg-primary/[0.06]" : "border-border/80 bg-background/30 hover:border-primary/40"
                      )}
                    >
                      {processed ? (
                        <div className="relative h-full w-full">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={processed.dataUrl} alt="Artwork preview" className="h-full w-full object-contain" />
                          {uploading ? (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-sm">
                              <Loader2 className="h-6 w-6 animate-spin text-primary" />
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2 px-6">
                          {uploading ? <Loader2 className="h-7 w-7 animate-spin text-primary" /> : <ImagePlus className="h-8 w-8 text-primary/80" />}
                          <p className="text-sm font-medium text-foreground">{uploading ? "Preparing your image…" : "Drop an image or click to browse"}</p>
                          <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                            JPEG, PNG, or WebP up to 25 MB. Frani Mint downscales to 1600 px, converts to a web-optimized
                            format, and stores the file content-addressed for permanent delivery.
                          </p>
                        </div>
                      )}
                    </div>
                    {media && !uploading ? (
                      <div className="mt-3 flex items-center justify-between rounded-xl border border-border/70 bg-background/35 px-3.5 py-2.5 text-xs">
                        <span className="text-muted-foreground">
                          {media.width} × {media.height} px · {Math.round(media.size / 1024)} KB · stored at /api/media/{media.id.slice(0, 10)}…
                        </span>
                        <button type="button" onClick={() => { setProcessed(null); setMedia(null); }} className="text-muted-foreground hover:text-foreground">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {source === "ai" ? (
                  <div className="mt-6 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="ai-prompt">Describe the image</Label>
                      <Textarea
                        id="ai-prompt"
                        placeholder="A quiet architectural monument at dusk, champagne light across stone, editorial photography, soft grain…"
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        rows={3}
                        disabled={aiBusy}
                        maxLength={1000}
                      />
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="ai-model" className="text-xs">Model</Label>
                        <select
                          id="ai-model"
                          value={aiModel}
                          onChange={(e) => setAiModel(e.target.value)}
                          disabled={aiBusy}
                          className="field h-10 min-w-[200px] appearance-none text-xs"
                        >
                          {HORDE_MODELS.map((model) => (
                            <option key={model} value={model} className="bg-card">{model}</option>
                          ))}
                        </select>
                      </div>
                      <Button type="button" onClick={handleAiGenerate} disabled={aiBusy || !aiPrompt.trim()} className="gap-2">
                        {aiBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                        {aiBusy ? "Generating…" : "Generate image"}
                      </Button>
                    </div>
                    {aiBusy ? (
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/40 px-4 py-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-3">
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          {aiStatus || "Working with AI Horde…"}
                        </span>
                        <button type="button" onClick={cancelAiRun} className="shrink-0 text-primary underline-offset-2 hover:underline">
                          Cancel
                        </button>
                      </div>
                    ) : null}
                    {processed && media && !aiBusy ? (
                      <div className="relative overflow-hidden rounded-2xl border border-border/70">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={processed.dataUrl} alt="AI artwork preview" className="aspect-square w-full object-contain" />
                        <button
                          type="button"
                          onClick={() => { setProcessed(null); setMedia(null); setAiPrompt(""); }}
                          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur transition-colors hover:bg-black"
                          aria-label="Discard image"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : null}
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      AI Horde is a free, community-powered network. Queues can take a few minutes. Generated images are
                      reviewed by you before anything is minted; minting is always an explicit action.
                    </p>
                  </div>
                ) : null}

                {source === "video" || source === "audio" ? (
                  <div className="mt-6 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="animation-url">Direct media URL</Label>
                      <Input
                        id="animation-url"
                        placeholder={source === "video" ? "https://…/film.mp4" : "https://…/piece.mp3"}
                        value={animationUrl}
                        onChange={(e) => setAnimationUrl(e.target.value)}
                        className="font-mono text-xs"
                      />
                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        Link to an https-hosted {source === "video" ? "MP4 or WebM video" : "MP3, WAV, or OGG audio file"}.
                        The registry records a digest of the URL as the media reference, so keep the file available at
                        the same address.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label>{source === "video" ? "Poster image (optional)" : "Cover artwork (optional)"}</Label>
                      <input ref={posterRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void handlePosterFile(e.target.files?.[0])} />
                      <div className="flex items-center gap-3">
                        <Button type="button" variant="outline" size="sm" onClick={() => posterRef.current?.click()} disabled={posterUploading} className="gap-1.5">
                          {posterUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                          {posterMedia ? "Replace image" : "Upload image"}
                        </Button>
                        {posterMedia ? (
                          <span className="text-xs text-muted-foreground">Stored at /api/media/{posterMedia.id.slice(0, 10)}…</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">A poster gives the work a strong presence in galleries.</span>
                        )}
                      </div>
                    </div>
                    {animationUrl.trim() && !validateAnimationUrl(animationUrl) ? (
                      <div className="overflow-hidden rounded-2xl border border-border/70">
                        <div className="media-shell relative aspect-[4/3]">
                          <NftMedia
                            nft={{
                              name: name || "Preview",
                              mediaType: source === "video" ? "video" : "audio",
                              animationUrl: animationUrl.trim(),
                              imageUrl: posterMedia?.url ?? null,
                            }}
                            controls
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {step === 2 ? (
              <div className="animate-fade-up">
                <p className="eyebrow mb-2">Step three</p>
                <h2 className="display text-3xl text-foreground">Give it a name and a record.</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  The title, description, traits, and edition size are written into the metadata digest you sign. Choose
                  them with the same care as the artwork itself.
                </p>

                <div className="mt-6 space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="work-name">Title</Label>
                    <Input
                      id="work-name"
                      placeholder="e.g. Quiet Index No. 4"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={80}
                      autoFocus
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="work-description">Description</Label>
                      <span className="text-[11px] text-muted-foreground">{description.length} / 2000</span>
                    </div>
                    <Textarea
                      id="work-description"
                      placeholder="Describe the idea, process, materials, and what the collector is receiving. This text becomes part of the permanent metadata."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      maxLength={2000}
                      rows={5}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="edition-size">Edition size</Label>
                      <Input
                        id="edition-size"
                        type="number"
                        min={1}
                        max={MAX_EDITION_SIZE}
                        value={editionSize}
                        onChange={(e) => setEditionSize(Math.max(1, Math.min(MAX_EDITION_SIZE, Number(e.target.value) || 1)))}
                        className="font-mono"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {[1, 5, 10, 25].map((value) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setEditionSize(value)}
                            className={cn("chip px-2.5 py-1 text-[11px]", editionSize === value && "chip-active")}
                          >
                            {value === 1 ? "1 of 1" : `${value} copies`}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        {editionSize > 1
                          ? `${editionSize} numbered works will be minted. ${source === "generative" ? "Each copy receives its own derived seed and generative traits." : "Each copy shares this artwork and receives an edition trait."}`
                          : "A single unique work."}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border/70 bg-background/35 p-4">
                      <p className="text-xs font-medium text-foreground">Collection terms</p>
                      <div className="mt-3 space-y-2 text-[11px] text-muted-foreground">
                        <p className="flex justify-between gap-3"><span>Collection</span><span className="text-foreground">{selectedCollection?.name ?? "—"}</span></p>
                        <p className="flex justify-between gap-3"><span>Creator royalty</span><span className="font-mono text-foreground">{selectedCollection ? `${selectedCollection.royaltyBps / 100}%` : "—"}</span></p>
                        <p className="flex justify-between gap-3"><span>Marketplace fee</span><span className="font-mono text-foreground">0% at launch</span></p>
                      </div>
                      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                        Royalties are paid automatically on secondary sales in the same checkout as the seller&apos;s
                        proceeds.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-border/60 pt-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <Label>Traits and properties</Label>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                          Optional attributes collectors can filter by, such as medium, mood, or process.
                          {source === "generative" ? " Generative style, palette, formation, density, and seed are added automatically." : ""}
                        </p>
                      </div>
                      <Button type="button" variant="outline" size="sm" onClick={addTrait} disabled={traits.length >= MAX_TRAITS} className="shrink-0 gap-1.5">
                        <Plus className="h-3.5 w-3.5" /> Add trait
                      </Button>
                    </div>
                    {traits.length > 0 ? (
                      <div className="space-y-2">
                        {traits.map((trait) => (
                          <div key={trait.id} className="flex items-center gap-2">
                            <Input
                              placeholder="Trait name"
                              aria-label="Trait name"
                              value={trait.traitType}
                              onChange={(e) => updateTrait(trait.id, { traitType: e.target.value })}
                              maxLength={40}
                              className="h-10 flex-1 text-xs"
                            />
                            <Input
                              placeholder="Value"
                              aria-label="Trait value"
                              value={trait.value}
                              onChange={(e) => updateTrait(trait.id, { value: e.target.value })}
                              maxLength={80}
                              className="h-10 flex-1 text-xs"
                            />
                            <button type="button" onClick={() => removeTrait(trait.id)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Remove trait">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="animate-fade-up">
                <p className="eyebrow mb-2">Step four</p>
                <h2 className="display text-3xl text-foreground">Review and sign.</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Publishing creates the manifest below, asks your wallet to sign it, and writes the work to the Frani
                  Mint registry with a countersigned mint record. Nothing is published until you confirm.
                </p>

                <div className="mt-6 space-y-3">
                  {[
                    ["Collection", `${selectedCollection?.name ?? "—"} · ${selectedCollection?.royaltyBps ? `${selectedCollection.royaltyBps / 100}% royalty` : ""}`],
                    ["Title", name.trim() || "—"],
                    ["Edition", editionSize > 1 ? `${editionSize} numbered copies` : "1 of 1 unique work"],
                    ["Artwork", source === "generative" ? `${GENERATIVE_STYLES.find((s) => s.id === style)?.label} · ${GENERATIVE_PALETTES.find((p) => p.id === palette)?.label} · seed ${seed}` : source === "upload" ? "Uploaded image" : source === "ai" ? "AI-assisted image" : source === "video" ? "Linked moving image" : "Linked audio work"],
                    ["Traits", cleanTraits.length ? `${cleanTraits.length} custom trait${cleanTraits.length === 1 ? "" : "s"}` : "No custom traits"],
                    ["Description", description.trim() ? `${description.trim().length} characters` : "Empty"],
                    ["Creator", `${account?.displayName ?? "Creator"} · @${account?.handle ?? ""}`],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 border-b border-border/50 pb-3 text-sm last:border-0">
                      <span className="shrink-0 text-muted-foreground">{label}</span>
                      <span className="text-right text-[13px] text-foreground">{value}</span>
                    </div>
                  ))}
                </div>

                {description.trim() || cleanTraits.length > 0 ? (
                  <div className="mt-6 grid gap-5 rounded-2xl border border-border/70 bg-background/35 p-4 sm:grid-cols-[1.2fr_0.8fr]">
                    <div>
                      <p className="eyebrow mb-2">Description</p>
                      <p className="whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground">{description.trim() || "No description supplied."}</p>
                    </div>
                    <div>
                      <p className="eyebrow mb-2">Custom traits</p>
                      {cleanTraits.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {cleanTraits.map((trait) => (
                            <span key={`${trait.traitType}:${trait.value}`} className="rounded-full border border-border/70 px-2.5 py-1 text-[11px] text-muted-foreground">
                              {trait.traitType}: <span className="text-foreground">{trait.value}</span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[13px] text-muted-foreground">None supplied.</p>
                      )}
                    </div>
                  </div>
                ) : null}

                <div className="mt-5 rounded-2xl border border-border/70 bg-background/40 p-4 text-[11.5px] leading-relaxed text-muted-foreground">
                  <p className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    Your wallet signs a human-readable creation manifest. The media digest, metadata digest, creator
                    address, and mint timestamp are attached to every copy, and the registry countersigns the record so
                    collectors can verify the work offline.
                  </p>
                </div>

                {publishing ? (
                  <div className="mt-6 space-y-2.5 rounded-2xl border border-primary/25 bg-primary/[0.05] p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-primary"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {publishStage}</span>
                      <span className="font-mono text-muted-foreground">{publishProgress}%</span>
                    </div>
                    <Progress value={publishProgress} className="h-1.5" />
                  </div>
                ) : null}
              </div>
            ) : null}

            {error ? (
              <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="mt-7 flex items-center justify-between gap-3 border-t border-border/60 pt-5">
              <Button type="button" variant="ghost" onClick={() => goTo(Math.max(0, step - 1) as Step)} disabled={step === 0 || publishing}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              {step < 3 ? (
                <Button type="button" onClick={handleContinue} disabled={publishing}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button type="button" onClick={handlePublish} disabled={publishing || !stepValid} className="h-11 gap-2 px-6">
                  {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {publishing ? "Publishing…" : editionSize > 1 ? `Sign and mint ${editionSize} works` : "Sign and mint"}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Sticky preview */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="surface-elevated overflow-hidden">
            <div className="media-shell relative aspect-square overflow-hidden">
              {previewMedia.kind === "generative" ? (
                <GenerativeArt seed={seed} style={style} palette={palette} title={name || "Generative preview"} />
              ) : (source === "video" || source === "audio") && (!animationUrl.trim() || validateAnimationUrl(animationUrl)) ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_35%_25%,rgba(213,193,154,0.18),transparent_58%),linear-gradient(150deg,#1b1712,#0d0c0a)] p-6 text-center">
                  {source === "video" ? <ImagePlus className="h-8 w-8 text-primary/75" /> : <Tag className="h-8 w-8 text-primary/75" />}
                  <p className="text-sm font-medium text-foreground">{source === "video" ? "Moving image preview" : "Audio preview"}</p>
                  <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                    {posterMedia ? "Add a valid media link to preview the work with its uploaded poster." : "Add a valid media link to appear here and on the finished work page."}
                  </p>
                </div>
              ) : (
                <NftMedia
                  nft={{
                    name: name || "Preview",
                    mediaType: mediaTypeFor(source),
                    imageUrl: source === "video" || source === "audio" ? posterMedia?.url ?? null : processed?.dataUrl ?? media?.url ?? null,
                    animationUrl: source === "video" || source === "audio" ? animationUrl.trim() || null : null,
                    artSeed: null,
                    artStyle: null,
                    artPalette: null,
                  }}
                  controls={source === "video" || source === "audio"}
                />
              )}
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                <Badge variant="outline" className="border-white/20 bg-black/45 text-[10px] uppercase tracking-[0.14em] text-white/90 backdrop-blur-md">Live preview</Badge>
                {source === "generative" ? (
                  <Badge variant="outline" className="border-white/20 bg-black/45 font-mono text-[10px] text-white/90 backdrop-blur-md">{GENERATIVE_STYLES.find((s) => s.id === style)?.label}</Badge>
                ) : null}
              </div>
            </div>
            <div className="p-5">
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-primary/85">
                {selectedCollection?.name ?? "Choose a collection"}
              </p>
              <h3 className="display mt-1.5 text-[1.65rem] leading-tight text-foreground">
                {name.trim() || "Untitled work"}
              </h3>
              <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-muted-foreground">
                {description.trim() || "Your description will appear here and become part of the signed metadata."}
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                <Avatar name={account?.displayName ?? "Creator"} src={account?.avatarUrl} seed={wallet.chainPubkey} size={22} />
                {account?.displayName ?? "Creator"}
              </div>
              {cleanTraits.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {cleanTraits.slice(0, 6).map((trait) => (
                    <span key={`${trait.traitType}:${trait.value}`} className="rounded-full border border-border/70 px-2.5 py-0.5 text-[10px] text-muted-foreground">
                      {trait.traitType}: <span className="text-foreground">{trait.value}</span>
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border/60 pt-4 text-xs">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Edition</p>
                  <p className="mt-0.5 font-mono text-foreground">{editionSize > 1 ? `${editionSize} copies` : "1 of 1"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Royalty</p>
                  <p className="mt-0.5 font-mono text-foreground">{selectedCollection ? `${selectedCollection.royaltyBps / 100}%` : "—"}</p>
                </div>
              </div>
            </div>
          </div>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
            Preview only. The final minted artwork is rendered from the same deterministic data and recorded with a
            content digest.
          </p>
        </div>
      </div>

      <CollectionEditorDialog
        open={collectionDialogOpen}
        onOpenChange={setCollectionDialogOpen}
        onSaved={(collection) => {
          setCollectionId(collection.id);
          void mutateCollections();
        }}
      />
    </div>
  );
}
