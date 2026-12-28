import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CameraNavigation,
  smoothEase,
  nearestBearing,
  NAVIGATION_OPTIONS,
} from "../src/city/navigation.ts";

function fixture(reduced = false) {
  const calls: Record<string, any>[] = [];
  const listeners = new Map<string, Set<Function>>();
  const state = { zoom: 16.5, bearing: 179, moving: false };
  const map = {
    getZoom: () => state.zoom,
    getBearing: () => state.bearing,
    isMoving: () => state.moving,
    easeTo: (options: Record<string, any>) => {
      calls.push(options);
      state.moving = true;
      return map;
    },
    on: (type: string, handler: Function) => {
      const set = listeners.get(type) ?? new Set();
      set.add(handler);
      listeners.set(type, set);
      return map;
    },
    off: (type: string, handler: Function) => {
      listeners.get(type)?.delete(handler);
      return map;
    },
  };
  const emit = (type: string, event = {}) =>
    listeners.get(type)?.forEach((fn) => fn(event));
  const navigation = new CameraNavigation(map as any, () => reduced);
  return { calls, state, listeners, emit, navigation };
}

test("rapid zoom clicks accumulate their destination rather than reading an unfinished frame", () => {
  const f = fixture();
  f.navigation.zoom(0.7);
  f.navigation.zoom(0.7);
  f.navigation.zoom(0.7);
  assert.ok(Math.abs(f.calls.at(-1)!.zoom - 18.6) < 1e-9);
  assert.equal(new Set(f.calls.map((c) => c.easeId)).size, 1);
  f.navigation.zoom(-0.7);
  assert.ok(Math.abs(f.calls.at(-1)!.zoom - 17.9) < 1e-9);
  f.navigation.dispose();
});

test("interleaving rotation and zoom keeps both pending targets and takes the shortest bearing path", () => {
  const f = fixture();
  f.navigation.zoom(0.7);
  f.navigation.rotate(15);
  f.navigation.rotate(15);
  assert.equal(f.calls.at(-1)!.bearing, 209);
  assert.equal(f.calls.at(-1)!.zoom, 17.2);
  assert.equal(nearestBearing(179, -179), 181);
  assert.equal(nearestBearing(-179, 179), -181);
  f.navigation.north();
  assert.equal(f.calls.at(-1)!.zoom, 17.2);
  f.navigation.dispose();
});

test("zoom targets are clamped and real gestures reset unfinished button targets", () => {
  const f = fixture();
  f.navigation.zoom(100);
  assert.equal(f.calls.at(-1)!.zoom, 19.5);
  f.navigation.zoom(-100);
  assert.equal(f.calls.at(-1)!.zoom, 15);
  f.state.zoom = 17;
  f.emit("movestart", { originalEvent: { type: "wheel" } });
  f.navigation.zoom(0.5);
  assert.equal(f.calls.at(-1)!.zoom, 17.5);
  f.state.moving = false;
  f.state.zoom = 18;
  f.emit("moveend");
  f.navigation.zoom(0.5);
  assert.equal(f.calls.at(-1)!.zoom, 18.5);
  f.navigation.dispose();
});

test("transitions stay on one camera path and do not defer an elevation correction until the end", () => {
  const f = fixture();
  f.navigation.transition(
    { center: [-46.227, -23.3195], zoom: 18, bearing: -179, pitch: 60 },
    1400,
  );
  const call = f.calls.at(-1)!;
  assert.equal(call.bearing, 181);
  assert.equal(call.zoom, 18);
  assert.equal(call.freezeElevation, false);
  assert.equal(call.duration, 1400);
  assert.equal(call.essential, false);
  f.navigation.dispose();
});

test("motion preferences and disposal are respected", () => {
  const f = fixture(true);
  f.navigation.zoom(0.7);
  f.navigation.rotate(15);
  f.navigation.north();
  assert.ok(f.calls.every((c) => c.duration === 0));
  f.navigation.dispose();
  assert.ok([...f.listeners.values()].every((set) => set.size === 0));
});

test("easing is monotone and bounded; gestures cannot change pitch or snap north unexpectedly", () => {
  assert.equal(smoothEase(0), 0);
  assert.equal(smoothEase(1), 1);
  for (let i = 1; i <= 100; i++)
    assert.ok(smoothEase(i / 100) >= smoothEase((i - 1) / 100));
  assert.equal(NAVIGATION_OPTIONS.pitchWithRotate, false);
  assert.equal(NAVIGATION_OPTIONS.bearingSnap, 0);
  assert.deepEqual(NAVIGATION_OPTIONS.scrollZoom, { around: "center" });
  assert.equal(NAVIGATION_OPTIONS.cancelPendingTileRequestsWhileZooming, false);
});
