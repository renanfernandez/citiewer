import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  normalizeSearch,
  safeWebUrl,
  filterBusinesses,
  BUSINESS_GROUPS,
  type BusinessDataset,
} from "../src/city/businesses.ts";
import {
  associateBusinessBuildings,
  analyzeBusinessBuildings,
} from "../src/city/businessBuildings.ts";
import {
  normalizeStreet,
  sameStreet,
  parseBusinessAddress,
  normalizePostcode,
} from "../src/city/businessAddresses.ts";
import { BusinessHighlights } from "../src/city/businessLayer.ts";
import { Vector2 } from "three";
import type { Buildings, Context } from "../src/types.ts";
// @ts-ignore Node-only preparation module.
import { prepareBusinesses } from "../scripts/prepare_businesses.mjs";

const raw = JSON.parse(
  readFileSync(
    new URL(
      "../research/santa-isabel/santa-isabel-overture-places.geojson",
      import.meta.url,
    ),
    "utf8",
  ),
);
const data: BusinessDataset = JSON.parse(
  readFileSync(
    new URL("../public/data/businesses.json", import.meta.url),
    "utf8",
  ),
);

test("published data matches the extraction, preserves source IDs and has valid groups and coordinates", () => {
  const result = prepareBusinesses(raw);
  assert.deepEqual(data.places, result.places);
  assert.equal(data.sourceCount, raw.features.length);
  assert.equal(data.sourceCount, data.places.length + data.duplicateCount);
  assert.equal(new Set(data.places.map((p) => p.id)).size, data.places.length);
  assert.equal(
    new Set(data.places.flatMap((p) => p.sourceIds)).size,
    raw.features.length,
  );
  for (const place of data.places) {
    assert.ok(place.name.trim());
    assert.ok(BUSINESS_GROUPS.some((group) => group.id === place.group));
    assert.ok(place.coordinates.every(Number.isFinite));
    assert.ok(
      place.coordinates[0] >= -46.233 && place.coordinates[0] <= -46.221,
    );
    assert.ok(
      place.coordinates[1] >= -23.325 && place.coordinates[1] <= -23.314,
    );
    assert.ok(place.sources.length);
    assert.equal(typeof place.addressParts.freeform, "string");
    for (const url of [...place.websites, ...place.socials])
      assert.ok(safeWebUrl(url));
  }
});
test("name search ignores accents, case and punctuation, and combines category filters", () => {
  assert.equal(normalizeSearch("  São-José!  "), "sao jose");
  const a = {
    ...data.places[0],
    name: "Farmácia São José",
    group: "health" as const,
  };
  const b = {
    ...data.places[1],
    name: "Café São José",
    group: "food" as const,
  };
  assert.deepEqual(filterBusinesses([a, b], "SAO jose", "health"), [a]);
  assert.equal(filterBusinesses([a, b], "São", "all").length, 2);
  assert.equal(filterBusinesses([a, b], "zzzz", "all").length, 0);
  assert.equal(filterBusinesses([a, b], "   ", "all").length, 2);
});
test("links accept websites and reject executable schemes and credential URLs", () => {
  assert.equal(safeWebUrl("example.com"), "https://example.com/");
  for (const value of [
    "javascript:alert(1)",
    "data:text/html,test",
    "file:///test",
    "https://user:pass@example.com",
    "not a url",
  ])
    assert.equal(safeWebUrl(value), null);
});
test("deduplication merges nearby exact matches but preserves branches and differently named places", () => {
  const feature = (
    id: string,
    name: string,
    lon: number,
    address = "Rua A, 1",
  ) => ({
    id,
    geometry: { type: "Point", coordinates: [lon, -23.32] },
    properties: {
      names: { primary: name },
      addresses: [{ freeform: address }],
      phones: ["+551146561000"],
      websites: ["javascript:alert(1)", "example.com"],
    },
  });
  const result = prepareBusinesses({
    features: [
      feature("a", "Loja São João", -46.228),
      feature("b", "Loja Sao Joao", -46.22801),
      feature("c", "Loja São João", -46.229),
      feature("d", "Outra loja", -46.228),
      feature("e", "Loja São João", -46.228, "Rua A, 2"),
    ],
  });
  assert.equal(result.places.length, 4);
  assert.equal(result.duplicateCount, 1);
  const match = result.places.find((place: any) => place.id === "a");
  assert.deepEqual(match.sourceIds, ["a", "b"]);
  assert.deepEqual(match.websites, ["https://example.com/"]);
});
test("building highlights clear on disabling and building ID zero remains selectable", () => {
  const highlights = new BusinessHighlights();
  const buildings = buildingsFixture();
  buildings.features.forEach((feature) => {
    feature.properties.height = 5;
  });
  const fixture = {
    buildings,
    terrain: { foundationElevation: () => 650 },
  } as any;
  highlights.updateBuildings(fixture, (p) => new Vector2(p[0], p[1]), [0], 0);
  assert.equal(highlights.children.length, 1);
  const line = highlights.children[0] as any;
  assert.ok(
    Math.abs(line.geometry.getAttribute("position").getY(0) - 655.16) < 0.001,
  );
  assert.equal(line.material.depthTest, false);
  highlights.updateBuildings(fixture, (p) => new Vector2(p[0], p[1]), [], null);
  assert.equal(highlights.children.length, 0);
});

