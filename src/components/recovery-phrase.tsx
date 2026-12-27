"use client";

import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function RecoveryPhraseGrid({
  phrase,
  address,
  compact = false,
}: {
  phrase: string;
  address?: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const words = phrase.trim().split(/\s+/);

  async function copyPhrase() {
    try {
      await navigator.clipboard.writeText(phrase);
      setCopied(true);
      toast.success("Recovery phrase copied to clipboard");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy automatically. Select the words and copy them manually.");
    }
  }

  function downloadBackup() {
    const lines = [
      "FRANI MINT — WALLET RECOVERY PHRASE",
      "===================================",
      "",
      "Keep this file offline and private. Anyone who reads these words can control the wallet and every collectible it holds.",
      "",
      address ? `Unicity address: ${address}` : "",
      address ? "" : undefined,
      "Recovery phrase:",
      phrase,
      "",
      `Recorded: ${new Date().toISOString()}`,
      "Network: Unicity testnet2",
      "",
      "Frani Mint support will never ask for this phrase or for a wallet password.",
    ].filter((line) => line !== undefined);
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "frani-mint-recovery-phrase.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-border/80 bg-background/70 p-3 sm:p-4">
        <ol className={`grid gap-1.5 ${words.length > 12 ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"}`}>
          {words.map((word, index) => (
            <li
              key={`${word}-${index}`}
              className="flex items-center gap-2 rounded-lg border border-border/50 bg-card/70 px-2.5 py-1.5"
            >
              <span className="w-4 text-right font-mono text-[10px] text-muted-foreground/70">{index + 1}</span>
              <span className="font-mono text-[13px] text-foreground">{word}</span>
            </li>
          ))}
        </ol>
      </div>
      {!compact ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={copyPhrase} className="gap-1.5">
            {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy words"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={downloadBackup} className="gap-1.5">
            <Download className="h-3.5 w-3.5" /> Download backup
          </Button>
        </div>
      ) : null}
    </div>
  );
}
