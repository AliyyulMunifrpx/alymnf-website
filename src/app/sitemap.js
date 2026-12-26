import { site } from "./site.js";
export const dynamic = 'force-static'
export default function sitemap() {
  // tambahin halaman lain di array ini, misal "/projects"
  return [""].map((path) => ({ url: `${site.url}${path}` }));
}
