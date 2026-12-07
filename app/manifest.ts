import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "გაცვლა-გამოცვლა",
    short_name: "გაცვლა",
    description: "საქართველოს პლატფორმა ნივთების გასაცვლელად და გასაჩუქებლად.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#087f5b",
    lang: "ka",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
