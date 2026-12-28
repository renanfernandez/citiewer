import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import maplibregl from "maplibre-gl";
import type {
  BuildingProperties,
  CityData,
  CityStats,
  Landmark,
  ViewOptions,
} from "../types";
import { CENTER } from "../types";
import { MiniatureLayer } from "./miniatureLayer";
import { resolveLandmarkPlacements } from "./landmarks/registry";
import { applyMapLook, surfaceGrain } from "./mapAppearance";
import { addSurfaceLayers } from "./surfaceLayers";
import { CameraNavigation, NAVIGATION_OPTIONS } from "./navigation";
import type { Business } from "./businesses";

export interface MapHandle {
  reset: () => void;
  zoom: (direction: number) => void;
  rotate: (degrees: number) => void;
  north: () => void;
  aerial: (enabled: boolean) => void;
  focus: (place: Landmark) => void;
  focusBusiness: (place: Business) => void;
}
interface Props {
  data: CityData;
  options: ViewOptions;
  onReady: (stats: CityStats) => void;
  onSelect: (building: BuildingProperties | null) => void;
  onPlaceSelect: (place: Landmark) => void;
  businessBuildingIds: number[];
  selectedBusinessBuildingId: number | null;
  onBusinessBuildingSelect: (buildingId: number) => void;
  onError: (message: string) => void;
}

