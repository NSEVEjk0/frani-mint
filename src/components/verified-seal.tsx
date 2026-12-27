import { cn } from "@/lib/utils";

/** Small verification seal used for curated collections and official creators. */
export function VerifiedSeal({
  size = 15,
  className,
  title = "Verified",
}: {
  size?: number;
  className?: string;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      className={cn("shrink-0 text-primary", className)}
    >
      <path
        d="M12 2.3 14.5 3.8l2.9-.1 1.3 2.6 2.5 1.4-.3 2.9 1.5 2.4-1.5 2.4.3 2.9-2.5 1.4-1.3 2.6-2.9-.1L12 21.7 9.5 20.2l-2.9.1-1.3-2.6-2.5-1.4.3-2.9L1.6 11 3.1 8.6l-.3-2.9 2.5-1.4L6.6 3.7l2.9.1L12 2.3Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="m8.2 12.1 2.4 2.4 5.2-5.2"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
