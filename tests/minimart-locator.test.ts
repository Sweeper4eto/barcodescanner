import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  aslStoreSchema,
  isMinimartVisitStatus,
  mapAslStoreToUpsert,
  MINIMART_STATUS_COLORS,
  MINIMART_STATUSES,
  normalizeLocatorText,
} from "../src/lib/minimart-locator";
import {
  MINIMART_MAP_MAX_ZOOM,
  MINIMART_MAP_TILE_ATTRIBUTION,
  MINIMART_MAP_TILE_SUBDOMAINS,
  MINIMART_MAP_TILE_URL,
} from "../src/lib/minimart-map-tiles";
import {
  minimartLeafletMapOptions,
  minimartLeafletMapRootClass,
  minimartMapRefreshShouldNudgeView,
  minimartMapRefreshShouldRedrawTiles,
  minimartMapRefreshShouldRemountTiles,
  minimartPlaceModeChromeClass,
  minimartPlaceModeShouldRefreshMap,
  minimartTileLayerBehaviorOptions,
} from "../src/lib/minimart-map-stability";

test("mapAslStoreToUpsert maps ASL payload fields", () => {
  const parsed = aslStoreSchema.parse({
    id: 65,
    title: "Minimart",
    street: "ул. Тест 1",
    city: "София",
    postal_code: "1000",
    country: "Bulgaria",
    lat: "42.7",
    lng: "23.3",
    phone: "",
    website: "https://mini-mart.bg/",
    open_hours: "{}",
    slug: "minimart-sofia",
  });
  const row = mapAslStoreToUpsert(parsed);
  assert.ok(row);
  assert.equal(row.externalId, "65");
  assert.equal(row.city, "София");
  assert.equal(row.lat, 42.7);
  assert.equal(row.lng, 23.3);
});

test("mapAslStoreToUpsert rejects invalid coordinates", () => {
  const parsed = aslStoreSchema.parse({
    id: "1",
    lat: "x",
    lng: "y",
  });
  assert.equal(mapAslStoreToUpsert(parsed), null);
});

test("normalizeLocatorText strips ASL HTML entities and wrapping quotes", () => {
  assert.equal(
    normalizeLocatorText(
      'р-н &quot;Триадица&quot;, кв. &quot;Манастирски ливади&quot;, ул. &quot;Васил Стефанов&quot; №55',
    ),
    "р-н Триадица, кв. Манастирски ливади, ул. Васил Стефанов №55",
  );
  assert.equal(
    normalizeLocatorText("ул. &#039;Марко Балабанов&#039; № 1"),
    "ул. Марко Балабанов № 1",
  );
  assert.equal(
    normalizeLocatorText("ж.к.&quot;Меден Рудник&quot;, ул. 1"),
    "ж.к. Меден Рудник, ул. 1",
  );
  assert.equal(
    normalizeLocatorText("район &quot;Надежда&quot; , ул. Тест  5"),
    "район Надежда, ул. Тест 5",
  );
});

test("mapAslStoreToUpsert cleans encoded street text", () => {
  const parsed = aslStoreSchema.parse({
    id: 452,
    title: "Minimart",
    street:
      'р-н &quot;Триадица&quot;, ул. &quot;Васил Стефанов&quot; №55',
    city: "София",
    lat: 42.7,
    lng: 23.3,
  });
  const row = mapAslStoreToUpsert(parsed);
  assert.ok(row);
  assert.equal(
    row.street,
    "р-н Триадица, ул. Васил Стефанов №55",
  );
});

test("minimart status colors cover all statuses", () => {
  for (const status of MINIMART_STATUSES) {
    assert.equal(typeof MINIMART_STATUS_COLORS[status], "string");
    assert.ok(MINIMART_STATUS_COLORS[status].startsWith("#"));
  }
  assert.equal(isMinimartVisitStatus("ACCEPTED"), true);
  assert.equal(isMinimartVisitStatus("marked"), false);
});

