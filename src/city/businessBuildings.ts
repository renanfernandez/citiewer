import type { Buildings, Context } from "../types.ts";
import type { Business } from "./businesses.ts";
import {
  isLocalAddress,
  normalizeStreet,
  sameStreet,
  parseBusinessAddress,
  normalizeHouseNumber,
  normalizePostcode,
  type StreetName,
} from "./businessAddresses.ts";

export interface BusinessBuilding {
  buildingId: number;
  kind: "inside" | "nearby";
  distance: number;
  center: [number, number];
  street: string;
  houseNumber: string;
  numberMatched: boolean;
}
export type AssociationIssue =
  | "missing-address"
  | "different-city"
  | "unknown-street"
  | "ambiguous-street"
  | "shared-position"
  | "street-position-conflict"
  | "no-building"
  | "building-address-conflict"
  | "building-street-conflict"
  | "across-street"
  | "missing-number"
  | "ambiguous-building";
export const ASSOCIATION_ISSUES: Record<AssociationIssue, string> = {
  "missing-address":
    "O cadastro não informa uma rua suficiente para conferir a construção.",
  "different-city":
    "O endereço informado aponta para outro município, estado ou país.",
  "unknown-street":
    "A rua do endereço não foi identificada com segurança no recorte do mapa.",
  "ambiguous-street":
    "O nome do endereço pode indicar mais de uma rua do mapa.",
  "shared-position":
    "Cadastros com endereços diferentes compartilham esta posição na base.",
  "street-position-conflict":
    "A posição cadastrada não é compatível com a rua do endereço.",
  "no-building":
    "Não há uma construção próxima que possa receber este cadastro com segurança.",
  "building-address-conflict":
    "O endereço da construção diverge do endereço do estabelecimento.",
  "building-street-conflict":
    "A construção próxima não apresenta proximidade compatível com a rua informada.",
  "across-street": "A associação por proximidade exigiria atravessar uma rua.",
  "missing-number":
    "Sem número no endereço, não associamos o ponto a um prédio vizinho.",
  "ambiguous-building":
    "Mais de uma construção permanece compatível; o vínculo foi suspenso.",
};
type XY = number[];
function segmentDistance(point: XY, a: XY, b: XY) {
  const sx = 111195 * Math.cos((point[1] * Math.PI) / 180);
  const x = (a[0] - point[0]) * sx,
    y = (a[1] - point[1]) * 111195;
  const dx = (b[0] - a[0]) * sx,
    dy = (b[1] - a[1]) * 111195;
  const t = Math.max(
    0,
    Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)),
  );
  return Math.hypot(x + t * dx, y + t * dy);
}
function inRing(point: XY, ring: XY[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j];
    if (segmentDistance(point, a, b) < 0.02) return true;
    if (
      a[1] > point[1] !== b[1] > point[1] &&
      point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]
    )
      inside = !inside;
  }
  return inside;
}
function polygonDistance(point: XY, polygon: XY[][]) {
  if (
    inRing(point, polygon[0]) &&
    !polygon.slice(1).some((ring) => inRing(point, ring))
  )
    return 0;
  return Math.min(
    ...polygon.flatMap((ring) =>
      ring.slice(1).map((p, i) => segmentDistance(point, ring[i], p)),
    ),
  );
}

type RoadSegment = { a: XY; b: XY; key: string; name: string };
function cross(a: XY, b: XY, c: XY) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}
function intersects(a: XY, b: XY, c: XY, d: XY) {
  return (
    Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0])) <=
      Math.min(Math.max(a[0], b[0]), Math.max(c[0], d[0])) &&
    Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1])) <=
      Math.min(Math.max(a[1], b[1]), Math.max(c[1], d[1])) &&
    cross(a, b, c) * cross(a, b, d) <= 0 &&
    cross(c, d, a) * cross(c, d, b) <= 0
  );
}
function edgeDistance(a: XY, b: XY, c: XY, d: XY) {
  return intersects(a, b, c, d)
    ? 0
    : Math.min(
        segmentDistance(a, c, d),
        segmentDistance(b, c, d),
        segmentDistance(c, a, b),
        segmentDistance(d, a, b),
      );
}
function streetKey(street: StreetName) {
  return `${street.kind}|${street.name}`;
}
function roadIndex(context: Context) {
  const streets = new Map<
    string,
    { name: string; names: StreetName[]; segments: RoadSegment[] }
  >();
  const segments: RoadSegment[] = [];
  for (const feature of context.features) {
    const p = feature.properties;
    if (
      p.kind !== "road" ||
      ["footway", "steps", "path", "cycleway"].includes(p.class) ||
      feature.geometry.type !== "LineString"
    )
      continue;
    const name = normalizeStreet(p.name),
      key = p.name ? streetKey(name) : "";
    const road = streets.get(key) ?? { name: p.name, names: [], segments: [] };
    if (key) {
      road.names.push(name, ...(p.aliases ?? []).map(normalizeStreet));
      streets.set(key, road);
    }
    for (let i = 1; i < feature.geometry.coordinates.length; i++) {
      const segment = {
        a: feature.geometry.coordinates[i - 1],
        b: feature.geometry.coordinates[i],
        key,
        name: p.name,
      };
      road.segments.push(segment);
      segments.push(segment);
    }
  }
  return { streets, segments };
}

