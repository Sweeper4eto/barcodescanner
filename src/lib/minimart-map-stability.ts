/**
 * Leaflet options that keep the admin minimart basemap painted.
 *
 * Place pin used to blank the map because:
 * 1) tileLayer.redraw() cleared the pane mid-layout
 * 2) ring-inset / overflow on the Leaflet root shifted absolute tile panes
 * 3) smooth scroll + setView raced tile loading
 *
 * Rule: never put ring/transform/overflow toggles on the Leaflet container node.
 * Recover tiles by remounting the TileLayer, not redraw().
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
  // Remount path handles recovery; redraw() is the blanking bug.
  void reason;
  return false;
}

/** Place-mode chrome that is safe around Leaflet (not on the map root). */
export function minimartPlaceModeChromeClass(placeMode: boolean): string {
  return placeMode
    ? "rounded-2xl border border-primary"
    : "rounded-2xl border border-card-border";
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
    // Load tiles during/after jumps (Place pin zooms to 14).
    updateWhenIdle: false,
    updateWhenZooming: true,
    keepBuffer: 6,
    // Keep tiles above the dark container fill.
    className: "minimart-basemap-tiles",
  };
}

/** Reasons that should remount the basemap TileLayer after layout settles. */
export function minimartMapRefreshShouldRemountTiles(
  reason: MinimartMapRefreshReason,
): boolean {
  return (
    reason === "place-mode" ||
    reason === "pin-placed" ||
    reason === "draft" ||
    reason === "size"
  );
}
