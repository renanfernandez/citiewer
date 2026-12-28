import { normalizeSearch } from "./businesses.ts";

export interface BusinessAddress {
  freeform: string;
  locality: string;
  region: string;
  postcode: string;
  country: string;
}
export interface StreetName {
  kind: string;
  name: string;
}
const KINDS: Record<string, string> = {
  r: "rua",
  rua: "rua",
  av: "avenida",
  avda: "avenida",
  avenida: "avenida",
  pca: "praca",
  praca: "praca",
  est: "estrada",
  estrada: "estrada",
  rod: "rodovia",
  rodovia: "rodovia",
  trav: "travessa",
  tv: "travessa",
  travessa: "travessa",
  al: "alameda",
  alameda: "alameda",
  ladeira: "ladeira",
  viela: "viela",
};
const TITLES: Record<string, string> = {
  cel: "coronel",
  dr: "doutor",
  dra: "doutora",
  prof: "professor",
  profa: "professora",
  pres: "presidente",
  pref: "prefeito",
  ver: "vereador",
  sgt: "sargento",
  cap: "capitao",
  mal: "marechal",
  sta: "santa",
  sto: "santo",
  pe: "padre",
};
const DAYS: Record<string, string> = {
  "1": "primeiro",
  "2": "dois",
  "3": "tres",
  "4": "quatro",
  "5": "cinco",
  "6": "seis",
  "7": "sete",
  "8": "oito",
  "9": "nove",
  "10": "dez",
  "11": "onze",
  "12": "doze",
  "13": "treze",
  "14": "quatorze",
  "15": "quinze",
  "16": "dezesseis",
  "17": "dezessete",
  "18": "dezoito",
  "19": "dezenove",
  "20": "vinte",
  "21": "vinte um",
  "22": "vinte dois",
  "23": "vinte tres",
  "24": "vinte quatro",
  "25": "vinte cinco",
  "26": "vinte seis",
  "27": "vinte sete",
  "28": "vinte oito",
  "29": "vinte nove",
  "30": "trinta",
  "31": "trinta um",
  xv: "quinze",
};
const MONTHS = new Set([
  "janeiro",
  "fevereiro",
  "marco",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
]);
export function normalizeStreet(value: string): StreetName {
  const tokens = normalizeSearch(value).split(" ").filter(Boolean);
  const kind = KINDS[tokens[0]] ?? "";
  if (kind) tokens.shift();
  const words = tokens
    .filter((token) => !["de", "da", "do", "das", "dos", "e"].includes(token))
    .map((token) => TITLES[token] ?? token);
  if (MONTHS.has(words[1]) && DAYS[words[0]]) words[0] = DAYS[words[0]];
  return { kind, name: words.join(" ") };
}
export function sameStreet(a: StreetName, b: StreetName) {
  return (
    !!a.name && a.name === b.name && (!a.kind || !b.kind || a.kind === b.kind)
  );
}
export function normalizeHouseNumber(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s/g, "")
    .replace(/^0+(?=\d)/, "");
}
export function normalizePostcode(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 8
    ? digits
    : digits.length === 7
      ? digits.padStart(8, "0")
      : "";
}
export function parseBusinessAddress(address?: BusinessAddress) {
  const raw = address?.freeform?.trim() ?? "";
  // Commas separate the house number from date-based street names; unit numbers stay in the suffix.
  const numbered = raw.match(
    /^(.*?)(?:,\s*|\s+(?:n[ºo°.]*\s*)?)(\d+[a-z]?(?:\s*[-/]\s*\d+[a-z]?)?)(?=\s*(?:$|[,;\-]|(?:loja|sala|bloco|apto|andar|centro)\b))/i,
  );
  const streetText = (numbered?.[1] ?? raw.split(/[,;|]/)[0])
    .replace(/[\s,-]+s\s*\/\s*n\b.*$/i, "")
    .trim();
  return {
    street: normalizeStreet(streetText),
    number: numbered?.[2] ? normalizeHouseNumber(numbered[2]) : "",
    streetText,
  };
}
export function isLocalAddress(address: BusinessAddress) {
  const city = normalizeSearch(address.locality).replace(
    /\s+(?:sp|sao paulo)$/,
    "",
  );
  const region = normalizeSearch(address.region);
  const country = normalizeSearch(address.country);
  return (
    (!city || city === "santa isabel") &&
    (!region || ["sp", "br sp", "sao paulo"].includes(region)) &&
    (!country || ["br", "brasil", "brazil"].includes(country))
  );
}
