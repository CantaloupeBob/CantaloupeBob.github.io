import {
  DoubleSide,
  Color,
  LinearSRGBColorSpace,
  ShaderMaterial,
  Vector3,
  type IUniform,
} from "three";
import { INTRO, PALETTES, type Palette } from "../config";

// ─── Shared uniforms ──────────────────────────────────────────────────────────
// Every city material references these same uniform objects, so updating a
// value here (time, intro clock, palette, focus) updates the whole scene.

const raw = (hex: string) => new Color().setStyle(hex, LinearSRGBColorSpace);

export const shared = {
  uTime: { value: 0 },
  uIntro: { value: 0 },
  uBg: { value: raw(PALETTES.light.bg) },
  uBoard: { value: raw(PALETTES.light.board) },
  uPaper: { value: raw(PALETTES.light.paper) },
  uInk: { value: raw(PALETTES.light.ink) },
  uLineAlpha: { value: PALETTES.light.lineAlpha },
  uWater: { value: raw(PALETTES.light.water) },
  uLand: { value: raw(PALETTES.light.land) },
  uSand: { value: raw(PALETTES.light.sand) },
  /** xz = focus centre, z component = clear radius around it. */
  uFocus: { value: new Vector3(0, 0, 20) },
  uFocusAmt: { value: 0 },
};

export function applyPalette(p: Palette) {
  shared.uBg.value.setStyle(p.bg, LinearSRGBColorSpace);
  shared.uBoard.value.setStyle(p.board, LinearSRGBColorSpace);
  shared.uPaper.value.setStyle(p.paper, LinearSRGBColorSpace);
  shared.uInk.value.setStyle(p.ink, LinearSRGBColorSpace);
  shared.uLineAlpha.value = p.lineAlpha;
  shared.uWater.value.setStyle(p.water, LinearSRGBColorSpace);
  shared.uLand.value.setStyle(p.land, LinearSRGBColorSpace);
  shared.uSand.value.setStyle(p.sand, LinearSRGBColorSpace);
}

export const rawColor = raw;

// ─── GLSL chunks ─────────────────────────────────────────────────────────────

const TRANSFORM = /* glsl */ `
uniform float uIntro;
uniform float uTime;
#ifdef INSTANCED
attribute vec3 aOffset;
attribute vec3 aSize;
attribute vec2 aAnim;
#endif
#ifdef MOVING
attribute vec4 aMove;
#endif
varying vec3 vWorld;
varying float vLocalY;
varying float vHeight;
varying float vSeed;

vec4 cityTransform(vec3 pos) {
  vec3 p = pos;
  vSeed = 0.0;
#ifdef INSTANCED
  float r = clamp((uIntro - aAnim.x) / RISE, 0.0, 1.0);
  r = 1.0 - pow(1.0 - r, 3.0);
  vSeed = aAnim.y;
  #ifdef GROW_UNIFORM
  vec3 s = aSize * r;
  #else
  vec3 s = aSize * vec3(1.0, r, 1.0);
  #endif
  p = pos * s;
  vLocalY = p.y;
  vHeight = s.y;
  vec3 off = aOffset;
  #ifdef MOVING
  float d = mod(aMove.w * uTime + aAnim.y * aMove.z, aMove.z);
  off += vec3(aMove.x, 0.0, aMove.y) * d;
  #endif
  p = r <= 0.001 ? off : p + off;
#endif
  vec4 world = modelMatrix * vec4(p, 1.0);
#ifndef INSTANCED
  vLocalY = world.y;
  vHeight = 1000.0;
#endif
  vWorld = world.xyz;
  return projectionMatrix * viewMatrix * world;
}
`;

const FOCUS = /* glsl */ `
uniform vec3 uFocus;
uniform float uFocusAmt;
float focusFade(vec3 w) {
  float d = length(w.xz - uFocus.xy);
  return smoothstep(uFocus.z, uFocus.z * 1.5 + 4.0, d) * uFocusAmt;
}
`;

