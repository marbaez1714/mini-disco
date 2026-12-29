// The looks: how the figure and its surroundings are drawn on screen. Only the screen: the STL, the saved figures' pictures and
// `snap` never see them. A look has three parts, each a branch on `look` in the shaders below:
//   SURFACE  how a material answers the light (added to three's own standard material by `paint`)
//   INK      what is drawn from the shapes afterwards: backdrop, outlines, shade in the recesses
//   FINISH   what happens to the picture as a whole: soft focus, pixels, glitches, vignette
// Plain skips all of it and draws straight to the canvas.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const PAINTED = 1, COMIC = 2, RESIN = 3, HOLO = 4, NEON = 5, RETRO = 6, BARE = 7;
/** Every look, in the order of the menu. `swatch`: its button; colours: the stand and the cutting mat (`grid`: its lines, or none);
 *  `bloom`: strength and from what brightness; `moves`: drawn all the time, not only when something changes. */
export const STYLES = {
  painted: { n: PAINTED, label: 'Painted', swatch: 'linear-gradient(135deg,#f0c38a,#b5563c 50%,#2d5553)', bg: '#386462', fine: '#4a7977', bold: '#6d9b95', disc: '#b9b3a4', foot: '#1b2a2c', shade: ['#071617', 0.55], bloom: [0.1, 0.85] },
  unpainted: { n: BARE, label: 'Unpainted', swatch: 'linear-gradient(135deg,#d6d6d4,#a3a3a1 50%,#5c5d5e)', bg: '#3b4042', fine: '#474d4f', bold: '#596062', disc: '#6b7173', foot: '#1f2324', shade: ['#0b0d0e', 0.5] },
  comic: { n: COMIC, label: 'Comic', swatch: 'radial-gradient(circle,#16181d 34%,transparent 38%) 0 0/9px 9px,#f0b93a', bg: '#808080', disc: '#f0c23e', foot: '#c23b32', shade: ['#000000', 0.62] },
  resin: { n: RESIN, label: 'Resin', swatch: 'repeating-linear-gradient(0deg,#ffffff30 0 1px,transparent 1px 4px),linear-gradient(135deg,#ffc15a,#e2590f 60%,#6b1d02)', bg: '#2b2f45', fine: '#363b56', bold: '#474d70', disc: '#5a6078', foot: '#151724', shade: ['#05060c', 0.6], bloom: [0.12, 0.8] },
  hologram: { n: HOLO, label: 'Hologram', swatch: 'repeating-linear-gradient(0deg,#04142080 0 2px,transparent 2px 5px),linear-gradient(#0b4a66,#5ff2ff)', bg: '#04101a', fine: '#0a2c3b', bold: '#0f4a5e', disc: '#1c3a48', foot: '#0a1a22', shade: ['#000000', 0], bloom: [0.55, 0.3], moves: true, beam: true },
  neon: { n: NEON, label: 'Neon', swatch: 'linear-gradient(#2a0f52 0 30%,#ffb13d 30% 42%,#ff3d8f 42% 62%,#130627 62%)', bg: '#170a30', fine: '#4a1c86', bold: '#d02fae', disc: '#2a1650', foot: '#12071f', shade: ['#05010c', 0.75], bloom: [0.26, 0.55] },
  retro: { n: RETRO, label: 'Retro', swatch: 'conic-gradient(#6d74b8 25%,#2c2f63 0 50%,#6d74b8 0 75%,#2c2f63 0) 0 0/16px 16px', bg: '#808080', disc: '#9aa0b4', foot: '#33365c', shade: ['#000000', 0.55] },
  plain: { n: 0, label: 'Plain', swatch: '#3e6b6a', bg: '#3e6b6a', fine: '#4a7977', bold: '#6d9b95', disc: '#c9ccc6', foot: '#23393b', shade: ['#0c2526', 0.34] },
};
export const FIRST = 'painted';
export const FLOOR = -5.4;      // the height of the cutting mat

