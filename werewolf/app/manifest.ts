import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Werewolf Night", short_name: "Werewolf", description: "Game Werewolf multiplayer untuk teman-teman, lengkap dengan Game Master.",
    id: "/", start_url: "/", scope: "/", display: "standalone", orientation: "any", lang: "id",
    background_color: "#15110f", theme_color: "#15110f",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Game Master", url: "/gm" }, { name: "Cara bermain", url: "/panduan" }],
  };
}
