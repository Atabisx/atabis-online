// @ts-check
/**
 * A weapon trail for three.js: the ribbon of light a blade leaves in the air as it swings, white
 * hot along the edge with a soft glow past it, frayed on its inner side, narrowing and fading
 * behind. Three looks to start from: `steel`, `fire` and `arcane`.
 *
 * Give it the blade's base and tip every frame. Between two frames it curves the ribbon through
 * the blade's path, so even a fast swing at a low frame rate draws a smooth arc. The ribbon's
 * buffers are made once and refilled in place: a frame allocates nothing, and the trail is one
 * draw call.
 *
 * Made by Tyrbo (https://tyrbo.ai) and released under CC0 1.0: use it in any game, no credit needed.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
} from 'three';

/**
 * @typedef {object} TrailOptions
 * @property {keyof typeof TRAIL_PRESETS} [preset] `steel` (the default), `fire` or `arcane`.
 *   Options below override it.
 * @property {number} [life] Seconds a stretch of the trail lasts.
 * @property {number} [points] Most points the ribbon holds; the oldest go first.
 * @property {number} [spacing] Distance between points along the tip's path, in world units.
 * @property {number} [taper] How far the ribbon narrows toward the tip as it fades, 0 to 1.
 * @property {number} [halo] How far a soft glow spills past the tip, as a share of the ribbon.
 * @property {import('three').ColorRepresentation} [core] Colour along the blade's edge.
 * @property {import('three').ColorRepresentation} [color] Colour of the ribbon.
 * @property {import('three').ColorRepresentation} [tail] Colour it fades through.
 * @property {number} [brightness] How hard it glows.
 * @property {number} [opacity] How strong it shows, 0 to 1.
 */

/** Starting points. Tune one in your own table: `{ ...TRAIL_PRESETS.fire, life: 0.4 }`. */
export const TRAIL_PRESETS = Object.freeze({
  steel: { core: '#ffffff', color: '#7cc6ff', tail: '#2346e8', brightness: 1.15 },
  fire: { core: '#fff0c0', color: '#ff7a1a', tail: '#c41e0a', brightness: 1.2 },
  arcane: { core: '#f6e6ff', color: '#b05cff', tail: '#3d1fc4', brightness: 1.25 },
});

/** What every trail starts with, under its preset. */
export const TRAIL_DEFAULTS = Object.freeze({
  life: 0.26,
  points: 256,
  spacing: 0.06,
  taper: 0.85,
  halo: 0.14,
  opacity: 1,
});

/**
 * The settings a trail is made with: the defaults, its preset, then the options over them.
 * @param {TrailOptions} [options]
 */
export function trailSettings(options = {}) {
  const preset = TRAIL_PRESETS[options.preset ?? 'steel'];
  if (!preset) throw new Error(`weapon trail: no preset named "${String(options.preset)}"`);
  const own = Object.fromEntries(
    Object.entries(options).filter(([key, value]) => key !== 'preset' && value !== undefined)
  );
  return { ...TRAIL_DEFAULTS, ...preset, ...own };
}

/**
 * One coordinate of a Catmull-Rom curve through `b` and `c`, at `t` from 0 (at `b`) to 1 (at `c`).
 * @param {number} a @param {number} b @param {number} c @param {number} d @param {number} t
 */
export function catmullRom(a, b, c, d, t) {
  const t2 = t * t;
  return (
    0.5 *
    (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t2 * t)
  );
}

const VERTEX = /* glsl */ `
#include <fog_pars_vertex>
attribute vec3 aTrail; // age 0 to 1, side (0 hilt, 1 edge), the time it was laid
varying vec3 vTrail;
void main() {
  vTrail = aTrail;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAGMENT = /* glsl */ `