const LOOKS = Object.entries({ PAINTED, COMIC, RESIN, HOLO, NEON, RETRO, BARE }).map(([k, v]) => `#define ${k} ${v}`).join('\n');
const HELP = `${LOOKS}
uniform int look; uniform float time, px;      // px: canvas pixels to one pixel of the page
float grey(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 punch(vec3 c, float by) { return max(mix(vec3(grey(c)), c, by), 0.0); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// printed dots at 45 degrees; more: how much of the paper they cover
float halftone(vec2 at, float cell, float more) { vec2 g = fract(mat2(0.7071, 0.7071, -0.7071, 0.7071) * at / (cell * px)) - 0.5; float r = 0.78 * sqrt(clamp(more, 0.0, 1.0)), aa = 0.8 / (cell * px); return smoothstep(r + aa, r - aa, length(g)); }
`;

const SURFACE = `
uniform float isFigure;
// was: as three lit it; base: the plain colour; sun: how much light falls on it, shadows included; lit: 0 to 1, picked out by the pointer
vec3 surface(vec3 was, vec3 base, vec3 n, vec3 v, float sun, float lit) {
  vec3 N = inverseTransformDirection(n, viewMatrix), P = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
  vec3 toSun = directionalLights[0].direction;
  float ndv = clamp(dot(n, v), 0.0, 1.0), edge = pow(1.0 - ndv, 3.0), shine = clamp(dot(n, normalize(toSun + v)), 0.0, 1.0);
  if (look == PAINTED) {
    vec3 air = mix(vec3(0.27, 0.20, 0.27), vec3(0.56, 0.62, 0.68), N.y * 0.5 + 0.5);
    float back = pow(clamp(dot(N, normalize(vec3(-0.75, 0.35, -0.55))), 0.0, 1.0), 1.5);
    vec3 c = punch(base, 1.18) * (air * 0.95 + vec3(1.22, 1.03, 0.78) * sun);
    return c + vec3(0.45, 0.78, 1.0) * back * (0.10 + 0.5 * edge) + vec3(1.0, 0.9, 0.75) * pow(shine, 38.0) * 0.16 * sun;
  }
  if (look == BARE) {      // what the STL holds: only the shape. One grey for everything, and light without a tint
    vec3 c = (isFigure > 0.5 ? vec3(0.34) : base) * (mix(0.20, 0.62, N.y * 0.5 + 0.5) + 1.40 * pow(sun, 1.5)) + 0.08 * edge;
    return mix(c, vec3(0.93, 0.72, 0.26), lit * 0.55);
  }
  if (look == COMIC) {
    vec3 c = punch(base, 1.35) * 1.12, dark = c * vec3(0.30, 0.27, 0.46);
    float dots = halftone(gl_FragCoord.xy, 5.0, 1.15 - sun * 1.9), solid = 1.0 - smoothstep(0.05, 0.07, sun);
    c = mix(c, dark, max(dots * 0.85, solid)); return mix(c, vec3(1.0), smoothstep(0.988, 0.991, shine) * step(0.3, sun) * 0.38 * isFigure);
  }
  if (look == RESIN) {
    if (isFigure < 0.5) return base * (0.25 + 0.75 * sun) + vec3(0.20, 0.16, 0.55) * edge;
    // layer lines, gone where they would be finer than the screen
    float h = P.y / 0.8, seen = 1.0 - smoothstep(0.22, 0.5, fwidth(h)), wave = sin(h * 6.28318);
    n = normalize(n + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * wave * 0.05 * seen); ndv = clamp(dot(n, v), 0.0, 1.0);
    float thin = pow(1.0 - ndv, 1.4), back = clamp(dot(N, normalize(vec3(-0.6, 0.3, -0.7))), 0.0, 1.0);
    vec3 c = mix(vec3(0.50, 0.050, 0.004), vec3(1.0, 0.26, 0.012), clamp(thin * 0.9 + sun * 0.55, 0.0, 1.0)) * (0.34 + 0.66 * sun + 0.55 * thin);
    c += vec3(1.0, 0.16, 0.03) * back * 0.40 + vec3(0.25, 0.10, 0.9) * edge * 0.22; c *= 1.0 + 0.10 * wave * seen;
    vec3 R = inverseTransformDirection(reflect(-v, n), viewMatrix);      // a softbox and a strip light in the shine
    float box = smoothstep(0.35, 0.5, R.y) * smoothstep(0.95, 0.8, R.y) * smoothstep(0.55, 0.4, abs(R.x - 0.25)), strip = smoothstep(0.12, 0.05, abs(R.x + 0.72)) * smoothstep(-0.5, 0.0, R.y);
    c += vec3(1.0, 0.94, 0.86) * (box * 0.10 + strip * 0.12 + pow(shine, 110.0) * 0.55 * sun); return mix(c, vec3(1.0, 0.86, 0.45), lit * 0.5);
  }
  if (look == HOLO) {
    vec3 ice = vec3(0.10, 0.75, 1.0);
    if (isFigure < 0.5) { float r = length(P.xz); return base * (0.3 + 0.4 * sun) + ice * (smoothstep(0.9, 0.3, abs(r - 36.0)) + 0.6 * smoothstep(0.7, 0.2, abs(r - 24.0))) * step(0.5, N.y); }
    float line = 0.5 + 0.5 * sin(P.y * 5.2 - time * 5.0), seen = 1.0 - smoothstep(0.25, 0.6, fwidth(P.y * 0.83)), sweep = smoothstep(7.0, 0.0, abs(P.y - mod(time * 34.0, 190.0) + 20.0));
    vec3 c = mix(ice, punch(base, 1.6) * 1.5, 0.30) * (0.09 + 0.42 * sun * (0.35 + grey(base)) + 0.95 * pow(1.0 - ndv, 1.8)) * mix(1.0, 0.55 + 0.6 * line, seen);
    c += ice * sweep * 0.45; c *= 0.95 + 0.05 * sin(time * 41.0) * sin(time * 13.0); return mix(c, vec3(1.0, 0.80, 0.35), lit * 0.55);
  }
  if (look == NEON) {
    float left = clamp(-dot(n, normalize(vec3(1.0, -0.1, 0.25))), 0.0, 1.0), right = clamp(dot(n, normalize(vec3(1.0, 0.25, 0.1))), 0.0, 1.0);
    return punch(base, 1.3) * (0.07 + 0.30 * sun) * vec3(0.95, 0.75, 1.25) + vec3(1.0, 0.10, 0.52) * pow(left, 2.2) * 0.60 + vec3(0.05, 0.62, 1.0) * pow(right, 2.2) * 0.50;
  }
  return punch(base, 1.15) * (vec3(0.34, 0.33, 0.50) + vec3(0.92, 0.86, 0.74) * floor(sun * 5.0 + 0.5) / 5.0);      // RETRO
}
`;

