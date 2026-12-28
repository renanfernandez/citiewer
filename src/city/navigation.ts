import type maplibregl from "maplibre-gl";

export const NAVIGATION_LIMITS = { minZoom: 15, maxZoom: 19.5, maxPitch: 68 };
export function smoothEase(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return 1 - (1 - x) ** 3;
}
export function nearestBearing(current: number, target: number) {
  return current + ((((target - current) % 360) + 540) % 360) - 180;
}

export const NAVIGATION_OPTIONS: Partial<maplibregl.MapOptions> = {
  ...NAVIGATION_LIMITS,
  bearingSnap: 0,
  pitchWithRotate: false,
  touchPitch: false,
  aroundCenter: false,
  scrollZoom: { around: "center" },
  touchZoomRotate: { around: "center" },
  dragPan: {
    linearity: 0.2,
    maxSpeed: 850,
    deceleration: 2600,
    easing: smoothEase,
  },
  renderWorldCopies: false,
  centerClampedToGround: true,
  cancelPendingTileRequestsWhileZooming: false,
};

type NavigationMap = Pick<
  maplibregl.Map,
  "getZoom" | "getBearing" | "easeTo" | "on" | "off" | "isMoving"
>;
export class CameraNavigation {
  private map: NavigationMap;
  private reducedMotion: () => boolean;
  private zoomTarget: number | undefined;
  private bearingTarget: number | undefined;
  private settled = () => {
    if (!this.map.isMoving()) this.clearTargets();
  };
  private userStarted = (event: { originalEvent?: unknown }) => {
    if (event.originalEvent) this.clearTargets();
  };

  constructor(map: NavigationMap, reducedMotion: () => boolean) {
    this.map = map;
    this.reducedMotion = reducedMotion;
    map.on("moveend", this.settled);
    map.on("movestart", this.userStarted);
  }
  private clearTargets() {
    this.zoomTarget = undefined;
    this.bearingTarget = undefined;
  }
  private animate(target: maplibregl.EaseToOptions, duration: number) {
    this.map.easeTo({
      ...target,
      duration: this.reducedMotion() ? 0 : duration,
      easing: smoothEase,
      easeId: "miniature-navigation",
      freezeElevation: false,
      essential: false,
    });
  }
  zoom(delta: number) {
    this.zoomTarget = Math.max(
      NAVIGATION_LIMITS.minZoom,
      Math.min(
        NAVIGATION_LIMITS.maxZoom,
        (this.zoomTarget ?? this.map.getZoom()) + delta,
      ),
    );
    this.animate(
      {
        zoom: this.zoomTarget,
        ...(this.bearingTarget === undefined
          ? {}
          : { bearing: this.bearingTarget }),
      },
      600,
    );
  }
  rotate(delta: number) {
    this.bearingTarget = nearestBearing(
      this.map.getBearing(),
      (this.bearingTarget ?? this.map.getBearing()) + delta,
    );
    this.animate(
      {
        bearing: this.bearingTarget,
        ...(this.zoomTarget === undefined ? {} : { zoom: this.zoomTarget }),
      },
      650,
    );
  }
  north() {
    this.bearingTarget = nearestBearing(this.map.getBearing(), 0);
    this.animate(
      {
        bearing: this.bearingTarget,
        ...(this.zoomTarget === undefined ? {} : { zoom: this.zoomTarget }),
      },
      850,
    );
  }
  transition(target: maplibregl.EaseToOptions, duration = 1400) {
    this.clearTargets();
    const options = { ...target };
    if (options.zoom !== undefined)
      options.zoom = Math.max(
        NAVIGATION_LIMITS.minZoom,
        Math.min(NAVIGATION_LIMITS.maxZoom, options.zoom),
      );
    if (options.bearing !== undefined)
      options.bearing = nearestBearing(this.map.getBearing(), options.bearing);
    this.animate(options, duration);
  }
  dispose() {
    this.map.off("moveend", this.settled);
    this.map.off("movestart", this.userStarted);
    this.clearTargets();
  }
}