function buildingsFixture() {
  const rect = (id: number, x: number, y = 0) => ({
    type: "Feature",
    id,
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [x, y],
          [x + 0.0001, y],
          [x + 0.0001, y + 0.0001],
          [x, y + 0.0001],
          [x, y],
        ],
      ],
    },
  });
  return {
    type: "FeatureCollection",
    features: [rect(0, 0), rect(1, 0.0002)],
  } as Buildings;
}
const point = (id: string, x: number, y = 0.00005) => ({
  ...data.places[0],
  id,
  coordinates: [x, y] as [number, number],
  addressParts: {
    freeform: "Rua A, 10",
    locality: "Santa Isabel",
    region: "BR-SP",
    country: "BR",
    postcode: "07500-000",
  },
});
function roadsFixture(y = -0.00005): Context {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {
          kind: "road",
          name: "Rua A",
          class: "residential",
          width: 6,
        },
        geometry: {
          type: "LineString",
          coordinates: [
            [-0.0005, y],
            [0.0005, y],
          ],
        },
      },
    ],
  };
}
test("points within a building share its click target, including two businesses in one building", () => {
  const matches = associateBusinessBuildings(
    [point("a", 0.00005), point("b", 0.00008)],
    buildingsFixture(),
    roadsFixture(),
  );
  assert.equal(matches.get("a")?.buildingId, 0);
  assert.equal(matches.get("b")?.buildingId, 0);
  assert.equal(matches.get("a")?.kind, "inside");
});
test("nearby matching is limited and ambiguous points between buildings remain unassigned", () => {
  const matches = associateBusinessBuildings(
    [point("near", -0.00003), point("between", 0.00015), point("far", -0.0002)],
    buildingsFixture(),
    roadsFixture(),
  );
  assert.equal(matches.get("near")?.kind, "nearby");
  assert.ok(matches.get("near")!.distance < 8);
  assert.equal(matches.has("between"), false);
  assert.equal(matches.has("far"), false);
});
test("holes exclude inner courtyards, multipolygons work, and overlapping buildings remain ambiguous", () => {
  const buildings = buildingsFixture();
  const outer = buildings.features[0].geometry as GeoJSON.Polygon;
  outer.coordinates.push([
    [0.00003, 0.00003],
    [0.00007, 0.00003],
    [0.00007, 0.00007],
    [0.00003, 0.00007],
    [0.00003, 0.00003],
  ]);
  assert.equal(
    associateBusinessBuildings(
      [point("hole", 0.00005)],
      buildings,
      roadsFixture(),
      0,
    ).size,
    0,
  );
  buildings.features[1].geometry = {
    type: "MultiPolygon",
    coordinates: [
      (buildings.features[1].geometry as GeoJSON.Polygon).coordinates,
    ],
  };
  assert.equal(
    associateBusinessBuildings(
      [point("multi", 0.00025)],
      buildings,
      roadsFixture(),
    ).get("multi")?.buildingId,
    1,
  );
  buildings.features.push({ ...buildings.features[1], id: 2 });
  assert.equal(
    associateBusinessBuildings(
      [point("overlap", 0.00025)],
      buildings,
      roadsFixture(),
    ).size,
    0,
  );
});

