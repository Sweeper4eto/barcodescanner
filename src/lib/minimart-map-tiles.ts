/**
 * Admin minimart locator basemap.
 *
 * Default: Esri World Topo (no API key). Clear street/park labels on dark UI.
 * Optional: set NEXT_PUBLIC_CARTO_BASEMAPS_API_KEY for CARTO Dark Matter
 * (free key from carto.com/basemaps/apikey; without it CARTO shows watermarks).
 */

const CARTO_KEY = (
  process.env.NEXT_PUBLIC_CARTO_BASEMAPS_API_KEY ?? ""
).trim();

const CARTO_DARK_URL =
  "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";

/** Esri World Topo. No API key; {z}/{y}/{x} order. */
const ESRI_TOPO_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}";

export const MINIMART_MAP_TILE_URL = CARTO_KEY
  ? `${CARTO_DARK_URL}?key=${encodeURIComponent(CARTO_KEY)}`
  : ESRI_TOPO_URL;

export const MINIMART_MAP_TILE_ATTRIBUTION = CARTO_KEY
  ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
  : "Tiles &copy; Esri | Esri, HERE, Garmin, FAO, NOAA, USGS";

export const MINIMART_MAP_MAX_ZOOM = 19;

/** Only pass to Leaflet when the URL template includes `{s}`. */
export const MINIMART_MAP_TILE_SUBDOMAINS = MINIMART_MAP_TILE_URL.includes("{s}")
  ? "abcd"
  : undefined;

export function usesCartoBasemap(): boolean {
  return Boolean(CARTO_KEY);
}
