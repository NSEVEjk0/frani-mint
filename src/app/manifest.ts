import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/shared/constants";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: "Frani Mint",
    description: APP_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#f5f0e5",
    theme_color: "#f5f0e5",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