const SCREEN = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** What the passes after the drawing know: the shapes (`shape`: facing, and 1 for the figure or 0.5 for its stand; `parts`: plain colours). */
const SEEN = `${HELP}
#define tex(t, uv) textureLod(t, uv, 0.0)
varying vec2 at;
uniform sampler2D picture, shape, parts, depth, shade; uniform mat4 unproject, camera; uniform vec2 size; uniform vec3 eye, backdrop; uniform float floorY, away, hasFloor, haze;
vec3 place(vec2 uv) { vec4 p = unproject * vec4(vec3(uv, tex(depth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
vec3 facing(vec2 uv) { return tex(shape, uv).xyz * 2.0 - 1.0; }
vec3 ray(vec2 uv) { vec4 p = unproject * vec4(uv * 2.0 - 1.0, 1.0, 1.0); return normalize(mat3(camera) * (p.xyz / p.w)); }
float toFloor(vec3 r) { return hasFloor > 0.5 && r.y < -1e-4 ? (floorY - eye.y) / r.y : 1e5; }
`;

/** How closed in each spot is, from the depths around it: 1 in the open, 0 deep in a fold. */
const SHADE = `${SEEN}
void main() {
  if (tex(shape, at).a < 0.25) { gl_FragColor = vec4(1.0); return; }
  vec3 p = place(at), n = facing(at); vec2 cell = mod(floor(gl_FragCoord.xy), 4.0); float turn = (cell.x * 4.0 + cell.y) / 16.0 * 6.28318, shut = 0.0;
  float reach = 7.0 / (-p.z) * 2.17;      // 7 units at this distance, as a share of the picture's height
  for (int i = 0; i < 14; i++) {
    float f = (float(i) + 0.5) / 14.0, a = turn + float(i) * 2.39996; vec2 uv = at + vec2(cos(a) * size.y / size.x, sin(a)) * reach * f * f;
    if (tex(shape, uv).a < 0.25) continue; vec3 d = place(uv) - p; float l = length(d);
    shut += clamp(dot(n, d) / (l + 1e-3) - 0.12, 0.0, 1.0) * smoothstep(9.0, 3.0, l);
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - shut / 14.0 * 2.6, 0.0, 1.0)), 1.0);
}`;

