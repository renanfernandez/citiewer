import type { BusinessAddress } from "./businessAddresses";

export const BUSINESS_GROUPS = [
  { id: "food", label: "Alimentação", color: "#b07646" },
  { id: "shopping", label: "Lojas", color: "#7c688d" },
  { id: "services", label: "Serviços", color: "#4f7887" },
  { id: "beauty", label: "Beleza e bem-estar", color: "#ad6e84" },
  { id: "health", label: "Saúde", color: "#4d8b79" },
  { id: "vehicles", label: "Automóveis e transporte", color: "#77734f" },
  { id: "education", label: "Educação", color: "#7c844c" },
  { id: "leisure", label: "Lazer e hospedagem", color: "#648b9a" },
  { id: "community", label: "Cultura e instituições", color: "#937159" },
  { id: "other", label: "Outros locais", color: "#7b8272" },
] as const;
export type BusinessGroup = (typeof BUSINESS_GROUPS)[number]["id"];
export interface Business {
  id: string;
  name: string;
  coordinates: [number, number];
  group: BusinessGroup;
  category: string;
  address: string;
  addressParts: BusinessAddress;
  phones: string[];
  websites: string[];
  socials: string[];
  emails: string[];
  confidence: number | null;
  sources: { dataset: string; license: string; updated: string | null }[];
  sourceIds: string[];
}
export interface BusinessDataset {
  release: string;
  sourceCount: number;
  duplicateCount: number;
  places: Business[];
}
export function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
export function safeWebUrl(value: string): string | null {
  try {
    const input = value.trim();
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`,
    );
    if (
      !["http:", "https:"].includes(url.protocol) ||
      !url.hostname.includes(".") ||
      url.username ||
      url.password
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
const ROOT_GROUPS: Record<string, BusinessGroup> = {
  food_and_drink: "food",
  shopping: "shopping",
  services_and_business: "services",
  lifestyle_services: "beauty",
  health_care: "health",
  travel_and_transportation: "vehicles",
  education: "education",
  sports_and_recreation: "leisure",
  lodging: "leisure",
  arts_and_entertainment: "leisure",
  cultural_and_historic: "community",
  community_and_government: "community",
};
export function businessGroup(root: string): BusinessGroup {
  return ROOT_GROUPS[root] ?? "other";
}
export function groupInfo(group: BusinessGroup) {
  return BUSINESS_GROUPS.find((item) => item.id === group)!;
}
export function filterBusinesses(
  places: Business[],
  query: string,
  group: string,
) {
  const terms = normalizeSearch(query).split(" ").filter(Boolean);
  return places.filter(
    (place) =>
      (group === "all" || place.group === group) &&
      terms.every((term) => normalizeSearch(place.name).includes(term)),
  );
}