// ─── Solid (fill) material ───────────────────────────────────────────────────

export interface CityMaterialOptions {
  instanced?: boolean;
  moving?: boolean;
  growUniform?: boolean;
  floors?: boolean;
  base?: "paper" | "board" | "land";
  /** Mix this much of the ink colour into the fill (follows the palette). */
  inkTint?: number;
  lineAlpha?: number;
}

export type SolidMaterial = ShaderMaterial & {
  uniforms: { uTint: IUniform<Color>; uTintAmt: IUniform<number> };
};

function defines(o: CityMaterialOptions) {
  const d: Record<string, string | number> = { RISE: INTRO.rise.toFixed(2) };
  if (o.instanced) d.INSTANCED = 1;
  if (o.moving) d.MOVING = 1;
  if (o.growUniform) d.GROW_UNIFORM = 1;
  if (o.floors) d.FLOORS = 1;
  return d;
}

export function makeSolidMaterial(o: CityMaterialOptions = {}): SolidMaterial {
  return new ShaderMaterial({
    defines: defines(o),
    uniforms: {
      ...shared,
      uBase:
        o.base === "board" ? shared.uBoard : o.base === "land" ? shared.uLand : shared.uPaper,
      uTint: o.inkTint ? shared.uInk : { value: new Color(1, 1, 1) },
      uTintAmt: { value: o.inkTint ?? 0 },
    },
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    vertexShader: /* glsl */ `
      ${TRANSFORM}
      varying vec3 vNormalW;
      void main() {
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = cityTransform(position);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uInk;
      uniform vec3 uBg;
      uniform vec3 uTint;
      uniform float uTintAmt;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying float vLocalY;
      varying float vHeight;
      varying float vSeed;
      ${FOCUS}

      float gridLine(float x, float spacing) {
        float aa = fwidth(x);
        float d = abs(fract(x / spacing + 0.5) - 0.5) * spacing;
        float line = 1.0 - smoothstep(0.35 * aa, 1.3 * aa, d);
        // fade out before the pattern turns into moiré
        return line * (1.0 - smoothstep(spacing * 0.14, spacing * 0.4, aa));
      }

      void main() {
        vec3 n = normalize(vNormalW);
        vec3 L = normalize(vec3(-0.6, 1.0, 0.3));
        float tone = 0.72 + 0.28 * (dot(n, L) * 0.5 + 0.5);
        vec3 col = mix(uBase, uTint, uTintAmt) * tone;
      #ifdef FLOORS
        if (abs(n.y) < 0.5) {
          float fh = 0.42;
          float mask = step(fh * 0.6, vLocalY) * step(vLocalY, vHeight - fh * 0.4);
          float u = abs(n.x) > 0.5 ? vWorld.z : vWorld.x;
          float bays = gridLine(u, 0.28 + vSeed * 0.3) * step(0.4, vSeed) * 0.55;
          float ink = max(gridLine(vLocalY, fh), bays) * mask;
          col = mix(col, uInk, ink * 0.42);
        }
      #endif
        col = mix(col, uBg, focusFade(vWorld) * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }) as SolidMaterial;
}

// ─── Edge (line) material ────────────────────────────────────────────────────

export type LineMaterial = ShaderMaterial & {
  uniforms: {
    uTint: IUniform<Color>;
    uTintAmt: IUniform<number>;
    uAlpha: IUniform<number>;
  };
};

export function makeLineMaterial(o: CityMaterialOptions = {}): LineMaterial {
  return new ShaderMaterial({
    defines: defines(o),
    uniforms: {
      ...shared,
      uTint: { value: new Color(1, 1, 1) },
      uTintAmt: { value: 0 },
      uAlpha: { value: o.lineAlpha ?? 1 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      ${TRANSFORM}
      void main() { gl_Position = cityTransform(position); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      uniform vec3 uTint;
      uniform float uTintAmt;
      uniform float uLineAlpha;
      uniform float uAlpha;
      varying vec3 vWorld;
      ${FOCUS}
      void main() {
        vec3 col = mix(uInk, uTint, uTintAmt);
        gl_FragColor = vec4(col, uLineAlpha * uAlpha * (1.0 - focusFade(vWorld) * 0.72));
      }
    `,
  }) as LineMaterial;
}

