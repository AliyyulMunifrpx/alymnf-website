import { site } from "./site.js";

export default function sitemap() {
  // tambahin halaman lain di array ini, misal "/projects"
  return [""].map((path) => ({ url: `${site.url}${path}` }));
}
