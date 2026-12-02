import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { experiments } from "@/content/experiments";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${site.url}/` },
    ...experiments.map((e) => ({ url: `${site.url}/${e.slug}` })),
    { url: `${site.url}/brain/data` },
  ];
}
