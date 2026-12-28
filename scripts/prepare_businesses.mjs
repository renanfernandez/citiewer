import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import {
  businessGroup,
  normalizeSearch,
  safeWebUrl,
} from "../src/city/businesses.ts";

const unique = (values) => [...new Set(values.filter(Boolean))];
const strings = (value) =>
  Array.isArray(value)
    ? value
        .filter((item) => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
function distance(a, b) {
  const lat = ((a[1] + b[1]) * Math.PI) / 360;
  return Math.hypot((a[0] - b[0]) * Math.cos(lat), a[1] - b[1]) * 111195;
}
export function prepareBusinesses(collection) {
  const places = [];
  const candidates = new Map();
  for (const feature of collection.features) {
    const p = feature.properties ?? {};
    const name = p.names?.primary?.trim();
    const coordinates = feature.geometry?.coordinates;
    if (
      !name ||
      feature.geometry?.type !== "Point" ||
      !Array.isArray(coordinates) ||
      coordinates.length !== 2 ||
      !coordinates.every(Number.isFinite) ||
      Math.abs(coordinates[0]) > 180 ||
      Math.abs(coordinates[1]) > 90
    )
      continue;
    const rawAddress =
      (p.addresses ?? []).find((a) => a.freeform || a.locality) ?? {};
    const addressParts = Object.fromEntries(
      ["freeform", "locality", "region", "postcode", "country"].map((key) => [
        key,
        typeof rawAddress[key] === "string" ? rawAddress[key].trim() : "",
      ]),
    );
    const address = [
      addressParts.freeform,
      addressParts.locality,
      addressParts.region,
      addressParts.postcode,
    ]
      .filter(Boolean)
      .join(" · ");
    const sources = (p.sources ?? [])
      .filter((s) => !s.property)
      .map((s) => ({
        dataset: s.dataset ?? "Overture",
        license: s.license ?? "",
        updated: s.update_time ?? null,
      }));
    const place = {
      id: String(feature.id),
      name,
      coordinates: coordinates.map((n) => Number(n.toFixed(7))),
      group: businessGroup(p.taxonomy?.hierarchy?.[0] ?? ""),
      category: p.basic_category ?? "",
      address,
      addressParts,
      phones: unique(
        strings(p.phones).filter((phone) =>
          /^\+?[\d\s().-]{6,30}$/.test(phone),
        ),
      ),
      websites: unique(strings(p.websites).map(safeWebUrl)),
      socials: unique(strings(p.socials).map(safeWebUrl)),
      emails: unique(
        strings(p.emails).filter((email) =>
          /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email),
        ),
      ),
      confidence: Number.isFinite(p.confidence)
        ? Math.max(0, Math.min(1, p.confidence))
        : null,
      sources,
      sourceIds: [String(feature.id)],
    };
    // Only merge same-name, same-address records within 25 m. Nearby branches stay separate.
    const key = `${normalizeSearch(name)}|${normalizeSearch(address)}`;
    const match = (candidates.get(key) ?? []).find(
      (item) => distance(item.coordinates, place.coordinates) <= 25,
    );
    if (match) {
      for (const field of [
        "phones",
        "websites",
        "socials",
        "emails",
        "sourceIds",
      ])
        match[field] = unique([...match[field], ...place[field]]);
      match.sources = [
        ...new Map(
          [...match.sources, ...place.sources].map((s) => [
            JSON.stringify(s),
            s,
          ]),
        ).values(),
      ];
      const scores = [match.confidence, place.confidence].filter(
        (value) => value !== null,
      );
      match.confidence = scores.length ? Math.max(...scores) : null;
    } else {
      places.push(place);
      candidates.set(key, [...(candidates.get(key) ?? []), place]);
    }
  }
  places.sort(
    (a, b) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id),
  );
  return {
    places,
    sourceCount: collection.features.length,
    duplicateCount: places.reduce(
      (sum, item) => sum + item.sourceIds.length - 1,
      0,
    ),
  };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = new URL("../", import.meta.url);
  const input = JSON.parse(
    readFileSync(
      new URL(
        "research/santa-isabel/santa-isabel-overture-places.geojson",
        root,
      ),
      "utf8",
    ),
  );
  const summary = JSON.parse(
    readFileSync(new URL("research/santa-isabel/summary.json", root), "utf8"),
  );
  const result = {
    release: summary.overture_release,
    ...prepareBusinesses(input),
  };
  writeFileSync(
    new URL("public/data/businesses.json", root),
    JSON.stringify(result),
  );
  console.log(
    `Preparados ${result.places.length} locais; ${result.duplicateCount} duplicatas consolidadas.`,
  );
}
