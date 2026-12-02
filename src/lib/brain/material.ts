import * as THREE from "three";

// One material for both hemispheres. Everything that changes over time is a
// uniform, so switching is a smooth blend on the GPU:
//   uInflate   0 = folded (pial), 1 = inflated
//   uAtlasMix  0 = lobes, 1 = networks
//   uActivity  0 = anatomy colours, 1 = activity map on a grey brain
//   uActMix    0 = map A, 1 = map B (crossfade between two activities)
// Region colours are looked up per vertex and interpolated, which gives soft
// borders between regions.

export const MAX_LABELS = 8;

const vertexShader = /* glsl */ `
attribute vec3 aPial;
attribute vec3 aInflated;
attribute vec3 aNormalPial;
attribute vec3 aNormalInflated;
attribute float aSulc;     // 0..1, 1 = deepest sulcus
attribute float aLobe;     // atlas index, 0 = none
attribute float aNetwork;  // atlas index, 0 = none
attribute float aActA;     // 0..1 activation, 0 = below threshold
attribute float aActB;

uniform float uInflate;
uniform float uAtlasMix;
uniform float uActMix;
uniform vec3 uLobeColors[${MAX_LABELS}];
uniform vec3 uNetworkColors[${MAX_LABELS}];
uniform vec2 uFocus;  // selected index per atlas (x lobes, y networks), -1 = none
uniform vec2 uHover;  // hovered index per atlas, -1 = none

varying vec3 vAnatomy;
varying float vShade;
varying float vSulc;
varying float vAct;
varying vec3 vNormal;
varying vec3 vViewPosition;

float matches(float label, float target) {
  return target < 0.0 ? 0.0 : 1.0 - step(0.5, abs(label - target));
}

vec3 tint(vec3 grey, vec3 color, float label, float focus, float hover) {
  float isRegion = step(0.5, label);
  // With a selection, other regions fade back toward grey.
  float focused = focus < 0.0 ? 1.0 : matches(label, focus);
  float amount = isRegion * mix(0.12, 1.0, focused);
  return mix(grey, color, amount) + matches(label, hover) * isRegion * 0.08;
}

void main() {
  // Classic sulcal shading: gyri light, sulci dark (linear colour space).
  vShade = mix(0.5, 0.14, aSulc);
  vec3 grey = vec3(vShade);
  float folds = mix(1.0, 0.62, aSulc);

  vec3 lobe = tint(grey, uLobeColors[int(aLobe + 0.5)] * folds, aLobe, uFocus.x, uHover.x);
  vec3 network = tint(grey, uNetworkColors[int(aNetwork + 0.5)] * folds, aNetwork, uFocus.y, uHover.y);
  vAnatomy = mix(lobe, network, uAtlasMix);
  vSulc = aSulc;
  vAct = mix(aActA, aActB, uActMix);

  vec3 position = mix(aPial, aInflated, uInflate);
  vec3 normal = normalize(mix(aNormalPial, aNormalInflated, uInflate));
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const fragmentShader = /* glsl */ `
uniform float uActivity;
uniform sampler2D uColormap;
uniform float uGlow;
uniform vec3 uRimColor;
uniform float uRimStrength;

varying vec3 vAnatomy;
varying float vShade;
varying float vSulc;
varying float vAct;
varying vec3 vNormal;
varying vec3 vViewPosition;

// Lights live in view space, so they follow the camera and every view is lit
// the same way: a key light from the upper left, the camera as a fill.
const vec3 KEY = vec3(-0.45, 0.65, 0.62);

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vViewPosition);
  vec3 key = normalize(KEY);

  // Activation: stored 1..255 for zMin..zMax, 0 below threshold. The colour
  // map covers the shown range; the edge fades in over a few steps so the
  // border of an active area is soft.
  float a = clamp((vAct * 255.0 - 1.0) / 254.0, 0.0, 1.0);
  float shown = smoothstep(0.0, 4.0 / 255.0, vAct) * uActivity;
  vec3 heat = texture2D(uColormap, vec2(a, 0.5)).rgb;

  vec3 base = mix(vAnatomy, vec3(vShade), uActivity);
  base = mix(base, heat * mix(1.0, 0.75, vSulc), shown);

  float facing = max(dot(n, v), 0.0);
  float keyDiffuse = max(dot(n, key), 0.0);
  float sky = 0.5 + 0.5 * n.y; // soft top-down ambient
  float light = 0.16 + 0.12 * sky + 0.5 * keyDiffuse + 0.32 * facing;

  // Subtle highlight on the crowns of the gyri, muted inside the sulci.
  float spec = pow(max(dot(n, normalize(key + v)), 0.0), 48.0);
  spec *= 0.14 * (1.0 - 0.8 * vSulc);

  // Soft accent glow on the silhouette.
  float rim = pow(1.0 - facing, 3.0);

  // Active areas also glow a little on their own (not affected by light).
  vec3 glow = heat * shown * (0.25 + 0.75 * a) * uGlow;

  vec3 color = base * light + spec + glow + uRimColor * rim * uRimStrength;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

export type BrainUniforms = {
  uInflate: { value: number };
  uAtlasMix: { value: number };
  uActivity: { value: number };
  uActMix: { value: number };
  uLobeColors: { value: THREE.Color[] };
  uNetworkColors: { value: THREE.Color[] };
  uFocus: { value: THREE.Vector2 };
  uHover: { value: THREE.Vector2 };
  uColormap: { value: THREE.DataTexture };
  uGlow: { value: number };
  uRimColor: { value: THREE.Color };
  uRimStrength: { value: number };
};

export function createBrainMaterial() {
  const palette = () =>
    Array.from({ length: MAX_LABELS }, () => new THREE.Color(0, 0, 0));
  const uniforms: BrainUniforms = {
    uInflate: { value: 0 },
    uAtlasMix: { value: 0 },
    uActivity: { value: 0 },
    uActMix: { value: 1 },
    uLobeColors: { value: palette() },
    uNetworkColors: { value: palette() },
    uFocus: { value: new THREE.Vector2(-1, -1) },
    uHover: { value: new THREE.Vector2(-1, -1) },
    uColormap: { value: colormapTexture(["#000000", "#ffffff"]) },
    uGlow: { value: 0 },
    uRimColor: { value: new THREE.Color() },
    uRimStrength: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
  });
  return { material, uniforms };
}

/** Fill a palette uniform from atlas label keys and a key -> CSS colour map. */
export function setPalette(
  target: THREE.Color[],
  labels: (string | null)[],
  colors: Record<string, string>,
) {
  labels.forEach((key, index) => {
    if (index >= MAX_LABELS) return;
    // THREE.Color converts sRGB hex to the linear working space.
    target[index].set(key && colors[key] ? colors[key] : "#000000");
  });
}

/** 1-pixel-high texture from sRGB hex stops, sampled with linear filtering. */
export function colormapTexture(stops: string[]) {
  const data = new Uint8Array(stops.length * 4);
  stops.forEach((hex, i) => {
    const value = parseInt(hex.slice(1), 16);
    data.set(
      [(value >> 16) & 255, (value >> 8) & 255, value & 255, 255],
      i * 4,
    );
  });
  const texture = new THREE.DataTexture(data, stops.length, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}