// ─── Ground linework that draws itself during the intro ─────────────────────

export function makeDrawLineMaterial(alpha = 0.5): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared, uAlpha: { value: alpha } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uIntro;
      attribute vec3 aDraw;
      varying float vT;
      varying float vProg;
      varying vec3 vWorld;
      void main() {
        vT = aDraw.y;
        vProg = clamp((uIntro - aDraw.x) / aDraw.z, 0.0, 1.0);
        vec4 world = modelMatrix * vec4(position + vec3(0.0, 0.015, 0.0), 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      uniform float uLineAlpha;
      uniform float uAlpha;
      varying float vT;
      varying float vProg;
      varying vec3 vWorld;
      ${FOCUS}
      void main() {
        if (vT > vProg + 0.001) discard;
        gl_FragColor = vec4(uInk, uLineAlpha * uAlpha * (1.0 - focusFade(vWorld) * 0.6));
      }
    `,
  });
}

// ─── Water ripples ───────────────────────────────────────────────────────────

export function makeTickMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uIntro;
      uniform float uTime;
      attribute float aSeed;
      varying float vAlpha;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.35 + aSeed * 6.283) * 0.35;
        float reveal = clamp((uIntro - ${INTRO.details.toFixed(2)} - aSeed * ${INTRO.detailSpread.toFixed(2)}) / 0.6, 0.0, 1.0);
        float shimmer = 0.5 + 0.5 * sin(uTime * 0.8 + aSeed * 40.0);
        vAlpha = reveal * (0.25 + 0.55 * shimmer);
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      uniform float uLineAlpha;
      varying float vAlpha;
      varying vec3 vWorld;
      ${FOCUS}
      void main() {
        gl_FragColor = vec4(uInk, uLineAlpha * vAlpha * (1.0 - focusFade(vWorld) * 0.6));
      }
    `,
  });
}

// ─── Landscape ───────────────────────────────────────────────────────────────

const GRID_LINE = /* glsl */ `
float gridLine(float x, float spacing) {
  float aa = fwidth(x);
  float d = abs(fract(x / spacing + 0.5) - 0.5) * spacing;
  float line = 1.0 - smoothstep(0.35 * aa, 1.3 * aa, d);
  return line * (1.0 - smoothstep(spacing * 0.14, spacing * 0.4, aa));
}
`;

const LAND_RISE = /* glsl */ `
float landRise() {
  float r = clamp((uIntro - ${INTRO.ground.toFixed(2)}) / 1.7, 0.0, 1.0);
  return 1.0 - pow(1.0 - r, 3.0);
}
`;

