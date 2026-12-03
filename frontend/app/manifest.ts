import type { MetadataRoute } from "next";

// Installed as a PWA it still looks like a plain calculator.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Calculator",
    short_name: "Calculator",
    start_url: "/",
    display: "standalone",
    background_color: "#111827",
    theme_color: "#111827",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
