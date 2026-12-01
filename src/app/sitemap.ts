import type { MetadataRoute } from "next";

const baseUrl = "https://innovative-aiagents.com";

const routes = ["", "/services",  "/contact-us"];

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
  }));
}
