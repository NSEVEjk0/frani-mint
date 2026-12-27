"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Check,
  Copy,
  Download,
  FileCheck2,
  FileJson,
  Fingerprint,
  Loader2,
  Search,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { RegistryInfo, VerifyResult } from "@/lib/shared/types";
import { apiFetch } from "@/lib/client/api";
import { formatDate, shortAddress } from "@/lib/shared/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function VerifyClient({ initialNftId }: { initialNftId?: string }) {
  const [mode, setMode] = useState<"id" | "json">("id");
  const [nftId, setNftId] = useState(initialNftId ?? "");
  const [jsonText, setJsonText] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const { data: registry, error: registryError } = useSWR<RegistryInfo>("/api/registry", (url: string) => apiFetch<RegistryInfo>(url));

  const verifyNft = useCallback(async (id: string) => {
    const clean = id.trim();
    if (!clean) {
      setError("Enter an asset ID, or upload a certificate file instead.");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await apiFetch<VerifyResult>("/api/verify", {
        method: "POST",
        csrf: false,
        body: JSON.stringify({ nftId: clean }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The asset could not be verified.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialNftId) void verifyNft(initialNftId);
  }, [initialNftId, verifyNft]);

  async function verifyJson() {
    setError("");
    setResult(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      setError("That text is not valid JSON. Paste the complete certificate file and try again.");
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<VerifyResult>("/api/verify", {
        method: "POST",
        csrf: false,
        body: JSON.stringify({ certificate: parsed }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The certificate could not be verified.");
    } finally {
      setLoading(false);
    }
  }

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    setError("");
    setResult(null);
    try {
      const text = await file.text();
      setJsonText(text);
      setMode("json");
      try {
        const parsed = JSON.parse(text);
        setLoading(true);
        const data = await apiFetch<VerifyResult>("/api/verify", {
          method: "POST",
          csrf: false,
          body: JSON.stringify({ certificate: parsed }),
        });
        setResult(data);
      } catch {
        setError("That file could not be verified. Confirm it is an unmodified Frani Mint certificate JSON file.");
      }
    } catch {
      setError("The selected file could not be read.");
    } finally {
      setLoading(false);
    }
  }

  async function copyRegistryKey() {
    if (!registry?.publicKey) return;
    try {
      await navigator.clipboard.writeText(registry.publicKey);
      setCopiedKey(true);
      toast.success("Registry public key copied.");
      window.setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      toast.error("Could not copy the key. Select it manually instead.");
    }
  }

  const checks = result
    ? [
        { label: "Registry signature", ok: result.registryValid, detail: "The certificate was countersigned by the current Frani Mint registry key." },
        { label: "Creator signature", ok: result.creatorSignatureValid, detail: "The manifest was signed by the wallet that created the work." },
        { label: "Metadata and transfer hashes", ok: result.hashesValid, detail: "The metadata digest, manifest values, and transfer countersignatures all agree." },
        { label: "Matches the live registry", ok: result.current, detail: "The owner and metadata recorded here match the work as it stands today." },
      ]
    : [];

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="mb-10 max-w-3xl">
        <p className="mb-4 inline-flex items-center gap-2.5">
          <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
          <span className="h-1 w-1 rotate-45 bg-primary/90" />
          <span className="eyebrow">Certificate verifier</span>
        </p>
        <h1 className="display text-[2.5rem] leading-[1.04] text-foreground sm:text-[3.5rem]">
          Verify the record behind
          <br className="hidden sm:block" /> a work{" "}
          <span className="display-italic text-foil text-[1.08em] leading-[0.9]">before you trust it</span>.
        </h1>
        <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          Every work on Frani Mint carries a provenance certificate: a JSON document that binds the creator&apos;s manifest, the metadata and media digests, the full ownership chain, and a registry countersignature. Verify an asset ID against the live registry or upload a downloaded certificate to check the registry signature, creator manifest, digests, transfer countersignatures, and live ownership.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <div className="surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => { setMode("id"); setError(""); setResult(null); }}
                className={cn("chip px-4 py-2 text-[13px]", mode === "id" && "chip-active")}
              >
                <Search className="h-3.5 w-3.5" /> Verify by asset ID
              </button>
              <button
                type="button"
                onClick={() => { setMode("json"); setError(""); setResult(null); }}
                className={cn("chip px-4 py-2 text-[13px]", mode === "json" && "chip-active")}
              >
                <FileJson className="h-3.5 w-3.5" /> Verify a certificate file
              </button>
            </div>

            {mode === "id" ? (
              <div className="mt-5 space-y-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Paste the asset ID from a work page, a shared link, or a certificate file. The verifier builds the
                  current certificate from the live registry and checks the registry signature, creator manifest, metadata and media digests, transfer countersignatures, and live ownership.
                </p>
                <form
                  onSubmit={(e) => { e.preventDefault(); void verifyNft(nftId); }}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <Input
                    value={nftId}
                    onChange={(e) => setNftId(e.target.value)}
                    placeholder="nft_…"
                    className="font-mono text-xs"
                    aria-label="Asset ID"
                  />
                  <Button type="submit" disabled={loading || !nftId.trim()} className="shrink-0 gap-2">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                    Verify asset
                  </Button>
                </form>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Upload a certificate downloaded from any work page. Verification checks the creator manifest, metadata
                  hash, each transfer&apos;s countersignature, the registry signature, and whether the record still
                  matches the live registry.
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => void handleFile(e.target.files?.[0])}
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={loading} className="gap-2">
                    <Upload className="h-4 w-4" /> Choose certificate file
                  </Button>
                  <Button type="button" onClick={() => void verifyJson()} disabled={loading || !jsonText.trim()} className="gap-2">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />}
                    Verify pasted JSON
                  </Button>
                </div>
                <Textarea
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder='{ "version": "franimint-cert/1", … }'
                  className="min-h-[140px] font-mono text-[11px] leading-relaxed"
                  aria-label="Certificate JSON"
                />
              </div>
            )}

            {error ? (
              <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}
          </div>

          {result ? (
            <div className="mt-6">
              <div
                className={cn(
                  "surface overflow-hidden border",
                  result.valid
                    ? "border-emerald-400/25"
                    : "border-destructive/35"
                )}
              >
                <div className={cn(
                  "flex items-start gap-4 border-b px-5 py-5 sm:px-6",
                  result.valid ? "border-emerald-400/15 bg-emerald-400/[0.05]" : "border-destructive/20 bg-destructive/[0.07]"
                )}>
                  <div className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border",
                    result.valid
                      ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                      : "border-destructive/35 bg-destructive/15 text-red-300"
                  )}>
                    {result.valid ? <BadgeCheck className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
                  </div>
                  <div className="min-w-0">
                    <p className="eyebrow">{result.valid ? "Verification passed" : "Verification found issues"}</p>
                    <h2 className="display mt-1 text-3xl text-foreground">
                      {result.valid
                        ? result.current
                          ? "This certificate is authentic and current."
                          : "This certificate is authentic, but it is not the current record."
                        : "This certificate could not be trusted."}
                    </h2>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                      {result.valid
                        ? result.current
                          ? "The creator signature, metadata digest, transfer chain, and registry countersignature all verify, and the owner matches the live registry."
                          : "The registry signature, creator manifest, metadata and media digests, transfer countersignatures, and owner chain all verify. The work has since changed hands or metadata, so open the live asset page for its current certificate."
                        : "One or more signatures, hashes, or registry checks did not pass. Treat the document as unverified until the issues below are resolved."}
                    </p>
                  </div>
                </div>

                <div className="grid gap-px bg-border/50 sm:grid-cols-2">
                  {checks.map((check) => (
                    <div key={check.label} className="bg-card px-5 py-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-foreground">{check.label}</p>
                        {check.ok ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300"><Check className="h-3.5 w-3.5" /> Passed</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-red-300"><X className="h-3.5 w-3.5" /> Failed</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">{check.detail}</p>
                    </div>
                  ))}
                </div>

                {result.certificate && result.subject ? (
                  <div className="border-t border-border/60 px-5 py-5 sm:px-6">
                    <p className="eyebrow mb-3">Certificate subject</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-border/60 bg-background/35 p-3.5">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Work</p>
                        <p className="mt-1 text-sm font-medium text-foreground">{result.subject.name}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">{result.subject.collectionName} · {result.subject.editionSize > 1 ? `Edition ${result.subject.editionNumber} of ${result.subject.editionSize}` : "1 of 1"}</p>
                      </div>
                      <div className="rounded-xl border border-border/60 bg-background/35 p-3.5">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Current owner on certificate</p>
                        <p className="mt-1 text-sm font-medium text-foreground">@{result.certificate.ownership.currentOwner.handle || shortAddress(result.certificate.ownership.currentOwner.directAddress, 8, 6)}</p>
                        <p className="mt-1 font-mono text-[10px] text-muted-foreground">{shortAddress(result.certificate.ownership.currentOwner.directAddress, 16, 10)}</p>
                      </div>
                      <div className="rounded-xl border border-border/60 bg-background/35 p-3.5">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Metadata digest</p>
                        <p className="mt-1 break-all font-mono text-[10px] leading-relaxed text-foreground">{result.subject.metadataHash}</p>
                      </div>
                      <div className="rounded-xl border border-border/60 bg-background/35 p-3.5">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Transfer chain</p>
                        <p className="mt-1 text-sm text-foreground">{result.certificate.ownership.transfers.length} record{result.certificate.ownership.transfers.length === 1 ? "" : "s"}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">Issued {formatDate(result.certificate.issuedAt)}</p>
                      </div>
                    </div>
                    {result.errors.length > 0 ? (
                      <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/[0.07] p-4">
                        <p className="text-xs font-medium text-red-200">Issues found</p>
                        <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-red-200/90">
                          {result.errors.map((issue) => (
                            <li key={issue} className="flex items-start gap-2"><X className="mt-0.5 h-3 w-3 shrink-0" /> {issue}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button asChild size="sm" className="gap-1.5">
                        <Link href={`/asset/${result.subject.nftId}`}>Open the work <ArrowRight className="h-3.5 w-3.5" /></Link>
                      </Button>
                      <Button asChild size="sm" variant="outline" className="gap-1.5">
                        <a href={`/api/nfts/${result.subject.nftId}/certificate?download=1`}>
                          <Download className="h-3.5 w-3.5" /> Download live certificate
                        </a>
                      </Button>
                      <details className="w-full">
                        <summary className="mt-2 cursor-pointer text-xs text-muted-foreground hover:text-foreground">View certificate JSON</summary>
                        <pre className="mt-2 max-h-72 overflow-auto rounded-xl border border-border/60 bg-background/50 p-3 font-mono text-[10px] leading-relaxed text-muted-foreground">
                          {JSON.stringify(result.certificate, null, 2)}
                        </pre>
                      </details>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <aside className="space-y-5">
          <div className="surface p-6">
            <p className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground">
              <Fingerprint className="h-4 w-4 text-primary" /> Registry public key
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Frani Mint countersigns every mint and ownership transfer with a dedicated secp256k1 registry key. This is
              the public half; anyone can use it to verify certificates without consulting our servers.
            </p>
            {registry?.publicKey ? (
              <div className="mt-4 rounded-xl border border-border/70 bg-background/45 p-3.5">
                <p className="break-all font-mono text-[10.5px] leading-relaxed text-foreground">{registry.publicKey}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={copyRegistryKey} className="gap-1.5">
                    {copiedKey ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey ? "Copied" : "Copy key"}
                  </Button>
                  <Badge variant="secondary">secp256k1 · {registry.version}</Badge>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-border/70 bg-background/45 p-3.5 text-xs text-muted-foreground">
                {registryError
                  ? "The registry public key could not be loaded. Verification checks will still run, but compare the key with the repository documentation before trusting it."
                  : registry === undefined
                    ? "Loading registry information…"
                    : "The registry key is not available on this deployment."}
              </div>
            )}
          </div>

          <div className="surface p-6">
            <p className="eyebrow mb-4">What gets verified</p>
            <div className="space-y-4">
              {[
                { title: "Creator manifest", body: "The creator's wallet signs a human-readable manifest containing the title, edition size, media digest, and metadata digest." },
                { title: "Metadata integrity", body: "The certificate embeds the metadata and its SHA-256 digest. Recomputing the hash proves the record was not altered after signing." },
                { title: "Ownership chain", body: "Every mint and sale has a registry countersignature. The final transfer must match the current owner on the certificate." },
                { title: "Live registry match", body: "The verifier compares the certificate with the current owner and metadata digest in the registry to tell you whether it is up to date." },
              ].map((item, index) => (
                <div key={item.title} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border/70 font-mono text-[10px] text-primary">{index + 1}</span>
                  <div>
                    <p className="text-[13px] font-medium text-foreground">{item.title}</p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-5 border-t border-border/60 pt-4 text-[11px] leading-relaxed text-muted-foreground">
              For independent verification, the repository includes a standalone script and a full schema reference in
              the provenance documentation.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
