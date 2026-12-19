import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Zara Pata Karo", short_name: "Pata Karo", start_url: "/", display: "standalone",
    background_color: "#F4F6F5", theme_color: "#F4F6F5",
    icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
  };
}
