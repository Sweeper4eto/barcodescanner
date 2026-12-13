/**
 * Leaflet options that keep the admin minimart basemap painted.
 *
 * Place pin used to blank the map because:
 * 1) tileLayer.redraw() / remove+add TileLayer cleared the pane
 * 2) invalidateSize + setView on Place pin (chrome-only toggle)
 * 3) overflow-hidden / rounded / ring on the Leaflet container node
 * 4) Tailwind img { max-width: 100% } collapsing tiles after zoom (width 0)
 * 5) smooth scroll + animated setView raced tile loading
 *
 * Rule: never put overflow, radius, ring, or transform on the Leaflet root.
 * Place pin must not call map methods. Clip/radius live on the outer wrapper.
 */

export type MinimartMapRefreshReason =
  | "place-mode"
  | "tools"
  | "draft"
  | "stores"
  | "size"
  | "pin-placed";

/** Never clear/reload tiles via redraw() for UI chrome toggles. */
export function minimartMapRefreshShouldRedrawTiles(
  reason: MinimartMapRefreshReason,
): boolean {
  void reason;
  return false;
}

/** Removing the basemap layer blanks the pane; keep a single TileLayer. */
export function minimartMapRefreshShouldRemountTiles(
  reason: MinimartMapRefreshReason,
): boolean {
  void reason;
  return false;
}

/** Extra setView while tiles exist blanks Esri; never nudge for chrome. */
export function minimartMapRefreshShouldNudgeView(
  reason: MinimartMapRefreshReason,
): boolean {
  void reason;
  return false;
}

/** Place pin is a cursor + outer border. Do not touch the map instance. */
export function minimartPlaceModeShouldRefreshMap(): boolean {
  return false;
}

/** Clip and radius on the wrapper, never on the Leaflet root. */
export function minimartPlaceModeChromeClass(placeMode: boolean): string {
  return placeMode
    ? "overflow-hidden rounded-2xl border border-primary"
    : "overflow-hidden rounded-2xl border border-card-border";
}

/** Leaflet init node: size + fill only. No overflow / rounded / ring. */
export function minimartLeafletMapRootClass(placeMode: boolean): string {
  return [
    "minimart-leaflet-map h-[min(55vh,22rem)] min-h-[16rem] w-full bg-[#1c1917] sm:h-[28rem] lg:h-[32rem]",
    placeMode ? "cursor-crosshair" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function minimartLeafletMapOptions(
  center: [number, number],
  zoom: number,
): {
  center: [number, number];
  zoom: number;
  preferCanvas: true;
  fadeAnimation: false;
  zoomAnimation: false;
  markerZoomAnimation: false;
} {
  return {
    center,
    zoom,
    preferCanvas: true,
    fadeAnimation: false,
    zoomAnimation: false,
    markerZoomAnimation: false,
  };
}

export function minimartTileLayerBehaviorOptions(): {
  opacity: number;
  updateWhenIdle: boolean;
  updateWhenZooming: boolean;
  keepBuffer: number;
  className: string;
} {
  return {
    opacity: 1,
    updateWhenIdle: false,
    updateWhenZooming: true,
    keepBuffer: 6,
    className: "minimart-basemap-tiles",
  };
}
