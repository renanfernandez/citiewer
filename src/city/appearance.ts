export const BUILDING_COLORS = [
  "#d9cbb1",
  "#e5dac6",
  "#c9c8b6",
  "#d5b99d",
  "#e9dec7",
  "#bec9bf",
  "#cfae96",
];
export const ROOF_COLORS = [
  "#b4785c",
  "#a86d56",
  "#a19d8a",
  "#c18c69",
  "#7d9591",
  "#b5a080",
];
export const LEAF_COLORS = [
  "#6c8c60",
  "#859d6d",
  "#9aa875",
  "#577f66",
  "#789a78",
];

export interface LightingLook {
  sunColor: string;
  sunIntensity: number;
  skyColor: string;
  bounceColor: string;
  ambientIntensity: number;
  fillColor: string;
  fillIntensity: number;
  sunPosition: [number, number, number];
  exposure: number;
  shadowOpacity: number;
  shadowRadius: number;
  hillshadeDirection: number;
  map: {
    ground: string;
    road: string;
    path: string;
    curb: string;
    pavement: string;
    park: string;
    wood: string;
    water: string;
    bank: string;
    markings: string;
    shade: string;
    highlight: string;
  };
}

const MORNING: LightingLook = {
  sunColor: "#fff2da",
  sunIntensity: 3.15,
  skyColor: "#dfeaf3",
  bounceColor: "#c2b69c",
  ambientIntensity: 1.65,
  fillColor: "#d8e7f0",
  fillIntensity: 0.45,
  sunPosition: [480, 930, -650],
  exposure: 1.08,
  shadowOpacity: 0.24,
  shadowRadius: 3.2,
  hillshadeDirection: 36.45,
  map: {
    ground: "#ded8c7",
    road: "#939c99",
    path: "#c5b79b",
    curb: "#aaa99a",
    pavement: "#e7dfcf",
    park: "#a5b783",
    wood: "#8fa87b",
    water: "#80a9a6",
    bank: "#b7c4a4",
    markings: "#eee8cd",
    shade: "#8d978f",
    highlight: "#f3edda",
  },
};
const AFTERNOON: LightingLook = {
  sunColor: "#ffd0a0",
  sunIntensity: 3.5,
  skyColor: "#d5dce8",
  bounceColor: "#bb9a7c",
  ambientIntensity: 1.35,
  fillColor: "#bbcde1",
  fillIntensity: 0.5,
  sunPosition: [-780, 430, -340],
  exposure: 1.03,
  shadowOpacity: 0.3,
  shadowRadius: 4,
  hillshadeDirection: 293.55,
  map: {
    ground: "#dfcdb1",
    road: "#a3998c",
    path: "#c9ad88",
    curb: "#b5a38b",
    pavement: "#e9d7b9",
    park: "#b1b37c",
    wood: "#9ba271",
    water: "#8eaea0",
    bank: "#c2bd98",
    markings: "#f2dfb8",
    shade: "#9294a1",
    highlight: "#ffe5bc",
  },
};

export function lightingLook(afternoon: boolean): LightingLook {
  return afternoon ? AFTERNOON : MORNING;
}

export function shadowQuality(maxTextureSize: number, compact: boolean) {
  return {
    extent: 900,
    mapSize: Math.min(maxTextureSize, compact ? 2048 : 4096),
  };
}
