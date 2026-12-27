"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";
import {
  Bell,
  Check,
  Copy,
  Droplets,
  Heart,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  UserRound,
  Wallet as WalletIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatDate, shortAddress, timeAgo } from "@/lib/shared/format";
import { formatUctNumber } from "@/lib/shared/money";
import type { NotificationItem } from "@/lib/shared/types";
import { apiFetch } from "@/lib/client/api";
import { useWallet } from "@/components/providers/wallet-provider";
import { Wordmark } from "@/components/logo";
import { Avatar } from "@/components/avatar";
import { ConnectDialog } from "@/components/connect-dialog";
import { RevealPhraseDialog } from "@/components/reveal-phrase-dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SearchDialog } from "@/components/search-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const NAV = [
  { href: "/explore", label: "Explore" },
  { href: "/collections", label: "Collections" },
  { href: "/auctions", label: "Auctions" },
  { href: "/activity", label: "Activity" },
  { href: "/studio", label: "Studio" },
];

export function Header() {
  const pathname = usePathname();
  const {
    wallet,
    account,
    ready,
    openConnect,
    lockWallet,
    disconnectWallet,
    refreshBalance,
    mintTestUct,
  } = useWallet();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [revealOpen, setRevealOpen] = useState(false);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [faucetBusy, setFaucetBusy] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  const { data: notificationData, mutate: mutateNotifications } = useSWR<{
    notifications: NotificationItem[];
    unread: number;
  }>(account ? "/api/notifications" : null, (url: string) => apiFetch(url), {
    refreshInterval: 30_000,
    revalidateOnFocus: true,
  });

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const connected = wallet?.status === "connected";
  const locked = wallet?.status === "locked";
  const needsReconnect = wallet?.status === "needs_reconnect";
  const displayName = account?.displayName || (wallet?.nametag ? wallet.nametag : "Your wallet");
  const handle = account?.handle || wallet?.nametag || "";
  const address = wallet?.directAddress || account?.directAddress || "";
  const notifications = notificationData?.notifications ?? [];
  const unread = notificationData?.unread ?? 0;

  async function copyAddress() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      toast.success("Unicity address copied to clipboard");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the address. Select it manually instead.");
    }
  }

  async function handleFaucet() {
    if (faucetBusy) return;
    setFaucetBusy(true);
    try {
      await mintTestUct();
      toast.success("Testnet faucet submitted. Your balance will update in a moment.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The testnet faucet could not be reached.");
    } finally {
      setFaucetBusy(false);
    }
  }

  async function handleRefresh() {
    const balance = await refreshBalance();
    if (balance?.status === "unknown") {
      toast.error("Unicity did not answer the balance request. Try again shortly.");
    } else if (balance) {
      toast.success(`Balance refreshed: ${formatUctNumber(balance.confirmed, 4)} UCT`);
    }
  }

  async function handleLock() {
    try {
      await lockWallet();
      toast.success("Wallet locked. Unlock it whenever you need to sign again.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not lock the wallet.");
    }
  }

  async function markNotification(id: string) {
    try {
      await apiFetch("/api/notifications", { method: "PATCH", body: JSON.stringify({ id }) });
      void mutateNotifications();
    } catch {
      /* reading notifications is non-critical */
    }
  }

  async function markAllNotifications() {
    try {
      await apiFetch("/api/notifications", { method: "PATCH", body: "{}" });
      void mutateNotifications();
    } catch {
      toast.error("Notifications could not be marked as read.");
    }
  }

  return (
    <>
      <div className="hidden border-b border-border/50 bg-[linear-gradient(90deg,#f0e2ec_0%,#f7f2e7_30%,#f7f2e7_68%,#e4efec_100%)] sm:block">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between gap-4 px-5 text-[11px] tracking-[0.02em] text-muted-foreground sm:px-8">
          <p className="flex min-w-0 items-center gap-2.5 truncate">
            <span className="status-dot shrink-0" />
            <span className="truncate">
              Live on Unicity testnet2. Every sale settles in UCT and carries a signed provenance record.
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-5">
            <Link
              href="/agents"
              className="font-medium text-primary transition-colors hover:text-foreground"
            >
              Agent access
            </Link>
            <Link
              href="/docs#provenance"
              className="bg-gradient-to-r from-primary via-[#9c5448] to-petrol bg-clip-text font-medium text-transparent transition-opacity hover:opacity-80"
            >
              How provenance works
            </Link>
          </div>
        </div>
      </div>

      <header className="glass sticky top-0 z-40 border-b border-border/40 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-transparent after:via-primary/35 after:to-transparent after:content-['']">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:gap-4 sm:px-8">
          <div className="flex items-center gap-8">
            <Link href="/" className="shrink-0 rounded-lg" aria-label="Frani Mint home">
              <Wordmark />
            </Link>
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
              {NAV.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-colors",
                      active
                        ? "bg-[linear-gradient(180deg,hsl(var(--primary)/0.16),hsl(var(--primary)/0.06))] text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_8px_22px_-14px_hsl(var(--primary)/0.5)]"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-9 items-center gap-2 rounded-full border border-primary/20 bg-card/60 px-3.5 text-xs text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] transition-colors hover:border-primary/45 hover:bg-primary/[0.06] hover:text-foreground md:inline-flex"
              aria-label="Search works, collections, and creators"
            >
              <Search className="h-3.5 w-3.5 text-primary/80" />
              <span>Search</span>
              <span className="kbd ml-1">⌘K</span>
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:hidden"
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </button>

            {account ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
                  >
                    <Bell className="h-4 w-4" />
                    {unread > 0 ? (
                      <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                        {unread > 9 ? "9+" : unread}
                      </span>
                    ) : null}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[min(92vw,380px)] p-0">
                  <div className="flex items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
                    <p className="text-sm font-medium">Notifications</p>
                    {unread > 0 ? (
                      <button
                        type="button"
                        onClick={() => void markAllNotifications()}
                        className="text-[11px] text-primary transition-colors hover:text-foreground"
                      >
                        Mark all read
                      </button>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">All caught up</span>
                    )}
                  </div>
                  <div className="max-h-[420px] overflow-y-auto p-1.5">
                    {notifications.length === 0 ? (
                      <p className="px-3 py-10 text-center text-sm text-muted-foreground">
                        New offers, bids, sales, and royalties will appear here.
                      </p>
                    ) : (
                      notifications.map((notification) => {
                        const content = (
                          <div className="flex gap-3 py-2">
                            <span
                              className={cn(
                                "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                                notification.readAt ? "bg-border" : "bg-primary"
                              )}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-medium text-foreground">{notification.title}</p>
                              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{notification.body}</p>
                              <p className="mt-1 text-[10px] text-muted-foreground/70" suppressHydrationWarning>
                                {now ? timeAgo(notification.createdAt, now) : formatDate(notification.createdAt)}
                              </p>
                            </div>
                          </div>
                        );
                        return notification.href ? (
                          <DropdownMenuItem
                            key={notification.id}
                            asChild
                            className="cursor-pointer rounded-xl p-2"
                            onSelect={() => void markNotification(notification.id)}
                          >
                            <Link href={notification.href}>{content}</Link>
                          </DropdownMenuItem>
                        ) : (
                          <div key={notification.id} className="rounded-xl p-2">{content}</div>
                        );
                      })
                    )}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}

            {ready && connected ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex h-10 items-center gap-2 rounded-full border border-border/80 bg-card/60 py-1 pl-1 pr-2.5 text-left transition-colors hover:border-primary/35 hover:bg-accent/50 sm:pr-3"
                    aria-label="Open wallet menu"
                  >
                    <Avatar
                      name={displayName}
                      src={account?.avatarUrl}
                      seed={wallet?.chainPubkey}
                      size={30}
                    />
                    <span className="hidden max-w-[112px] flex-col leading-tight sm:flex">
                      <span className="truncate text-xs font-medium text-foreground">{displayName}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {wallet?.balance?.status === "ok"
                          ? `${formatUctNumber(wallet.balance.confirmed, 3)} UCT`
                          : wallet?.balance
                            ? "Balance unavailable"
                            : "Syncing balance"}
                      </span>
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[300px] p-2">
                  <DropdownMenuLabel className="p-2">
                    <span className="block truncate text-sm font-medium text-foreground">{displayName}</span>
                    {handle ? <span className="block text-xs font-normal text-muted-foreground">@{handle}</span> : null}
                  </DropdownMenuLabel>

                  <div className="mx-2 mb-2 rounded-xl border border-border/70 bg-muted/35 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">UCT balance</span>
                      {wallet?.kind === "local" ? (
                        <span className="text-[10px] uppercase tracking-[0.14em] text-primary/80">Local wallet</span>
                      ) : (
                        <span className="text-[10px] uppercase tracking-[0.14em] text-petrol">Sphere Connect</span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-lg text-foreground">
                      {wallet?.balance?.status === "ok"
                        ? `${formatUctNumber(wallet.balance.confirmed, 4)} UCT`
                        : "—"}
                    </p>
                    {wallet?.balance?.status === "ok" && Number(wallet.balance.pending) > 0 ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {formatUctNumber(wallet.balance.pending, 4)} UCT settling
                      </p>
                    ) : null}
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={copyAddress}
                        className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-border/60 bg-background/50 px-2 py-1.5 font-mono text-[10px] text-muted-foreground transition-colors hover:text-foreground"
                        title={address}
                      >
                        {copied ? <Check className="h-3 w-3 shrink-0 text-primary" /> : <Copy className="h-3 w-3 shrink-0" />}
                        <span className="truncate">{shortAddress(address, 10, 6)}</span>
                      </button>
                    </div>
                  </div>

                  {!wallet?.backupConfirmed && wallet?.kind === "local" ? (
                    <DropdownMenuItem
                      onSelect={() => setRevealOpen(true)}
                      className="cursor-pointer gap-2 rounded-xl text-primary focus:text-primary"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Back up recovery phrase
                    </DropdownMenuItem>
                  ) : null}

                  <DropdownMenuItem asChild className="cursor-pointer gap-2 rounded-xl">
                    <Link href="/studio">
                      <LayoutDashboard className="h-3.5 w-3.5" /> Studio dashboard
                    </Link>
                  </DropdownMenuItem>
                  {handle ? (
                    <DropdownMenuItem asChild className="cursor-pointer gap-2 rounded-xl">
                      <Link href={`/creators/${handle}`}>
                        <UserRound className="h-3.5 w-3.5" /> Public profile
                      </Link>
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem asChild className="cursor-pointer gap-2 rounded-xl">
                    <Link href="/watchlist">
                      <Heart className="h-3.5 w-3.5" /> Saved works
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onSelect={() => void handleRefresh()}
                    className="cursor-pointer gap-2 rounded-xl"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh balance
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => void handleFaucet()}
                    disabled={faucetBusy}
                    className="cursor-pointer gap-2 rounded-xl"
                  >
                    <Droplets className="h-3.5 w-3.5" />
                    {faucetBusy ? "Requesting test UCT…" : "Mint 100 test UCT"}
                    <Badge variant="muted" className="ml-auto px-1.5 py-0 text-[9px]">testnet</Badge>
                  </DropdownMenuItem>

                  {wallet?.kind === "local" ? (
                    <>
                      <DropdownMenuSeparator className="my-1.5" />
                      {wallet?.backupConfirmed ? (
                        <DropdownMenuItem
                          onSelect={() => setRevealOpen(true)}
                          className="cursor-pointer gap-2 rounded-xl"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Reveal recovery phrase
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem
                        onSelect={() => void handleLock()}
                        className="cursor-pointer gap-2 rounded-xl"
                      >
                        <LockKeyhole className="h-3.5 w-3.5" /> Lock wallet
                      </DropdownMenuItem>
                    </>
                  ) : null}
                  <DropdownMenuItem
                    onSelect={() => setDisconnectOpen(true)}
                    className="cursor-pointer gap-2 rounded-xl text-destructive focus:text-destructive"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Disconnect wallet
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : locked ? (
              <Button
                size="sm"
                variant="outline"
                className="h-10 gap-2 rounded-full px-4"
                onClick={() => openConnect("unlock")}
              >
                <LockKeyhole className="h-3.5 w-3.5" />
                Unlock wallet
              </Button>
            ) : needsReconnect ? (
              <Button
                size="sm"
                className="h-10 gap-2 rounded-full px-4"
                onClick={() => openConnect("choose")}
              >
                <WalletIcon className="h-3.5 w-3.5" />
                Reconnect wallet
              </Button>
            ) : (
              <Button
                size="sm"
                className="h-10 gap-2 rounded-full px-4"
                onClick={() => openConnect("choose")}
              >
                <WalletIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Connect wallet</span>
                <span className="sm:hidden">Connect</span>
              </Button>
            )}

            <Button asChild size="sm" variant="outline" className="hidden h-10 gap-1.5 rounded-full px-4 sm:inline-flex">
              <Link href="/create">
                <Plus className="h-3.5 w-3.5" /> Create
              </Link>
            </Button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <ConnectDialog />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <RevealPhraseDialog open={revealOpen} onOpenChange={setRevealOpen} />

      <ConfirmDialog
        open={disconnectOpen}
        onOpenChange={setDisconnectOpen}
        title="Disconnect this wallet?"
        description={
          wallet?.kind === "local"
            ? "This removes the encrypted wallet from this browser. Your collectibles stay on Unicity and can be restored with your recovery phrase. Make sure you have saved that phrase before continuing."
            : "The connection to your Unicity wallet will end. You can reconnect at any time from the connect dialog."
        }
        confirmLabel="Disconnect wallet"
        destructive
        onConfirm={async () => {
          await disconnectWallet();
          toast.success("Wallet disconnected.");
        }}
      />

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent className="left-auto right-0 top-0 h-full max-h-none w-[88vw] max-w-sm translate-x-0 translate-y-0 rounded-none rounded-l-3xl border-y-0 border-r-0 bg-[linear-gradient(180deg,#fbf8f2,#f1ebdf)] p-6">
          <DialogHeader>
            <DialogTitle className="sr-only">Navigation</DialogTitle>
            <DialogDescription className="sr-only">Browse Frani Mint destinations.</DialogDescription>
            <Wordmark />
          </DialogHeader>
          <nav className="mt-2 flex flex-col gap-1" aria-label="Mobile">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "display rounded-2xl px-4 py-3 text-2xl transition-colors",
                  pathname === item.href || pathname.startsWith(`${item.href}/`)
                    ? "bg-[linear-gradient(90deg,hsl(var(--primary)/0.16),transparent)] text-primary"
                    : "text-foreground hover:bg-accent"
                )}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/create"
              onClick={() => setMobileOpen(false)}
              className="display mt-1 rounded-2xl px-4 py-3 text-2xl text-foreground hover:bg-accent"
            >
              Create
            </Link>
            <Link
              href="/agents"
              onClick={() => setMobileOpen(false)}
              className="display rounded-2xl px-4 py-3 text-2xl text-foreground hover:bg-accent"
            >
              For agents
            </Link>
          </nav>
          <div className="mt-auto space-y-2 border-t border-border/70 pt-5">
            <button
              type="button"
              onClick={() => { setMobileOpen(false); setSearchOpen(true); }}
              className="flex w-full items-center gap-2 rounded-xl border border-border/70 px-4 py-3 text-sm text-muted-foreground"
            >
              <Search className="h-4 w-4" /> Search the marketplace
            </button>
            {connected ? (
              <Button asChild className="w-full">
                <Link href="/studio" onClick={() => setMobileOpen(false)}>Open studio</Link>
              </Button>
            ) : locked ? (
              <Button className="w-full" onClick={() => { setMobileOpen(false); openConnect("unlock"); }}>
                Unlock wallet
              </Button>
            ) : (
              <Button className="w-full" onClick={() => { setMobileOpen(false); openConnect("choose"); }}>
                {needsReconnect ? "Reconnect wallet" : "Connect wallet"}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
