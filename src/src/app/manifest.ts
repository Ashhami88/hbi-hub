import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

/** Lets phones install the web app to the home screen like a regular app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.appName,
    short_name: brand.appName,
    description: brand.description,
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