// No geocoding/interpolation: address evidence can reject a geometric link, never move it far away.
export function analyzeBusinessBuildings(
  places: Business[],
  buildings: Buildings,
  context: Context,
  maxDistance = 8,
) {
  const roads = roadIndex(context);
  const parsed = new Map(
    places.map((place) => [place.id, parseBusinessAddress(place.addressParts)]),
  );
  const positionGroups = new Map<string, Business[]>();
  for (const place of places) {
    const key = place.coordinates.map((n) => n.toFixed(6)).join(",");
    positionGroups.set(key, [...(positionGroups.get(key) ?? []), place]);
  }
  const sharedPositions = new Set<string>();
  for (const group of positionGroups.values()) {
    const addresses = group.map((place) => parsed.get(place.id)!);
    const conflicting = addresses.some(
      (a, i) =>
        a.street.name &&
        addresses
          .slice(i + 1)
          .some(
            (b) =>
              b.street.name &&
              (!sameStreet(a.street, b.street) ||
                (a.number && b.number && a.number !== b.number)),
          ),
    );
    if (conflicting) group.forEach((place) => sharedPositions.add(place.id));
  }
  const index = buildings.features.map((feature) => {
    const polygons =
      feature.geometry.type === "Polygon"
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates;
    const vertices = polygons.flatMap((polygon) => polygon[0]);
    const west = Math.min(...vertices.map((p) => p[0])),
      east = Math.max(...vertices.map((p) => p[0]));
    const south = Math.min(...vertices.map((p) => p[1])),
      north = Math.max(...vertices.map((p) => p[1]));
    return {
      id: Number(feature.id),
      polygons,
      west,
      east,
      south,
      north,
      center: [(west + east) / 2, (south + north) / 2] as [number, number],
      address: feature.properties.address,
    };
  });
  const frontageCache = new Map<number, Map<string, number>>();
  function frontages(building: (typeof index)[number]) {
    const cached = frontageCache.get(building.id);
    if (cached) return cached;
    const result = new Map<string, number>();
    const dy = 25 / 111195,
      dx = dy / Math.cos((building.center[1] * Math.PI) / 180);
    const nearby = roads.segments.filter(
      (s) =>
        Math.min(s.a[0], s.b[0]) <= building.east + dx &&
        Math.max(s.a[0], s.b[0]) >= building.west - dx &&
        Math.min(s.a[1], s.b[1]) <= building.north + dy &&
        Math.max(s.a[1], s.b[1]) >= building.south - dy,
    );
    for (const segment of nearby)
      for (const polygon of building.polygons) {
        const ring = polygon[0];
        for (let i = 1; i < ring.length; i++) {
          const distance = edgeDistance(
            ring[i - 1],
            ring[i],
            segment.a,
            segment.b,
          );
          result.set(
            segment.key,
            Math.min(result.get(segment.key) ?? Infinity, distance),
          );
        }
      }
    frontageCache.set(building.id, result);
    return result;
  }
  const matches = new Map<string, BusinessBuilding>();
  const issues = new Map<string, AssociationIssue>();
  for (const place of places) {
    const address = parsed.get(place.id)!;
    if (
      !place.addressParts?.freeform ||
      !address.street.name ||
      (!address.street.kind && address.street.name === "santa isabel")
    ) {
      issues.set(place.id, "missing-address");
      continue;
    }
    if (!isLocalAddress(place.addressParts)) {
      issues.set(place.id, "different-city");
      continue;
    }
    if (sharedPositions.has(place.id)) {
      issues.set(place.id, "shared-position");
      continue;
    }
    const streetCandidates = [...roads.streets.entries()].filter(([, road]) =>
      road.names.some((name) => sameStreet(address.street, name)),
    );
    if (!streetCandidates.length) {
      issues.set(place.id, "unknown-street");
      continue;
    }
    if (streetCandidates.length !== 1) {
      issues.set(place.id, "ambiguous-street");
      continue;
    }
    const [key, street] = streetCandidates[0];
    const pointStreetDistance = Math.min(
      ...street.segments.map((s) =>
        segmentDistance(place.coordinates, s.a, s.b),
      ),
    );
    const nearestRoad = Math.min(
      ...roads.segments.map((s) =>
        segmentDistance(place.coordinates, s.a, s.b),
      ),
    );
    if (pointStreetDistance > 40 || pointStreetDistance > nearestRoad + 18) {
      issues.set(place.id, "street-position-conflict");
      continue;
    }
    const [lng, lat] = place.coordinates;
    const dy = maxDistance / 111195,
      dx = dy / Math.cos((lat * Math.PI) / 180);
    const candidates = index
      .filter(
        (item) =>
          lng >= item.west - dx &&
          lng <= item.east + dx &&
          lat >= item.south - dy &&
          lat <= item.north + dy,
      )
      .map((item) => ({
        ...item,
        distance: Math.min(
          ...item.polygons.map((polygon) =>
            polygonDistance(place.coordinates, polygon),
          ),
        ),
      }))
      .filter((item) => item.distance <= maxDistance)
      .sort((a, b) => a.distance - b.distance || a.id - b.id);
    if (!candidates.length) {
      issues.set(place.id, "no-building");
      continue;
    }
    function rejection(
      building: (typeof candidates)[number],
    ): AssociationIssue | null {
      const known = building.address;
      if (
        known &&
        (!street.names.some((name) =>
          sameStreet(normalizeStreet(known.street), name),
        ) ||
          (known.houseNumber &&
            address.number &&
            normalizeHouseNumber(known.houseNumber) !== address.number) ||
          (normalizePostcode(known.postcode) &&
            normalizePostcode(place.addressParts.postcode) &&
            normalizePostcode(known.postcode) !==
              normalizePostcode(place.addressParts.postcode)))
      )
        return "building-address-conflict";
      const distances = frontages(building);
      const reference = distances.get(key) ?? Infinity;
      if (reference > 20 || reference > Math.min(...distances.values()) + 10)
        return "building-street-conflict";
      if (building.distance > 0 && !address.number) return "missing-number";
      if (
        building.distance > 0 &&
        (pointStreetDistance < 2 ||
          roads.segments.some(
            (s) =>
              intersects(place.coordinates, building.center, s.a, s.b) &&
              segmentDistance(place.coordinates, s.a, s.b) > 1 &&
              segmentDistance(building.center, s.a, s.b) > 1,
          ))
      )
        return "across-street";
      return null;
    }
    // A point inside a contradictory footprint is not redirected to a neighbor.
    const firstIssue = rejection(candidates[0]);
    if (candidates[0].distance === 0 && firstIssue) {
      issues.set(place.id, firstIssue);
      continue;
    }
    const valid = candidates.filter((candidate) => !rejection(candidate));
    const best = valid[0];
    const next = valid[1];
    if (
      !best ||
      (next &&
        (best.distance === 0
          ? next.distance === 0
          : next.distance - best.distance < 3))
    ) {
      issues.set(
        place.id,
        best ? "ambiguous-building" : (firstIssue ?? "no-building"),
      );
      continue;
    }
    matches.set(place.id, {
      buildingId: best.id,
      kind: best.distance === 0 ? "inside" : "nearby",
      distance: best.distance,
      center: best.center,
      street: street.name,
      houseNumber: address.number,
      numberMatched: !!(
        address.number &&
        best.address?.houseNumber &&
        normalizeHouseNumber(best.address.houseNumber) === address.number
      ),
    });
  }
  return { matches, issues };
}

export function associateBusinessBuildings(
  places: Business[],
  buildings: Buildings,
  context: Context,
  maxDistance = 8,
) {
  return analyzeBusinessBuildings(places, buildings, context, maxDistance)
    .matches;
}
