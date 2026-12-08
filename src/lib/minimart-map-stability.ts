/**
 * Leaflet options that keep the admin minimart basemap painted.
 * Fade/zoom animations + forced tile redraws were blanking the pane
 * (dark container fill) when Place pin toggled or the map recentered.
 */

export type MinimartMapRefreshReason =
  | "place-mode"
  | "tools"
  | "draft"
  | "stores"
  | "size"
  | "pin-placed";

/** Never clear/reload tiles for UI chrome toggles (Place pin, tools, draft form). */
export function minimartMapRefreshShouldRedrawTiles(
  reason: MinimartMapRefreshReason,
): boolean {
  return reason === "size";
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
} {
  return {
    opacity: 1,
    updateWhenIdle: true,
    updateWhenZooming: false,
    keepBuffer: 4,
  };
}
