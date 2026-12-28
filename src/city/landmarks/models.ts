import * as THREE from "three";
import { ModelBuilder } from "./modelBuilder.ts";
import type { LandmarkPlacement } from "./registry";

const IVORY = "#eee5ce",
  GOLD = "#c6a46a",
  BLUE = "#536e89",
  STONE = "#d7d3c7",
  RED = "#ad393e";

function framedArch(
  b: ModelBuilder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw = 0,
) {
  b.arch("moldura do vitral", x, y, z, w, h, GOLD, yaw);
  b.arch(
    "vitral azul",
    x + Math.sin(yaw) * 0.12,
    y + 0.16,
    z + Math.cos(yaw) * 0.12,
    w - 0.28,
    h - 0.28,
    BLUE,
    yaw,
  );
  const sx = Math.sin(yaw),
    sz = Math.cos(yaw);
  b.box(
    "montante do vitral",
    x + sx * 0.27,
    y + h * 0.43,
    z + sz * 0.27,
    0.07,
    h * 0.7,
    0.05,
    IVORY,
    [0, yaw, 0],
  );
  b.box(
    "travessa do vitral",
    x + sx * 0.28,
    y + h * 0.44,
    z + sz * 0.28,
    w * 0.8,
    0.07,
    0.06,
    IVORY,
    [0, yaw, 0],
  );
}

