import type { MetadataRoute } from "next";

/** Lets phones install the dashboard as an app with its own icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Panel de vida · Life dashboard",
    short_name: "Panel",
    description: "Tareas, gastos, hábitos y metas en un solo panel.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#edf1ef",
    theme_color: "#edf1ef",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