test("Brazilian street abbreviations, accents, particles and dates normalize without conflating street types", () => {
  assert.ok(
    sameStreet(
      normalizeStreet("Av. da República"),
      normalizeStreet("Avenida República"),
    ),
  );
  assert.ok(
    sameStreet(
      normalizeStreet("Av. Cel. Bertoldo"),
      normalizeStreet("Avenida Coronel Bertoldo"),
    ),
  );
  assert.ok(
    sameStreet(
      normalizeStreet("R. 7 de Setembro"),
      normalizeStreet("Rua Sete de Setembro"),
    ),
  );
  assert.ok(
    sameStreet(
      normalizeStreet("Rua 21 de Abril"),
      normalizeStreet("Rua Vinte e Um de Abril"),
    ),
  );
  assert.ok(
    sameStreet(
      normalizeStreet("Rua XV de Novembro"),
      normalizeStreet("Rua Quinze de Novembro"),
    ),
  );
  assert.equal(
    sameStreet(
      normalizeStreet("Rua República"),
      normalizeStreet("Avenida República"),
    ),
    false,
  );
  assert.equal(
    sameStreet(
      normalizeStreet("Rua Fernanda"),
      normalizeStreet("Rua Fernanda Maggi"),
    ),
    false,
  );
});
test("house numbers are separated from date-based street names and commercial unit numbers", () => {
  const address = point("a", 0.00005).addressParts;
  const a = parseBusinessAddress({
    ...address,
    freeform: "R. 7 de Setembro, 682 - Sala 04",
  });
  assert.equal(a.number, "682");
  assert.equal(a.street.name, "sete setembro");
  assert.equal(
    parseBusinessAddress({ ...address, freeform: "Rua 7 de Setembro" }).number,
    "",
  );
  assert.equal(
    parseBusinessAddress({
      ...address,
      freeform: "Rua Sete de Setembro 682 Loja 4",
    }).number,
    "682",
  );
  assert.equal(
    parseBusinessAddress({
      ...address,
      freeform: "Av. República, 122A, Loja 3",
    }).number,
    "122a",
  );
  assert.equal(
    parseBusinessAddress({ ...address, freeform: "Av. República, 10-20" })
      .number,
    "10-20",
  );
  assert.equal(normalizePostcode("7500000"), normalizePostcode("07500-000"));
});
test("missing addresses, foreign cities and unknown streets cannot inherit a building from position alone", () => {
  const p = point("a", 0.00005);
  assert.equal(
    analyzeBusinessBuildings(
      [{ ...p, addressParts: undefined } as any],
      buildingsFixture(),
      roadsFixture(),
    ).issues.get(p.id),
    "missing-address",
  );
  for (const [parts, expected] of [
    [{ freeform: "" }, "missing-address"],
    [{ locality: "São Paulo" }, "different-city"],
    [{ region: "RJ" }, "different-city"],
    [{ freeform: "Rua Inexistente, 10" }, "unknown-street"],
  ] as const) {
    const result = analyzeBusinessBuildings(
      [{ ...p, addressParts: { ...p.addressParts, ...parts } }],
      buildingsFixture(),
      roadsFixture(),
    );
    assert.equal(result.matches.size, 0);
    assert.equal(result.issues.get(p.id), expected);
  }
});
test("an address on a distant street blocks even a point inside an unrelated building", () => {
  const roads = roadsFixture();
  roads.features.push({
    ...roads.features[0],
    properties: { ...roads.features[0].properties, name: "Rua B" },
    geometry: {
      type: "LineString",
      coordinates: [
        [-0.0005, 0.001],
        [0.0005, 0.001],
      ],
    },
  });
  const p = point("a", 0.00005);
  p.addressParts.freeform = "Rua B, 10";
  const result = analyzeBusinessBuildings([p], buildingsFixture(), roads);
  assert.equal(result.matches.size, 0);
  assert.equal(result.issues.get(p.id), "street-position-conflict");
});
test("frontage rejects a nearby street separated from the building's actual nearest road", () => {
  const roads = roadsFixture();
  roads.features.push({
    ...roads.features[0],
    properties: { ...roads.features[0].properties, name: "Rua B" },
    geometry: {
      type: "LineString",
      coordinates: [
        [0.00026, -0.0005],
        [0.00026, 0.0005],
      ],
    },
  });
  const p = point("a", 0.00005);
  p.addressParts.freeform = "Rua B, 10";
  const result = analyzeBusinessBuildings([p], buildingsFixture(), roads);
  assert.equal(result.matches.size, 0);
  assert.equal(result.issues.get(p.id), "building-street-conflict");
});
test("an association cannot cross a road or jump to a neighbor without a house number", () => {
  const p = point("a", 0.00005, -0.00004);
  const crossed = analyzeBusinessBuildings(
    [p],
    buildingsFixture(),
    roadsFixture(-0.00002),
  );
  assert.equal(crossed.issues.get(p.id), "across-street");
  const noNumber = point("b", -0.00003);
  noNumber.addressParts.freeform = "Rua A";
  const missing = analyzeBusinessBuildings(
    [noNumber],
    buildingsFixture(),
    roadsFixture(),
  );
  assert.equal(missing.issues.get(noNumber.id), "missing-number");
});
test("coincident geocodes with conflicting numbers stay unassigned; multiple units at one address remain possible", () => {
  const a = point("a", 0.00005),
    b = point("b", 0.00005);
  b.addressParts.freeform = "Rua A, 20";
  const result = analyzeBusinessBuildings(
    [a, b],
    buildingsFixture(),
    roadsFixture(),
  );
  assert.equal(result.matches.size, 0);
  assert.equal(result.issues.get(a.id), "shared-position");
  b.addressParts.freeform = "Rua A, 10, Loja 2";
  assert.equal(
    analyzeBusinessBuildings([a, b], buildingsFixture(), roadsFixture()).matches
      .size,
    2,
  );
});
test("explicit building numbers corroborate only exact addresses and reject conflicting numbers", () => {
  const buildings = buildingsFixture();
  buildings.features[0].properties.address = {
    street: "Rua A",
    houseNumber: "10",
    postcode: "07500-000",
    source: "OpenStreetMap",
  };
  const p = point("a", 0.00005);
  const matching = analyzeBusinessBuildings([p], buildings, roadsFixture());
  assert.equal(matching.matches.get(p.id)?.numberMatched, true);
  p.addressParts.freeform = "Rua A, 12";
  const conflicting = analyzeBusinessBuildings([p], buildings, roadsFixture());
  assert.equal(conflicting.matches.size, 0);
  assert.equal(conflicting.issues.get(p.id), "building-address-conflict");
  p.addressParts.freeform = "Rua A, 10";
  p.addressParts.postcode = "12345-000";
  assert.equal(
    analyzeBusinessBuildings([p], buildings, roadsFixture()).issues.get(p.id),
    "building-address-conflict",
  );
});
test("an address without a street type cannot choose between identically named avenues and streets", () => {
  const roads = roadsFixture();
  roads.features.push({
    ...roads.features[0],
    properties: { ...roads.features[0].properties, name: "Avenida A" },
  });
  const p = point("a", 0.00005);
  p.addressParts.freeform = "A, 10";
  assert.equal(
    analyzeBusinessBuildings([p], buildingsFixture(), roads).issues.get(p.id),
    "ambiguous-street",
  );
});
test("the local catalog has a decision for every record and rejects the known city-centroid lodging record", () => {
  const buildings = JSON.parse(
    readFileSync(
      new URL("../public/data/buildings.json", import.meta.url),
      "utf8",
    ),
  );
  const context = JSON.parse(
    readFileSync(
      new URL("../public/data/context.json", import.meta.url),
      "utf8",
    ),
  );
  const result = analyzeBusinessBuildings(data.places, buildings, context);
  assert.equal(result.matches.size + result.issues.size, data.places.length);
  const lodging = data.places.find(
    (p) => p.name === "Sítio Vitória Pousada Eventos",
  )!;
  assert.equal(result.matches.has(lodging.id), false);
  assert.equal(result.issues.get(lodging.id), "missing-address");
  for (const [id, match] of result.matches) {
    assert.ok(match.street);
    const place = data.places.find((p) => p.id === id)!;
    assert.ok(
      sameStreet(
        parseBusinessAddress(place.addressParts).street,
        normalizeStreet(match.street),
      ),
    );
    assert.ok(match.distance <= 8);
  }
});