#include <fog_pars_fragment>
uniform vec3 uCore;
uniform vec3 uColor;
uniform vec3 uTail;
uniform float uBright;
uniform float uOpacity;
uniform float uHalo;
varying vec3 vTrail;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
void main() {
  float age = vTrail.x;
  // The ribbon runs from the hilt (0) past the blade's edge to the halo's end (1).
  float tip = 1.0 / (1.0 + uHalo);
  float dist = 1.0 - vTrail.y / tip; // from the blade's edge: 1 at the hilt, below 0 past the edge
  float inner = max(0.0, dist);
  float outer = max(0.0, vTrail.y - tip) / (1.0 - tip); // 0 at the edge, 1 at the halo's end
  float beyond = step(0.0, -dist);
  float fresh = 1.0 - age;
  // Wisps laid with the trail fray its inner side, so it never ends in a straight line.
  float wisp = noise(vec2(inner * 5.0 - age * 2.0, vTrail.z * 16.0)) * 0.65 + noise(vec2(inner * 13.0, vTrail.z * 41.0)) * 0.35;
  float reach = mix(1.0, 0.3, age) * (0.45 + 0.55 * wisp);
  float band = 1.0 - smoothstep(reach - 0.2, reach + 0.05, inner);
  // Strongest along the edge, where the blade's colour shows; the inner side fades to the tail's.
  float glow = exp(-inner * 2.5);
  float off = dist / (0.025 + 0.12 * age);
  float rim = exp(-off * off) * fresh;
  float halo = exp(-outer * 4.0) * (1.0 - outer) * fresh * fresh * beyond * 0.55;
  band *= 1.0 - beyond;
  // The last of its life it fades out, so the trail's tail is soft wherever the swing began.
  float a = (band * mix(0.12, 1.0, glow) * pow(fresh, 0.9) + rim + halo) * smoothstep(0.0, 0.35, fresh);
  a = clamp(a * uOpacity, 0.0, 1.0);
  if (a < 0.003) discard;
  vec3 c = mix(uTail, uColor, smoothstep(0.1, 0.8, glow * fresh + 0.25 * fresh));
  c = mix(c, uCore, clamp(rim, 0.0, 1.0)) * uBright * (1.0 + 0.6 * rim);
  #ifdef TONE_MAPPING
    c = toneMapping(c);
  #endif
  c = linearToOutputTexel(vec4(c, 1.0)).rgb;
  // Light adds like a screen blend and its colour covers, so a trail reads on a bright scene.
  float cover = min(1.0, max(c.r, max(c.g, c.b)));
  gl_FragColor = vec4(c * a, a * cover);
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor *= 1.0 - fogFactor;
  #endif
}
`;

/** Numbers a point keeps: the hilt's place, the edge's place, the time it was laid. */
const STRIDE = 7;

/**
 * Makes a weapon trail and adds it to `scene`. Add it to the scene itself, not to the weapon: the
 * trail stays in the world where the blade passed.
 * @param {import('three').Object3D} scene
 * @param {TrailOptions} [options]
 */
export function createTrail(scene, options = {}) {
  const settings = trailSettings(options);
  const capacity = Math.max(4, Math.floor(settings.points));
  const ring = new Float32Array(capacity * STRIDE);
  // The last four samples the blade gave, oldest first, each as a point is kept.
  const past = new Float32Array(4 * STRIDE);
  const point = new Float32Array(STRIDE);
  let held = 0;
  // Points of the newest stretch, laid with a guess at where the blade goes next.
  let guessed = 0;
  let newest = -1;
  let live = 0;
  let time = 0;
  let emitting = true;

  const positions = new BufferAttribute(new Float32Array(capacity * 6), 3);
  positions.setUsage(DynamicDrawUsage);
  const trail = new BufferAttribute(new Float32Array(capacity * 6), 3);
  trail.setUsage(DynamicDrawUsage);
  const index = [];
  for (let i = 0; i < capacity - 1; i += 1) {
    const v = i * 2;
    index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('aTrail', trail);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);

  const material = new ShaderMaterial({
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      uCore: { value: new Color(settings.core) },
      uColor: { value: new Color(settings.color) },
      uTail: { value: new Color(settings.tail) },
      uBright: { value: settings.brightness },
      uOpacity: { value: settings.opacity },
      uHalo: { value: settings.halo },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog: true,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'weapon trail';
  // The ribbon is laid in world space wherever the blade goes, so it is never culled.
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  scene.add(mesh);

  /** Lays one point of the ribbon, from `point`. */
  const lay = () => {
    newest = (newest + 1) % capacity;
    ring.set(point, newest * STRIDE);
    live = Math.min(live + 1, capacity);
  };

  /**
   * Lays the curve between two held samples, a point every `spacing` along the edge, and says
   * how many it laid. Without a sample after them, it guesses the blade carries on as it was.
   * @param {number} from the first sample's place in `past`
   */
  const stretch = (from) => {
    const a = Math.max(0, from - 1) * STRIDE;
    const b = from * STRIDE;
    const c = (from + 1) * STRIDE;
    const d = from + 2 < held ? (from + 2) * STRIDE : -1;
    const far = Math.hypot(
      past[c + 3] - past[b + 3],
      past[c + 4] - past[b + 4],
      past[c + 5] - past[b + 5]
    );
    const steps = Math.min(capacity - 1, Math.max(1, Math.ceil(far / settings.spacing)));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      for (let k = 0; k < 6; k += 1) {
        const ahead = d < 0 ? 2 * past[c + k] - past[b + k] : past[d + k];
        point[k] = catmullRom(past[a + k], past[b + k], past[c + k], ahead, t);
      }
      point[6] = past[b + 6] + (past[c + 6] - past[b + 6]) * t;
      lay();
    }
    return steps;
  };

  /** Takes a new sample: re-lays the guessed stretch now that it is known, then guesses again. */
  const sample = () => {
    if (held === 4) {
      past.copyWithin(0, STRIDE);
      held = 3;
    }
    past.set(point, held * STRIDE);
    held += 1;
    if (held === 1) {
      lay();
      return;
    }
    newest = (newest - guessed + capacity) % capacity;
    live = Math.max(0, live - guessed);
    if (held > 2) stretch(held - 3);
    guessed = stretch(held - 2);
  };

  /** Writes the live points into the ribbon's buffers, newest first. */
  const draw = () => {
    while (live > 0) {
      const oldest = (newest - live + 1 + capacity) % capacity;
      if (time - ring[oldest * STRIDE + 6] < settings.life) break;
      live -= 1;
    }
    const place = /** @type {Float32Array} */ (positions.array);
    const marks = /** @type {Float32Array} */ (trail.array);
    for (let j = 0; j < live; j += 1) {
      const at = ((newest - j + capacity) % capacity) * STRIDE;
      const laid = ring[at + 6];
      // A ribbon near the end of its points fades there too, so a full one never ends in a cut.
      const full = Math.max(0, (j / (capacity - 1) - 0.75) * 4);
      const age = Math.min(
        1,
        Math.max((time - laid) / settings.life, full * full * (3 - 2 * full))
      );
      // The hilt side closes toward the edge as the ribbon fades, so the trail tapers to a point.
      const close = age * settings.taper;
      for (let k = 0; k < 3; k += 1) {
        place[j * 6 + k] = ring[at + k] + (ring[at + 3 + k] - ring[at + k]) * close;
        place[j * 6 + 3 + k] = ring[at + 3 + k] + (ring[at + 3 + k] - ring[at + k]) * settings.halo;
      }
      marks[j * 6] = age;
      marks[j * 6 + 1] = 0;
      marks[j * 6 + 2] = laid;
      marks[j * 6 + 3] = age;
      marks[j * 6 + 4] = 1;
      marks[j * 6 + 5] = laid;
    }
    positions.needsUpdate = true;
    trail.needsUpdate = true;
    geometry.setDrawRange(0, Math.max(0, live - 1) * 6);
  };

  return {
    /** The ribbon's mesh; it stays at the origin of the scene. */
    object: mesh,
    /**
     * Moves the trail on by `dt` seconds with the blade's hilt and edge where they are now, in
     * world space. Call it every frame, swinging or not.
     * @param {number} dt
     * @param {import('three').Vector3Like} hilt where the blade leaves the guard
     * @param {import('three').Vector3Like} edge the blade's tip
     */
    update(dt, hilt, edge) {
      time += dt;
      if (emitting) {
        point[0] = hilt.x;
        point[1] = hilt.y;
        point[2] = hilt.z;
        point[3] = edge.x;
        point[4] = edge.y;
        point[5] = edge.z;
        point[6] = time;
        sample();
      }
      draw();
    },
    /** Starts laying the trail: call it as a swing begins. */
    start() {
      if (emitting) return;
      emitting = true;
      held = 0;
      guessed = 0;
    },
    /** Stops laying it; what is there fades on its own. */
    stop() {
      emitting = false;
    },
    /** Whether it is laying a trail. */
    get emitting() {
      return emitting;
    },
    /** Points alive now. */
    get points() {
      return live;
    },
    /** Takes it out of the scene and frees its GPU memory. */
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