const INK = `${SEEN}
/** x: outline of a shape, y: where two colours meet, z: a sharp crease. near: the brightest part colour around. */
vec3 lines(float w, out vec3 near) {
  vec3 p = place(at), n = facing(at), c = tex(parts, at).rgb, found = vec3(0.0); float a = tex(shape, at).a; near = c * step(0.75, a);
  for (int i = 0; i < 12; i++) {
    float t = float(i) * 0.5236; vec2 uv = at + vec2(cos(t), sin(t)) * w * px / size; vec4 s = tex(shape, uv); if (max(s.a, a) < 0.25) continue; vec3 ci = tex(parts, uv).rgb;
    if (s.a > 0.75 && grey(ci) > grey(near)) near = ci;
    bool out1 = abs(s.a - a) > 0.2 || (s.a > 0.25 && min(abs(dot(n, place(uv) - p)), abs(dot(s.xyz * 2.0 - 1.0, place(uv) - p))) > 1.1);
    if (out1) found.x += 1.0; else if (distance(ci, c) > 0.05) found.y += 1.0; else if (dot(s.xyz * 2.0 - 1.0, n) < 0.45) found.z += 1.0;
  }
  return found / 12.0;
}
float recess() { float s = 0.0; for (int i = 0; i < 16; i++) s += tex(shade, at + (vec2(float(i % 4), float(i / 4)) - 1.5) / size).r; return s / 16.0; }
void main() {
  vec3 c = tex(picture, at).rgb, r = ray(at); float a = tex(shape, at).a, t = toFloor(r); vec2 q = (at - 0.5) * vec2(size.x / size.y, 1.0);
  bool open = a < 0.25; vec3 f = eye + r * t; float ring = length(f.xz), hazy = t / haze, far = smoothstep(180.0, 620.0, hazy);
  float sunlit = clamp(grey(c) / max(grey(backdrop), 1e-3), 0.0, 1.0);      // for a mat without lines: 1 in the light, less in the figure's shadow
  if (look == PAINTED || look == RESIN) {
    bool resin = look == RESIN;
    if (open) {
      float pool = exp(-ring * ring / (resin ? 9000.0 : 16000.0)); c *= mix(vec3(resin ? 0.42 : 0.50), resin ? vec3(1.9, 1.7, 3.0) : vec3(1.85, 1.62, 1.25), pool * (1.0 - far));
      c += (resin ? vec3(0.055, 0.03, 0.16) : vec3(0.085, 0.13, 0.115)) * exp(-dot(q, q) * 3.2) * (hasFloor > 0.5 ? far : 1.0);
    } else {
      float in1 = 1.0 - recess();
      if (resin) c = c * mix(vec3(1.0), vec3(0.62, 0.30, 0.22), in1 * 0.8);
      else c *= mix(vec3(1.0), vec3(0.20, 0.13, 0.16), smoothstep(0.03, 0.75, in1));      // a dark wash runs into the folds
    }
  } else if (look == BARE) {
    if (!open) c *= mix(1.0, 0.35, smoothstep(0.03, 0.75, 1.0 - recess()));      // folds and edges have to show without colours
  } else if (look == COMIC) {
    if (open) {
      float spoke = abs(fract(atan(q.x, q.y + 0.06) / 6.28318 * 14.0) - 0.5) * 2.0, wide = fwidth(spoke), away2 = length(q);
      vec3 blue = mix(vec3(0.020, 0.145, 0.265), vec3(0.030, 0.215, 0.360), smoothstep(0.5 - wide, 0.5 + wide, spoke));
      blue = mix(blue, vec3(0.008, 0.050, 0.120), halftone(gl_FragCoord.xy, 9.0, away2 * 1.15 - 0.42)); c = mix(blue, vec3(0.006, 0.030, 0.075), smoothstep(0.75, 0.5, sunlit));
    }
    vec3 near, e = lines(1.5, near), thin = lines(0.8, near); float ink = max(smoothstep(0.02, 0.35, e.x), max(smoothstep(0.05, 0.5, thin.y), smoothstep(0.1, 0.6, thin.z) * 0.7)); c = mix(c, vec3(0.008, 0.007, 0.012), ink);
  } else if (look == HOLO) {
    if (open) c = c * exp(-ring * ring / 26000.0) + vec3(0.0, 0.035, 0.06) * exp(-dot(q, q) * 5.0) + vec3(0.0, 0.22, 0.34) * exp(-ring * ring / 3200.0) * 0.5;
    else { vec3 near, e = lines(0.9, near); c += vec3(0.12, 0.72, 1.0) * (e.x * 0.7 + e.y * 0.35) * step(0.75, a); }
  } else if (look == NEON) {
    const vec3 DUSK = vec3(0.115, 0.012, 0.150);
    if (open && t > 9e4) {      // the sky: a striped sun straight ahead, stars above it
      vec3 ahead = normalize(vec3(-eye.x, 0.0, -eye.z)); float up = r.y, side = dot(r, normalize(cross(ahead, vec3(0.0, 1.0, 0.0)))), d = length(vec2(side, up - 0.050));
      c = mix(DUSK, vec3(0.010, 0.005, 0.045), smoothstep(0.0, 0.20, hasFloor > 0.5 ? up : at.y * 0.3));
      if (hasFloor > 0.5) {
        float gap = smoothstep(0.45, 0.55, abs(fract(up * 62.0) - 0.5) * 2.0 + clamp(up * 15.0 - 0.6, 0.0, 1.0)), disc = smoothstep(0.1015, 0.100, d) * gap;
        c = mix(c, mix(vec3(0.95, 0.03, 0.30), vec3(1.0, 0.50, 0.05), smoothstep(0.0, 0.14, up)) * 0.8, disc) + vec3(0.75, 0.06, 0.38) * exp(-max(d - 0.10, 0.0) * 22.0) * 0.12;
        vec2 sky = vec2(side, up) * 130.0; float h = hash(floor(sky)); c += vec3(0.8, 0.85, 1.0) * step(0.972, h) * smoothstep(0.22, 0.05, length(fract(sky) - 0.5)) * (1.0 - smoothstep(0.12, 0.10, d)) * 0.7;
      }
    } else if (open) c = mix(c * mix(1.25, 0.8, smoothstep(40.0, 300.0, ring)), DUSK, smoothstep(280.0, 1100.0, hazy));
    vec3 near, e = lines(1.0, near); vec3 tube = near * near; tube = punch(tube / max(max(tube.r, tube.g), max(tube.b, 0.05)), 1.6);
    float on = smoothstep(0.05, 0.55, e.x) + 0.55 * smoothstep(0.1, 0.6, e.y); if (grey(near) > 0.0) c = mix(c, tube * 1.25, clamp(on, 0.0, 1.0));
  } else if (look == RETRO) {
    vec3 mist = mix(vec3(0.055, 0.050, 0.180), vec3(0.016, 0.014, 0.070), smoothstep(-0.05, 0.4, r.y));
    if (open) { vec2 k = floor(f.xz / 20.0); c = t > 9e4 ? mist : mix(mix(vec3(0.055, 0.060, 0.200), vec3(0.200, 0.220, 0.480), mod(k.x + k.y, 2.0)) * mix(0.25, 1.0, smoothstep(0.45, 1.0, sunlit)), mist, smoothstep(220.0, 560.0, hazy)); }
    else c *= mix(1.0, 0.45, 1.0 - recess());
  }
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;

const FINISH = `${SEEN}
/** How far out of focus, in pixels of the page. The figure and its stand are always sharp. */
float blur(vec2 uv) { if (tex(shape, uv).a > 0.25) return 0.0; float t = min(toFloor(ray(uv)), 1500.0); return clamp(abs(t - away) / away * 11.0 - 0.8, 0.0, 9.0); }
vec3 soft(vec2 uv) {
  float w = blur(uv) * px; vec3 sum = tex(picture, uv).rgb; if (w < 0.5) return sum; float n = 1.0;
  for (int i = 1; i < 40; i++) { float a = float(i) * 2.39996; vec2 o = uv + vec2(cos(a), sin(a)) * sqrt(float(i) / 40.0) * w / size; float k = step(tex(shape, o).a, 0.25); sum += tex(picture, o).rgb * k; n += k; }
  return sum / n;
}
void main() {
  vec2 uv = at, q = at - 0.5; vec3 c; float dark = 0.0;
  if (look == PAINTED || look == RESIN) { c = soft(uv); dark = 0.75; }
  else if (look == HOLO) {      // now and then a few slices slip sideways
    float beat = floor(time * 11.0), slip = step(0.93, hash(vec2(beat, 3.0))) * (hash(vec2(floor(uv.y * 26.0), beat)) - 0.5) * step(0.6, hash(vec2(floor(uv.y * 9.0), beat + 7.0))); uv.x += slip * 0.05;
    float split = (1.1 + 60.0 * abs(slip)) * px / size.x; c = vec3(tex(picture, uv + vec2(split, 0.0)).r, tex(picture, uv).g, tex(picture, uv - vec2(split, 0.0)).b);
    c *= 0.93 + 0.07 * sin(gl_FragCoord.y / px * 2.1); dark = 0.9;
  } else if (look == RETRO) {      // big pixels, 32 steps to a colour and an ordered pattern to hide them
    float big = max(1.0, floor(size.y / 270.0 + 0.5)); vec2 cell = floor(gl_FragCoord.xy / big); c = tex(picture, (cell + 0.5) * big / size).rgb;
    vec2 m = mod(cell, 4.0), h = mod(m, 2.0), g = floor(m / 2.0); float order = (4.0 * (mod(h.x + h.y, 2.0) * 2.0 + h.y) + mod(g.x + g.y, 2.0) * 2.0 + g.y) / 16.0 - 0.47;
    c = pow(clamp(c, 0.0, 1.0), vec3(0.4545)); c = floor(c * 23.0 + 0.5 + order) / 23.0; c = pow(clamp(c, 0.0, 1.0), vec3(2.2));
  } else { c = tex(picture, uv).rgb; dark = look == NEON ? 0.8 : 0.35; }
  c = mix(c, 0.8 + 0.2 * (1.0 - exp(-(c - 0.8) / 0.2)), step(0.8, c));      // bright spots run into white gently
  c *= 1.0 - dark * smoothstep(0.35, 1.05, length(q * vec2(1.15, 1.25)) * 1.25);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  if (look != RETRO && look != COMIC) gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) * (look == HOLO ? 0.02 : 0.012);      // no bands in the dark parts
}`;

/** Draws `scene` in one of the looks. `mat`, `disc`, `foot`, `shade`, `fine`, `bold`: the parts of the bench that take its colours. */
export class Painter {
  constructor(renderer, scene, { bench, disc, foot, shade, fine, bold }) {
    Object.assign(this, { renderer, scene, bench, stand: { disc, foot, shade, fine, bold } }); this.id = 'plain'; this.count = 0;
    this.uniforms = { look: { value: 0 }, time: { value: 0 }, px: { value: 1 } };
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(47, 35, 112, 48, 1, true).translate(0, 56.2, 0), new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 at; uniform float time; void main() { float up = 1.0 - at.y; gl_FragColor = vec4(vec3(0.05, 0.55, 0.85) * up * up * (0.13 + 0.05 * sin(at.x * 150.8 + time) * sin(at.x * 62.8 - time * 0.7)), 1.0); }' }));
    this.beam.visible = false; bench.add(this.beam);
  }
  get style() { return STYLES[this.id]; }
  get moves() { return !!this.style.moves; }
  /** Let the looks work on a mesh. `lit`: how its shader calls "picked out by the pointer". `figure`: false for the stand. */
  paint(mesh, { lit = '0.0', figure = true } = {}) {
    const { material } = mesh, before = material.onBeforeCompile, own = { isFigure: { value: +figure } };
    material.onBeforeCompile = (sh, r) => {
      before.call(material, sh, r); Object.assign(sh.uniforms, this.uniforms, own);
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${HELP}${SURFACE}\nvoid main() {`).replace('#include <opaque_fragment>', `if (look > 0) {
        vec3 fall = reflectedLight.directDiffuse / max(diffuseColor.rgb * RECIPROCAL_PI, vec3(1e-4));
        outgoingLight = surface(outgoingLight, diffuseColor.rgb, normal, normalize(vViewPosition), clamp((fall.r + fall.g + fall.b) / 6.3, 0.0, 1.2), clamp(${lit}, 0.0, 1.0)); }
      #include <opaque_fragment>`);
    };
    const key = `look-${this.count++}`; material.customProgramCacheKey = () => key;      // or three takes two of these for the same shader
    mesh.layers.enable(SHAPES);
    mesh.onBeforeRender = (_r, _s, _c, _g, m) => { if (m !== this.shapes) return; m.uniforms.figure.value = figure ? 1 : 0.5; m.uniforms.own.value = +material.vertexColors; m.uniforms.tint.value.copy(material.color); m.uniformsNeedUpdate = true; };
    return mesh;
  }
  use(id) {
    this.id = Object.hasOwn(STYLES, id) ? id : FIRST; const s = this.style, { disc, foot, shade, fine, bold } = this.stand;
    this.uniforms.look.value = s.n; this.scene.background = new THREE.Color(s.bg); this.scene.fog.color.set(s.bg); this.haze(1);
    disc.material.color.set(s.disc); foot.material.color.set(s.foot); shade.material.color.set(s.shade[0]); shade.material.opacity = s.shade[1];
    for (const [g, c] of [[fine, s.fine], [bold, s.bold]]) { g.visible = !!c; if (c) g.material.color.set(c); } this.beam.visible = !!s.beam;
  }
  /** Do something in the Plain look: pictures of a figure are always in its own plain colours. */
  plain(fn) { const { id } = this; this.use('plain'); try { return fn(); } finally { this.use(id); } }
  /** The passes and what they draw into, made at the first look that needs them. */
  setUp() {
    const half = this.renderer.extensions.has('EXT_color_buffer_float') || this.renderer.extensions.has('EXT_color_buffer_half_float'), type = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.shapes = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { figure: { value: 1 }, own: { value: 0 }, tint: { value: new THREE.Color() } },
      vertexShader: 'in vec3 color; out vec3 v, c; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); v = p.xyz; c = color; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'in vec3 v, c; uniform float figure, own; uniform vec3 tint; layout(location = 0) out vec4 shape; layout(location = 1) out vec4 part; void main() { shape = vec4(normalize(cross(dFdx(v), dFdy(v))) * 0.5 + 0.5, figure); part = vec4(sqrt(mix(tint, c, own)), 1.0); }' });
    this.drawn = new THREE.WebGLRenderTarget(1, 1, { type, samples: 4 }); this.inked = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false }); this.shaded = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.seen = new THREE.WebGLRenderTarget(1, 1, { count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(1, 1) });
    const u = (this.after = { ...this.uniforms, shape: { value: this.seen.textures[0] }, parts: { value: this.seen.textures[1] }, depth: { value: this.seen.depthTexture }, shade: { value: this.shaded.texture }, unproject: { value: new THREE.Matrix4() }, camera: { value: new THREE.Matrix4() },
      size: { value: new THREE.Vector2() }, eye: { value: new THREE.Vector3() }, backdrop: { value: new THREE.Color() }, floorY: { value: FLOOR }, away: { value: 285 }, haze: { value: 1 }, hasFloor: { value: 1 } });
    const pass = (fragmentShader, from) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ...u, picture: { value: from?.texture ?? null } }, vertexShader: SCREEN, fragmentShader, depthTest: false, depthWrite: false }));
    this.passes = { shade: pass(SHADE), ink: pass(INK, this.drawn), finish: pass(FINISH, this.inked) }; this.bloom = half ? new UnrealBloomPass(new THREE.Vector2(2, 2), 1, 0.55, 1) : null; if (this.bloom) this.bloom.renderToScreen = false;
  }
  /** Where the mat fades into the background; `k`: how many times further off than from the usual camera distance. */
  haze(k) { const { fog } = this.scene; if (fog) { fog.near = 330 * k; fog.far = 620 * k; } }
  /** `away`: how far off the figure is; `now`: seconds, for the looks that move. */
  render(camera, away, now) {
    const { renderer: r, scene, style } = this, k = Math.max(1, away / 285); this.haze(k);      // zooming out takes the haze along, so the figure never fades
    if (!style.n) return r.render(scene, camera);
    if (!this.after) this.setUp();
    const u = this.after, size = r.getDrawingBufferSize(u.size.value), px = r.getPixelRatio(), fine = px < 1.5 ? 2 : 1;      // fine: outlines without steps on an ordinary screen
    for (const [t, k] of [[this.drawn, 1], [this.inked, 1], [this.shaded, 1], [this.seen, fine]]) if (t.width !== size.x * k || t.height !== size.y * k) { t.setSize(size.x * k, size.y * k); if (t === this.inked) this.bloom?.setSize(size.x / px, size.y / px); }
    this.uniforms.px.value = px; this.uniforms.time.value = now; u.away.value = away; u.haze.value = k; u.hasFloor.value = +this.bench.visible; u.backdrop.value.copy(scene.background);
    r.setRenderTarget(this.drawn); r.render(scene, camera);
    // the same view once more, as shapes and plain colours
    const bg = scene.background, { mask } = camera.layers, clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(); scene.background = null; scene.overrideMaterial = this.shapes; camera.layers.set(SHAPES); r.setClearColor(0, 0);
    r.setRenderTarget(this.seen); r.render(scene, camera);
    scene.background = bg; scene.overrideMaterial = null; camera.layers.mask = mask; r.setClearColor(clear, alpha);
    u.unproject.value.copy(camera.projectionMatrixInverse); u.camera.value.copy(camera.matrixWorld); u.eye.value.setFromMatrixPosition(camera.matrixWorld);
    if (USES_SHADE.has(style.n)) { r.setRenderTarget(this.shaded); this.passes.shade.render(r); }
    r.setRenderTarget(this.inked); this.passes.ink.render(r);
    if (style.bloom && this.bloom) { [this.bloom.strength, this.bloom.threshold] = style.bloom; this.bloom.render(r, null, this.inked, 0, false); }
    r.setRenderTarget(null); this.passes.finish.render(r);
  }
}
const SHAPES = 2, USES_SHADE = new Set([PAINTED, RESIN, RETRO, BARE]);      // SHAPES: the layer of what is a shape and not backdrop