/** Mountain heightfield drawn like a stacked-contour topographic model. */
export function makeTerrainMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared },
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      uniform float uIntro;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vH;
      ${LAND_RISE}
      void main() {
        vec3 p = position;
        vH = p.y;
        p.y = p.y * landRise() + 0.012;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBoard;
      uniform vec3 uPaper;
      uniform vec3 uLand;
      uniform vec3 uInk;
      uniform vec3 uBg;
      uniform float uLineAlpha;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vH;
      ${FOCUS}
      ${GRID_LINE}
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 L = normalize(vec3(-0.5, 0.9, 0.55));
        float shade = 0.8 + 0.2 * clamp(dot(n, L), 0.0, 1.0);
        // Paper strata: lowlands tinted, peaks fade to bare paper ("snow").
        float band = floor(vH / 1.5);
        float green = smoothstep(0.05, 0.6, vH) * (1.0 - smoothstep(5.5, 9.0, vH));
        vec3 col = mix(uBoard, uLand, green);
        col = mix(col, uPaper, smoothstep(7.5, 10.0, vH));
        col *= shade * (0.985 + 0.015 * mod(band, 2.0));
        float minor = gridLine(vWorld.y, 0.75);
        float major = gridLine(vWorld.y, 3.0);
        float lift = smoothstep(0.02, 0.25, vWorld.y);
        float ink = max(minor * 0.32, major * 0.7) * lift * uLineAlpha;
        col = mix(col, uInk, ink);
        col = mix(col, uBg, focusFade(vWorld) * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export type WaterKind = "river" | "ocean" | "beach" | "road";

/**
 * Flat water/sand surfaces. River uses aFlow (arc length, across -1..1) for
 * drifting current lines; ocean uses aFlow.x as distance from shore to draw
 * bathymetric contours; beach is stippled sand; road is the pale ribbon of
 * the organic streets draped over the terrain.
 */
export function makeWaterMaterial(kind: WaterKind): ShaderMaterial {
  return new ShaderMaterial({
    defines: { [kind.toUpperCase()]: 1 },
    uniforms: { ...shared },
    transparent: true,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: kind === "river" ? -6 : kind === "road" ? -4 : -3,
    vertexShader: /* glsl */ `
      uniform float uIntro;
      attribute vec2 aFlow;
      varying vec2 vFlow;
      varying vec3 vWorld;
      ${LAND_RISE}
      void main() {
        vFlow = aFlow;
        vec3 p = position;
        p.y = p.y * landRise() + 0.02;
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntro;
      uniform float uTime;
      uniform vec3 uWater;
      uniform vec3 uSand;
      uniform vec3 uBoard;
      uniform vec3 uPaper;
      uniform vec3 uInk;
      uniform vec3 uBg;
      uniform float uLineAlpha;
      varying vec2 vFlow;
      varying vec3 vWorld;
      ${FOCUS}
      ${GRID_LINE}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float reveal = clamp((uIntro - ${(INTRO.ground + 0.3).toFixed(2)}) / 0.9, 0.0, 1.0);
        vec3 col;
        float ink = 0.0;
      #ifdef RIVER
        col = uWater;
        float a = abs(vFlow.y);
        float lane = min(abs(a - 0.5), a);
        float phase = step(0.0, vFlow.y) * 0.37;
        float dash = step(0.62, fract(vFlow.x * 0.22 - uTime * 0.32 + phase));
        ink = (1.0 - smoothstep(0.03, 0.09, lane)) * dash * 0.4;
      #endif
      #ifdef OCEAN
        col = uWater;
        float c = gridLine(vFlow.x - 1.0, 4.5);
        float dashes = step(0.45, fract(vWorld.x * 0.16 + floor((vFlow.x + 1.25) / 4.5) * 0.31));
        ink = c * dashes * 0.3 * step(1.0, vFlow.x);
      #endif
      #ifdef ROAD
        col = mix(uBoard, uPaper, 0.8);
      #endif
      #ifdef BEACH
        col = uSand;
        vec2 cell = floor(vWorld.xz * 5.0);
        vec2 f = fract(vWorld.xz * 5.0) - 0.5;
        float dot_ = step(hash(cell), 0.18) * (1.0 - smoothstep(0.08, 0.16, length(f)));
        ink = dot_ * 0.35;
      #endif
        col = mix(col, uInk, ink * uLineAlpha);
        col = mix(col, uBg, focusFade(vWorld) * 0.7);
        gl_FragColor = vec4(col, reveal);
      }
    `,
  });
}

// ─── Flat accent (beacons, focus ring) ───────────────────────────────────────

export type AccentMaterial = ShaderMaterial & {
  uniforms: { uColor: IUniform<Color>; uAlpha: IUniform<number> };
};

export function makeAccentMaterial(hex: string): AccentMaterial {
  return new ShaderMaterial({
    uniforms: { uColor: { value: raw(hex) }, uAlpha: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha;
      void main() { gl_FragColor = vec4(uColor, uAlpha); }
    `,
  }) as AccentMaterial;
}
