import type {
  FeatureCollection,
  Polygon,
  MultiPolygon,
  Geometry,
} from "geojson";
import type { TerrainModel } from "./city/terrain";

export interface BuildingProperties {
  name: string;
  height: number;
  levels: number;
  estimated: boolean;
  category: string;
  seed: number;
  source: string;
  groundElevation?: number;
  modelKind?: "matriz" | "prefeitura";
  modelDetails?: string;
  referenceUrl?: string;
  address?: {
    street: string;
    houseNumber: string;
    postcode: string;
    source: string;
  };
}
export type Buildings = FeatureCollection<
  Polygon | MultiPolygon,
  BuildingProperties
>;
export type Context = FeatureCollection<
  Geometry,
  {
    kind: string;
    name: string;
    class: string;
    width: number;
    aliases?: string[];
  }
>;
export type Surfaces = FeatureCollection<
  Polygon | MultiPolygon,
  {
    surface: string;
    class: string;
    widthMeters: number;
    sourceId: string | number;
  }
>;
export interface Landmark {
  id: string;
  name: string;
  coordinates: [number, number];
  category: string;
}
export interface CityData {
  buildings: Buildings;
  context: Context;
  landmarks: Landmark[];
  terrain: TerrainModel;
  surfaces: Surfaces;
}
export interface ViewOptions {
  buildings: boolean;
  trees: boolean;
  traffic: boolean;
  labels: boolean;
  afternoon: boolean;
}
export interface CityStats {
  buildings: number;
  trees: number;
}
export const CENTER: [number, number] = [-46.227, -23.3195];
export const BOUNDS: [[number, number], [number, number]] = [
  [-46.233, -23.325],
  [-46.221, -23.314],
];
