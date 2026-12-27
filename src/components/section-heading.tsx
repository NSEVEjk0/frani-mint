import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  accent,
  description,
  action,
  className,
  align = "left",
}: {
  eyebrow?: string;
  title: string;
  accent?: string;
  description?: string;
  action?: { href: string; label: string };
  className?: string;
  align?: "left" | "center";
}) {
  return (
    <div
      className={cn(
        "mb-8 flex flex-col gap-4 sm:mb-10",
        align === "center" ? "items-center text-center" : "sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow ? (
          <p className="mb-3 inline-flex items-center gap-2.5">
            <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
            <span className="h-1 w-1 rotate-45 bg-primary/90" />
            <span className="eyebrow">{eyebrow}</span>
          </p>
        ) : null}
        <h2 className="display text-[2rem] leading-[1.08] text-foreground sm:text-[2.6rem]">
          {title}
          {accent ? (
            <>
              {" "}
              <span className="display-italic text-foil text-[1.08em] leading-[0.9]">{accent}</span>
            </>
          ) : null}
        </h2>
        {description ? (
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action ? (
        <Link
          href={action.href}
          className="group/action inline-flex shrink-0 items-center gap-2 text-sm font-medium text-primary transition-colors hover:text-foreground"
        >
          {action.label}
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-primary/30 bg-primary/[0.06] transition-all group-hover/action:translate-x-0.5 group-hover/action:border-primary/60 group-hover/action:bg-primary/15">
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      ) : null}
    </div>
  );
}