export function createChurchModel(
  p: LandmarkPlacement,
  foundationDepth: number,
) {
  const b = new ModelBuilder();
  const w = p.width * 0.96,
    d = p.depth * 0.95,
    front = d / 2,
    body = 11.8,
    level = 0.7;
  b.box(
    "embasamento de pedra",
    0,
    -foundationDepth / 2,
    0,
    w + 0.5,
    foundationDepth,
    d + 0.5,
    "#b7b2a4",
  );
  b.box(
    "plataforma da igreja",
    0,
    level / 2,
    0,
    w + 0.7,
    level,
    d + 0.7,
    STONE,
  );
  b.box("nave principal", 0, body / 2 + level, 0, w, body, d, IVORY);
  b.roof(
    "telhado de duas águas",
    w + 0.5,
    d + 0.4,
    body + level,
    3.9,
    0,
    "#b97654",
  );
  b.box("fachada principal", 0, 6.8, front + 0.04, w, 12.2, 0.45, IVORY);
  b.roof("frontão triangular", w + 0.4, 0.45, 12.9, 4.7, front + 0.05, IVORY);
  for (const y of [level + 0.35, 5.8, 12.7])
    b.box("cimalha dourada", 0, y, front + 0.35, w + 0.65, 0.2, 0.45, GOLD);
  for (const x of [-w / 2 + 0.25, -w * 0.17, w * 0.17, w / 2 - 0.25])
    b.box(
      "pilastra da fachada",
      x,
      6.6,
      front + 0.33,
      0.28,
      12,
      0.3,
      "#f8eed7",
    );
  b.arch("portal de entrada", 0, level + 0.1, front + 0.4, 3.2, 4.15, GOLD);
  b.arch(
    "porta de madeira",
    0,
    level + 0.2,
    front + 0.52,
    2.85,
    3.85,
    "#574d41",
  );
  b.arch(
    "bandeira azul da porta",
    0,
    level + 2.75,
    front + 0.65,
    2.65,
    1.2,
    BLUE,
  );
  b.box("folha da porta", 0, level + 1.4, front + 0.7, 0.08, 2.6, 0.08, GOLD);
  for (const x of [-w * 0.39, -w * 0.21, w * 0.21, w * 0.39])
    framedArch(b, x, 7.15, front + 0.4, 1.15, 3.25);
  for (const x of [-w * 0.39, w * 0.39])
    framedArch(b, x, level + 0.3, front + 0.42, 1.25, 3.4);
  b.disc("moldura da rosácea", 0, 9, front + 0.57, 1.35, GOLD);
  b.disc("rosácea azul", 0, 9, front + 0.65, 1.15, BLUE);
  b.add("anel da rosácea", new THREE.TorusGeometry(0.84, 0.035, 5, 24), IVORY, [
    0,
    9,
    front + 0.76,
  ]);
  for (let i = 0; i < 8; i++)
    b.box("raio da rosácea", 0, 9, front + 0.79, 0.055, 2.15, 0.05, IVORY, [
      0,
      0,
      (i * Math.PI) / 4,
    ]);
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const z = -d * 0.37 + i * d * 0.18;
      framedArch(
        b,
        side * (w / 2 + 0.04),
        5.5,
        z,
        1.45,
        3.9,
        (side * Math.PI) / 2,
      );
      b.box(
        "contraforte lateral",
        side * (w / 2 + 0.12),
        5.8,
        z - 1.7,
        0.5,
        10.5,
        0.6,
        "#e2d8c2",
      );
    }
  // A single central tower, with the clock below the three tall belfry slots.
  const tw = w * 0.22,
    tz = front - 1.05;
  b.box("torre central", 0, 21.55, tz, tw, 17.4, 3.1, "#f2e8d1");
  for (const y of [17.3, 24.2, 30.35])
    b.box("cornija da torre", 0, y, tz, tw + 0.4, 0.23, 3.55, GOLD);
  framedArch(b, 0, 14.45, tz + 1.58, 1.2, 2.8);
  b.arch("nicho da torre", 0, 19.05, tz + 1.6, 0.9, 2.0, GOLD);
  b.arch("nicho claro", 0, 19.2, tz + 1.72, 0.65, 1.7, "#dfd1b2");
  b.disc("aro do relógio", 0, 22.65, tz + 1.66, 0.75, GOLD);
  b.disc("mostrador do relógio", 0, 22.65, tz + 1.75, 0.61, "#f8f3df");
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    b.box(
      "marca do relógio",
      Math.sin(angle) * 0.5,
      22.65 + Math.cos(angle) * 0.5,
      tz + 1.84,
      0.055,
      0.11,
      0.04,
      "#4d5a61",
      [0, 0, -angle],
    );
  }
  b.box(
    "ponteiro do relógio",
    0.12,
    22.8,
    tz + 1.89,
    0.055,
    0.51,
    0.05,
    "#435260",
    [0, 0, -0.65],
  );
  b.box(
    "ponteiro curto",
    -0.14,
    22.65,
    tz + 1.9,
    0.38,
    0.055,
    0.05,
    "#435260",
    [0, 0, -0.2],
  );
  for (const side of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    for (const x of [-tw * 0.29, 0, tw * 0.29]) {
      const px = Math.cos(side) * x + Math.sin(side) * 1.6;
      const pz = tz - Math.sin(side) * x + Math.cos(side) * 1.6;
      b.arch("abertura do campanário", px, 25, pz, 0.57, 4.6, "#4e5c58", side);
      for (let i = 0; i < 12; i++)
        b.box(
          "veneziana do campanário",
          px + Math.sin(side) * 0.12,
          25.25 + i * 0.3,
          pz + Math.cos(side) * 0.12,
          0.53,
          0.07,
          0.07,
          "#a6a992",
          [0, side, 0],
        );
    }
  }
  b.roof("cobertura da torre", tw + 0.5, 3.65, 30.55, 1.3, tz, "#d8c7a7");
  b.box("cruz da torre", 0, 32.45, tz, 0.13, 1.7, 0.13, "#7f8e78");
  b.box("braço da cruz", 0, 32.75, tz, 0.95, 0.13, 0.13, "#7f8e78");
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2, -w * 0.24, w * 0.24]) {
    const y = Math.abs(x) > w * 0.4 ? 14.1 : 16;
    b.box("pináculo da fachada", x, y, front + 0.1, 0.3, 1.1, 0.3, GOLD);
    b.add("ponta do pináculo", new THREE.ConeGeometry(0.23, 0.65, 4), GOLD, [
      x,
      y + 0.8,
      front + 0.1,
    ]);
  }
  for (let i = 0; i < 6; i++) {
    const z = front + 0.8 + (5 - i) * 0.4;
    const top = ((i + 1) * level) / 6;
    b.box("degrau da entrada", 0, top / 2, z, 5.2, top, 0.46, STONE);
  }
  const group = b.finish("Igreja Matriz de Santa Isabel");
  group.userData.kind = "matriz";
  return group;
}