export const CityMap = forwardRef<MapHandle, Props>(function CityMap(
  {
    data,
    options,
    onReady,
    onSelect,
    onPlaceSelect,
    businessBuildingIds,
    selectedBusinessBuildingId,
    onBusinessBuildingSelect,
    onError,
  },
  ref,
) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const navigation = useRef<CameraNavigation | null>(null);
  const miniature = useRef<MiniatureLayer | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const callbacks = useRef({
    onReady,
    onSelect,
    onPlaceSelect,
    onBusinessBuildingSelect,
    onError,
  });
  callbacks.current = {
    onReady,
    onSelect,
    onPlaceSelect,
    onBusinessBuildingSelect,
    onError,
  };
  const currentBusinessBuildings = useRef(businessBuildingIds);
  currentBusinessBuildings.current = businessBuildingIds;
  const currentBusinessBuildingId = useRef(selectedBusinessBuildingId);
  currentBusinessBuildingId.current = selectedBusinessBuildingId;
  const currentOptions = useRef(options);
  currentOptions.current = options;
  const placements = useMemo(
    () => resolveLandmarkPlacements(data.buildings, data.landmarks),
    [data.buildings, data.landmarks],
  );
  const visit = useCallback(
    (place: Pick<Landmark, "name" | "coordinates">, detailed = true) => {
      const model = detailed
        ? placements.find((p) => p.definition.placeName === place.name)
        : undefined;
      const compact =
        (container.current?.clientWidth ?? window.innerWidth) <= 760;
      const offset: [number, number] = compact
        ? [
            0,
            -Math.min(
              180,
              (container.current?.clientHeight ?? window.innerHeight) * 0.22,
            ),
          ]
        : model?.definition.kind === "matriz"
          ? [0, 100]
          : [0, 30];
      navigation.current?.transition(
        {
          center: model?.center ?? place.coordinates,
          zoom: compact
            ? model?.definition.kind === "matriz"
              ? 18
              : 18.2
            : model?.definition.kind === "matriz"
              ? 18.5
              : model
                ? 19.1
                : 18,
          pitch: compact ? 55 : model ? 60 : 62,
          bearing: model?.cameraBearing ?? -28,
          offset,
        },
        1800,
      );
    },
    [placements],
  );

  useImperativeHandle(
    ref,
    () => ({
      reset: () =>
        navigation.current?.transition(
          {
            center: CENTER,
            zoom: 16.5,
            pitch: 57,
            bearing: -28,
          },
          1500,
        ),
      zoom: (direction) => navigation.current?.zoom(direction),
      rotate: (degrees) => navigation.current?.rotate(degrees),
      north: () => navigation.current?.north(),
      aerial: (enabled) =>
        navigation.current?.transition(
          {
            pitch: enabled ? 0 : 57,
            bearing: enabled ? 0 : -28,
          },
          1200,
        ),
      focus: visit,
      focusBusiness: (place) => visit(place, false),
    }),
    [visit],
  );

  useEffect(() => {
    if (!container.current) return;
    let instance: maplibregl.Map;
    const elevationSource: maplibregl.RasterDEMSourceSpecification = {
      type: "raster-dem",
      tiles: [data.terrain.metadata.tileUrl],
      encoding: "terrarium",
      tileSize: data.terrain.metadata.tileSize,
      minzoom: data.terrain.metadata.zoom,
      maxzoom: data.terrain.metadata.zoom,
      bounds: data.terrain.metadata.bounds,
      attribution:
        '<a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Terrain Tiles / Mapzen · USGS</a>',
    };
    try {
      instance = new maplibregl.Map({
        ...NAVIGATION_OPTIONS,
        container: container.current,
        style: {
          version: 8,
          sources: {
            "terrain-dem": { ...elevationSource },
            "terrain-shading-dem": { ...elevationSource },
          },
          terrain: { source: "terrain-dem", exaggeration: 1 },
          layers: [
            {
              id: "ground",
              type: "background",
              paint: { "background-color": "#e8e3d3" },
            },
            {
              id: "terrain-shading",
              type: "hillshade",
              source: "terrain-shading-dem",
              paint: {
                "hillshade-exaggeration": 0.25,
                "hillshade-shadow-color": "#a8a78b",
                "hillshade-highlight-color": "#f5f1e4",
                "hillshade-accent-color": "#bdb99d",
                "hillshade-illumination-anchor": "map",
                "hillshade-illumination-direction": 315,
              },
            },
          ],
        },
        center: CENTER,
        zoom: 16.5,
        pitch: 57,
        bearing: -28,
        maxBounds: [
          [-46.242, -23.334],
          [-46.212, -23.305],
        ],
        canvasContextAttributes: { antialias: true },
        attributionControl: false,
        fadeDuration: 0,
      });
    } catch {
      callbacks.current.onError(
        "O navegador não conseguiu iniciar a visualização 3D. Verifique se a aceleração gráfica está habilitada.",
      );
      return;
    }
    map.current = instance;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    navigation.current = new CameraNavigation(instance, () => motion.matches);
    instance.scrollZoom.setWheelZoomRate(1 / 900);
    instance.scrollZoom.setZoomRate(1 / 180);
    instance.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: [
          "© OpenStreetMap contributors",
          "Overture Maps · Google / Microsoft / OSM",
          '<a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Locais: Overture Maps · fontes nas fichas</a>',
        ],
      }),
      "bottom-right",
    );
    instance.on("load", () => {
      try {
        instance.addSource("context", {
          type: "geojson",
          data: data.context,
          tolerance: 0,
          maxzoom: 20,
        });
        instance.addImage("road-grain", surfaceGrain());
        instance.addImage("grass-grain", surfaceGrain(true));
        instance.addLayer({
          id: "woods",
          type: "fill",
          source: "context",
          filter: ["==", ["get", "kind"], "wood"],
          paint: { "fill-color": "#a6b68a", "fill-opacity": 0.6 },
        });
        instance.addLayer({
          id: "parks",
          type: "fill",
          source: "context",
          filter: ["==", ["get", "kind"], "park"],
          paint: { "fill-color": "#b6c795" },
        });
        instance.addLayer({
          id: "vegetation-grain",
          type: "fill",
          source: "context",
          filter: ["in", ["get", "kind"], ["literal", ["park", "wood"]]],
          paint: { "fill-pattern": "grass-grain", "fill-opacity": 0.055 },
        });
        instance.addLayer({
          id: "park-edges",
          type: "line",
          source: "context",
          filter: ["==", ["get", "kind"], "park"],
          paint: {
            "line-color": "#86936e",
            "line-opacity": 0.3,
            "line-width": 1,
          },
        });
        addSurfaceLayers(instance, data.surfaces);
        applyMapLook(instance, currentOptions.current.afternoon);
        const hitBuildings = {
          ...data.buildings,
          features: data.buildings.features.map((feature) => {
            const model = placements.find(
              (p) => p.featureId === Number(feature.id),
            );
            const polygons =
              feature.geometry.type === "Polygon"
                ? [feature.geometry.coordinates]
                : feature.geometry.coordinates;
            const groundElevation = Math.max(
              ...polygons.map((p) => data.terrain.foundationElevation(p)),
            );
            const ring = polygons[0][0];
            const lng =
              (Math.min(...ring.map((p) => p[0])) +
                Math.max(...ring.map((p) => p[0]))) /
              2;
            const lat =
              (Math.min(...ring.map((p) => p[1])) +
                Math.max(...ring.map((p) => p[1]))) /
              2;
            return {
              ...feature,
              properties: {
                ...feature.properties,
                ...(model
                  ? {
                      name: model.definition.label,
                      height: model.definition.height,
                      category:
                        model.definition.kind === "matriz"
                          ? "religious"
                          : "public",
                      modelKind: model.definition.kind,
                      modelDetails: model.definition.details,
                      referenceUrl: model.definition.referenceUrl,
                    }
                  : {}),
                groundElevation,
                hitHeight:
                  (model?.definition.height ?? feature.properties.height) +
                  groundElevation -
                  data.terrain.atLngLat(lng, lat),
              },
            };
          }),
        };
        instance.addSource("buildings", {
          type: "geojson",
          data: hitBuildings,
          tolerance: 0,
          maxzoom: 20,
        });
        // Queryable at zero opacity, without drawing a second coincident building surface.
        instance.addLayer({
          id: "building-hit-area",
          type: "fill-extrusion",
          source: "buildings",
          paint: {
            "fill-extrusion-height": ["get", "hitHeight"],
            "fill-extrusion-color": "#e2ceb0",
            "fill-extrusion-opacity": 0,
          },
        });
        miniature.current = new MiniatureLayer(
          data,
          currentOptions.current,
          (stats) => callbacks.current.onReady(stats),
        );
        instance.addLayer(miniature.current);
        instance.addLayer({
          id: "selected-building",
          type: "line",
          source: "buildings",
          filter: ["==", ["id"], -1],
          paint: {
            "line-color": "#44664d",
            "line-width": 3,
            "line-opacity": 0.9,
          },
        });
        miniature.current.updateBusinesses(
          currentBusinessBuildings.current,
          currentBusinessBuildingId.current,
        );

        for (const place of data.landmarks) {
          const button = document.createElement("button");
          button.className = "place-marker";
          button.dataset.detailedModel = String(
            placements.some((p) => p.definition.placeName === place.name),
          );
          button.setAttribute("aria-label", `Visitar ${place.name}`);
          const dot = document.createElement("span");
          dot.className = "place-marker-dot";
          const label = document.createElement("span");
          label.className = "place-marker-label";
          label.textContent = place.name.replace(
            "Prefeitura Municipal de Santa Isabel",
            "Prefeitura Municipal",
          );
          button.append(dot, label);
          button.addEventListener("click", (event) => {
            event.stopPropagation();
            callbacks.current.onPlaceSelect(place);
          });
          button.style.display = currentOptions.current.labels ? "" : "none";
          const marker = new maplibregl.Marker({
            element: button,
            anchor: "bottom",
            offset: [0, -12],
          })
            .setLngLat(place.coordinates)
            .addTo(instance);
          markers.current.push(marker);
        }
        const updateMarkerVisibility = () => {
          for (const marker of markers.current) {
            const element = marker.getElement();
            element.style.visibility =
              element.dataset.detailedModel === "true" &&
              instance.getZoom() >= 18.6
                ? "hidden"
                : "visible";
          }
        };
        instance.on("zoom", updateMarkerVisibility);
        updateMarkerVisibility();
        instance.on("click", (event) => {
          if (!currentOptions.current.buildings) return;
          const feature = instance.queryRenderedFeatures(event.point, {
            layers: ["building-hit-area"],
          })[0];
          if (
            feature &&
            !feature.properties.modelKind &&
            currentBusinessBuildings.current.includes(Number(feature.id))
          ) {
            instance.setFilter("selected-building", ["==", ["id"], -1]);
            callbacks.current.onBusinessBuildingSelect(Number(feature.id));
            return;
          }
          instance.setFilter("selected-building", [
            "==",
            ["id"],
            feature?.id ?? -1,
          ]);
          callbacks.current.onSelect(
            feature ? (feature.properties as BuildingProperties) : null,
          );
        });
        instance.on("mousemove", (event) => {
          const hit =
            currentOptions.current.buildings &&
            instance.queryRenderedFeatures(event.point, {
              layers: ["building-hit-area"],
            }).length > 0;
          instance.getCanvas().style.cursor = hit ? "pointer" : "";
        });
        instance.on("webglcontextlost", () =>
          callbacks.current.onError(
            "A conexão com a placa gráfica foi interrompida. Recarregue a página para reabrir a maquete.",
          ),
        );
      } catch (error) {
        console.error(error);
        callbacks.current.onError(
          "Não foi possível montar a maquete. Tente recarregar a página.",
        );
      }
    });
    return () => {
      navigation.current?.dispose();
      navigation.current = null;
      markers.current.forEach((marker) => marker.remove());
      markers.current = [];
      instance.remove();
      map.current = null;
      miniature.current = null;
    };
  }, [data, placements, visit]);

  useEffect(() => {
    miniature.current?.updateBusinesses(
      businessBuildingIds,
      selectedBusinessBuildingId,
    );
  }, [businessBuildingIds, selectedBusinessBuildingId, options.buildings]);

  useEffect(() => {
    miniature.current?.update(options);
    markers.current.forEach((marker) => {
      marker.getElement().style.display = options.labels ? "" : "none";
    });
    const instance = map.current;
    if (instance?.getLayer("roads")) applyMapLook(instance, options.afternoon);
    if (instance?.getLayer("building-hit-area")) {
      instance.setLayoutProperty(
        "building-hit-area",
        "visibility",
        options.buildings ? "visible" : "none",
      );
      instance.setLayoutProperty(
        "selected-building",
        "visibility",
        options.buildings ? "visible" : "none",
      );
    }
  }, [options]);

  return (
    <div
      ref={container}
      className="city-canvas"
      aria-label="Maquete 3D interativa do centro de Santa Isabel. Arraste para navegar e use os controles para aproximar ou girar."
    />
  );
});