test("minimart map uses Esri Topo by default without a Carto key", () => {
  // Without NEXT_PUBLIC_CARTO_BASEMAPS_API_KEY use Esri World Topo
  // (CARTO CDN watermarks every tile with "API KEY REQUIRED" since Sep 2026).
  if ((process.env.NEXT_PUBLIC_CARTO_BASEMAPS_API_KEY ?? "").trim()) {
    assert.match(MINIMART_MAP_TILE_URL, /basemaps\.cartocdn\.com\/dark_all/);
    assert.match(MINIMART_MAP_TILE_URL, /[?&]key=/);
    assert.match(MINIMART_MAP_TILE_ATTRIBUTION, /CARTO/);
    assert.equal(MINIMART_MAP_TILE_SUBDOMAINS, "abcd");
    assert.ok(MINIMART_MAP_MAX_ZOOM >= 18);
  } else {
    assert.match(MINIMART_MAP_TILE_URL, /arcgisonline\.com\/.*World_Topo_Map/);
    assert.match(MINIMART_MAP_TILE_ATTRIBUTION, /Esri/);
    assert.equal(MINIMART_MAP_TILE_SUBDOMAINS, undefined);
    assert.ok(MINIMART_MAP_MAX_ZOOM >= 18);
  }
});

test("Place pin / draft UI must never call tile redraw()", () => {
  assert.equal(minimartMapRefreshShouldRedrawTiles("place-mode"), false);
  assert.equal(minimartMapRefreshShouldRedrawTiles("draft"), false);
  assert.equal(minimartMapRefreshShouldRedrawTiles("tools"), false);
  assert.equal(minimartMapRefreshShouldRedrawTiles("pin-placed"), false);
  assert.equal(minimartMapRefreshShouldRedrawTiles("stores"), false);
  assert.equal(minimartMapRefreshShouldRedrawTiles("size"), false);
});

test("Place pin never remounts basemap (stacked remounts blank the pane)", () => {
  assert.equal(minimartMapRefreshShouldRemountTiles("place-mode"), false);
  assert.equal(minimartMapRefreshShouldRemountTiles("pin-placed"), false);
  assert.equal(minimartMapRefreshShouldRemountTiles("draft"), false);
  assert.equal(minimartMapRefreshShouldRemountTiles("size"), false);
  assert.equal(minimartMapRefreshShouldRemountTiles("stores"), false);
  assert.equal(minimartMapRefreshShouldRemountTiles("tools"), false);
});

test("Place pin never nudges setView (nudge blanks Esri tiles)", () => {
  assert.equal(minimartMapRefreshShouldNudgeView("place-mode"), false);
  assert.equal(minimartMapRefreshShouldNudgeView("pin-placed"), false);
  assert.equal(minimartMapRefreshShouldNudgeView("draft"), false);
  assert.equal(minimartMapRefreshShouldNudgeView("size"), false);
  assert.equal(minimartMapRefreshShouldNudgeView("stores"), false);
  assert.equal(minimartMapRefreshShouldNudgeView("tools"), false);
});

test("Place pin does not refresh the map instance", () => {
  assert.equal(minimartPlaceModeShouldRefreshMap(), false);
});

test("place-mode chrome clips on the wrapper, not Leaflet root", () => {
  assert.match(minimartPlaceModeChromeClass(true), /border-primary/);
  assert.match(minimartPlaceModeChromeClass(true), /overflow-hidden/);
  assert.match(minimartPlaceModeChromeClass(true), /rounded-2xl/);
  assert.doesNotMatch(minimartPlaceModeChromeClass(true), /ring/);
  assert.match(minimartPlaceModeChromeClass(false), /border-card-border/);
  const rootOn = minimartLeafletMapRootClass(true);
  const rootOff = minimartLeafletMapRootClass(false);
  assert.doesNotMatch(rootOn, /overflow/);
  assert.doesNotMatch(rootOn, /rounded/);
  assert.doesNotMatch(rootOn, /ring/);
  assert.match(rootOn, /cursor-crosshair/);
  assert.doesNotMatch(rootOff, /cursor-crosshair/);
  assert.doesNotMatch(rootOff, /overflow/);
});

test("globals.css overrides Tailwind img max-width on Leaflet tiles", () => {
  const css = readFileSync(
    new URL("../src/app/globals.css", import.meta.url),
    "utf8",
  );
  assert.match(css, /minimart-leaflet-map img\.leaflet-tile/);
  assert.match(css, /max-width:\s*none\s*!important/);
});

test("minimart Leaflet map disables fade/zoom animations that blank the pane", () => {
  const options = minimartLeafletMapOptions([42.7, 25.4], 7);
  assert.equal(options.fadeAnimation, false);
  assert.equal(options.zoomAnimation, false);
  assert.equal(options.markerZoomAnimation, false);
  assert.equal(options.preferCanvas, true);
  const tiles = minimartTileLayerBehaviorOptions();
  assert.equal(tiles.updateWhenZooming, true);
  assert.equal(tiles.updateWhenIdle, false);
  assert.equal(tiles.opacity, 1);
});