export function createTownHallModel(
  p: LandmarkPlacement,
  foundationDepth: number,
) {
  const b = new ModelBuilder();
  const w = p.width * 0.95,
    d = p.depth * 0.93,
    f = d / 2,
    platform = 0.9;
  const white = "#eeeae0",
    base = "#5f6970",
    glass = "#526971";
  b.box(
    "embasamento do paço",
    0,
    -foundationDepth / 2,
    0,
    w + 0.3,
    foundationDepth,
    d + 0.3,
    base,
  );
  b.box(
    "plataforma de acesso",
    0,
    platform / 2,
    0,
    w + 0.5,
    platform,
    d + 0.5,
    base,
  );
  b.box("volume administrativo", 0, 4.75, 0, w, 7.7, d, white);
  b.box("sóculo cinza", 0, 1.1, 0, w + 0.08, 1, d + 0.08, base);
  for (const side of [-1, 1]) {
    b.box(
      "faixa vermelha lateral",
      side * (w / 2 + 0.03),
      2.15,
      0,
      0.1,
      0.45,
      d,
      RED,
    );
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 5; col++) {
        const z = -d * 0.35 + col * d * 0.17;
        b.box(
          "janela lateral",
          side * (w / 2 + 0.09),
          3.2 + row * 3.05,
          z,
          0.08,
          1.7,
          1.5,
          glass,
        );
        b.box(
          "moldura lateral",
          side * (w / 2 + 0.15),
          3.2 + row * 3.05,
          z,
          0.08,
          1.8,
          0.08,
          "#cbd0ca",
        );
      }
  }
  b.box("platibanda superior", 0, 8.65, 0, w + 0.3, 0.4, d + 0.3, "#deded1");
  b.box("cobertura plana", 0, 8.51, 0, w - 0.45, 0.15, d - 0.45, "#bfc1b5");
  b.box("faixa vermelha da fachada", 0, 4.7, f + 0.08, w + 0.2, 1.05, 0.2, RED);
  b.box("faixa vermelha inferior", 0, 2.0, f + 0.1, w, 0.43, 0.17, RED);
  b.box("marquise superior", 0, 8.65, f + 0.9, w * 0.4, 0.48, 2.15, white);
  b.box("vão superior", 0, 6.7, f + 0.09, w * 0.35, 2.1, 0.15, glass);
  for (let i = 0; i < 11; i++)
    b.box(
      "brise da janela superior",
      -w * 0.17 + i * w * 0.034,
      6.7,
      f + 0.22,
      0.055,
      2.15,
      0.08,
      "#a3aaa3",
    );
  b.box("travessa superior", 0, 6.6, f + 0.23, w * 0.35, 0.09, 0.08, "#d4d8cd");
  b.box("entrada envidraçada", 0, 2.55, f + 0.12, w * 0.33, 2.8, 0.15, glass);
  for (const x of [-w * 0.165, 0, w * 0.165])
    b.box("caixilho da entrada", x, 2.55, f + 0.25, 0.1, 2.85, 0.08, "#b8c3be");
  b.box("marquise vermelha", 0, 4.8, f + 0.5, w * 0.48, 1.4, 1.05, RED);
  b.sign(
    "PAÇO MUNICIPAL\nPREFEITURA DE SANTA ISABEL",
    w * 0.4,
    1.12,
    [0, 4.8, f + 1.04],
    RED,
    "#fff4dd",
    43,
  );
  b.disc(
    "emblema municipal simplificado",
    -w * 0.29,
    4.75,
    f + 0.27,
    0.62,
    "#d8dfd5",
  );
  b.disc("centro do emblema", -w * 0.29, 4.75, f + 0.35, 0.44, "#607c68");
  b.box(
    "símbolo do paço",
    -w * 0.29,
    4.77,
    f + 0.44,
    0.45,
    0.4,
    0.06,
    "#eee5ce",
  );
  // The sloping access and its handrails are modeled, rather than painted on a façade.
  const rampLength = w * 0.55,
    angle = Math.atan2(platform, rampLength);
  b.box(
    "rampa de acesso",
    -w * 0.22,
    platform / 2,
    f + 2.1,
    rampLength,
    0.22,
    2.1,
    "#acb1a7",
    [0, 0, angle],
  );
  for (const z of [f + 1.15, f + 3.1]) {
    b.box(
      "corrimão da rampa",
      -w * 0.22,
      platform / 2 + 1,
      z,
      rampLength,
      0.075,
      0.075,
      "#c3cbc6",
      [0, 0, angle],
    );
    for (let i = 0; i < 7; i++) {
      const x = -w * 0.22 - rampLength / 2 + (i * rampLength) / 6;
      b.cylinder(
        "apoio do corrimão",
        x,
        (platform * i) / 6 + 0.5,
        z,
        0.035,
        1,
        "#c3cbc6",
      );
    }
  }
  for (let i = 0; i < 6; i++)
    b.box(
      "degrau lateral",
      w * 0.31,
      ((i + 1) * platform) / 12,
      f + 1 + (5 - i) * 0.38,
      w * 0.17,
      ((i + 1) * platform) / 6,
      0.42,
      "#b8bcb2",
    );
  for (let i = 0; i < 3; i++) {
    const x = w * 0.12 + i * w * 0.14,
      z = f + 4.2;
    b.cylinder("mastro de bandeira", x, 3.8, z, 0.045, 7.6, "#bfc6bd");
    const fx = x + 0.68,
      fy = i === 1 ? 7.2 : 6.65;
    b.box(
      "bandeira ilustrativa",
      fx,
      fy,
      z,
      1.35,
      0.9,
      0.035,
      i === 1 ? "#4c8060" : "#eee9db",
    );
    if (i === 1) {
      b.box(
        "losango da bandeira brasileira",
        fx,
        fy,
        z + 0.025,
        0.63,
        0.63,
        0.035,
        "#d9bb52",
        [0, 0, Math.PI / 4],
      );
      b.disc("centro azul da bandeira", fx, fy, z + 0.06, 0.2, "#42657a");
    } else if (i === 0) {
      for (let j = 0; j < 4; j++)
        b.box(
          "listra da bandeira paulista",
          fx,
          fy - 0.35 + j * 0.2,
          z + 0.03,
          1.35,
          0.09,
          0.025,
          "#596363",
        );
      b.box(
        "cantão vermelho",
        fx - 0.43,
        fy + 0.22,
        z + 0.05,
        0.5,
        0.43,
        0.025,
        RED,
      );
    } else
      b.box(
        "faixa municipal ilustrativa",
        fx,
        fy,
        z + 0.03,
        1.35,
        0.26,
        0.035,
        RED,
      );
  }
  const group = b.finish("Prefeitura Municipal de Santa Isabel");
  group.userData.kind = "prefeitura";
  return group;
}

