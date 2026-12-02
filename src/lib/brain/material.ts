import * as THREE from "three";

// One material for both hemispheres. Everything that changes over time is a
// uniform, so switching surface or layer is a smooth blend on the GPU:
//   uInflate   0 = folded (pial), 1 = inflated
//   uAtlasMix  0 = lobes, 1 = networks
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

uniform float uInflate;
uniform float uAtlasMix;
uniform vec3 uLobeColors[${MAX_LABELS}];
uniform vec3 uNetworkColors[${MAX_LABELS}];
uniform vec2 uFocus;  // selected index per atlas (x lobes, y networks), -1 = none
uniform vec2 uHover;  // hovered index per atlas, -1 = none

varying vec3 vColor;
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
  float shade = mix(0.5, 0.14, aSulc);
  vec3 grey = vec3(shade);
  float folds = mix(1.0, 0.62, aSulc);

  vec3 lobe = tint(grey, uLobeColors[int(aLobe + 0.5)] * folds, aLobe, uFocus.x, uHover.x);
  vec3 network = tint(grey, uNetworkColors[int(aNetwork + 0.5)] * folds, aNetwork, uFocus.y, uHover.y);
  vColor = mix(lobe, network, uAtlasMix);

  vec3 position = mix(aPial, aInflated, uInflate);
  vec3 normal = normalize(mix(aNormalPial, aNormalInflated, uInflate));
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uRimColor;
uniform float uRimStrength;

varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vViewPosition);
  float facing = max(dot(n, v), 0.0);
  // Headlight: the light follows the camera, so every view is lit the same.
  float light = 0.35 + 0.65 * facing;
  // Soft accent glow on the silhouette.
  float rim = pow(1.0 - facing, 3.0);
  gl_FragColor = vec4(vColor * light + uRimColor * rim * uRimStrength, 1.0);
  #include <colorspace_fragment>
}
`;

export type BrainUniforms = {
  uInflate: { value: number };
  uAtlasMix: { value: number };
  uLobeColors: { value: THREE.Color[] };
  uNetworkColors: { value: THREE.Color[] };
  uFocus: { value: THREE.Vector2 };
  uHover: { value: THREE.Vector2 };
  uRimColor: { value: THREE.Color };
  uRimStrength: { value: number };
};

export function createBrainMaterial() {
  const palette = () =>
    Array.from({ length: MAX_LABELS }, () => new THREE.Color(0, 0, 0));
  const uniforms: BrainUniforms = {
    uInflate: { value: 0 },
    uAtlasMix: { value: 0 },
    uLobeColors: { value: palette() },
    uNetworkColors: { value: palette() },
    uFocus: { value: new THREE.Vector2(-1, -1) },
    uHover: { value: new THREE.Vector2(-1, -1) },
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