export function createChurchStaircase(
  path: number[][],
  ground: (x: number, z: number) => number,
) {
  const b = new ModelBuilder();
  for (let segment = 1; segment < path.length; segment++) {
    const a = path[segment - 1],
      c = path[segment];
    const dx = c[0] - a[0],
      dz = c[1] - a[1],
      length = Math.hypot(dx, dz),
      yaw = Math.atan2(dx, dz);
    const steps = Math.ceil(length / 0.95),
      nx = dz / length,
      nz = -dx / length;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps,
        x = a[0] + dx * t,
        z = a[1] + dz * t;
      const top =
        Math.max(
          ground(x, z),
          ground(x + nx * 3, z + nz * 3),
          ground(x - nx * 3, z - nz * 3),
        ) + 0.18;
      b.box(
        "degrau da escadaria",
        x,
        top - 0.4,
        z,
        6.5,
        0.8,
        length / steps + 0.035,
        "#c8c5b9",
        [0, yaw, 0],
      );
      for (const side of [-1, 1]) {
        const ex = x + nx * side * 3.25,
          ez = z + nz * side * 3.25;
        b.box(
          "mureta da escadaria",
          ex,
          top + 0.12,
          ez,
          0.24,
          0.7,
          length / steps + 0.05,
          "#dedacf",
          [0, yaw, 0],
        );
        if (i % 2 === 0)
          b.cylinder(
            "balaústre branco",
            ex,
            top + 0.82,
            ez,
            0.095,
            0.9,
            "#f0ebdd",
          );
        b.box(
          "corrimão branco",
          ex,
          top + 1.3,
          ez,
          0.35,
          0.13,
          length / steps + 0.07,
          "#eee9dc",
          [0, yaw, 0],
        );
      }
    }
  }
  const group = b.finish("Escadaria da Igreja Matriz");
  group.userData.kind = "matriz";
  return group;
}
