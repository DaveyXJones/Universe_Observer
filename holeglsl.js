// The drawing programs for the black hole. Each dot looks its ray up in the table that ray.js made.
import { ROWS, COLS, TURNS } from './ray.js';
export const VERT = /* glsl */`in vec3 position; void main(){ gl_Position = vec4(position.xy, 0., 1.); }`;
const HEAD = /* glsl */`precision highp float; precision highp sampler2D; precision highp samplerCube;
#define ROWS ${ROWS}
#define COLS ${COLS}
#define DP ${(TURNS / (COLS - 1)).toFixed(9)}
#define PI 3.14159265
uniform sampler2D tRay, tEnd; uniform float uEdge, uR, uE, uP;
float cell(int row, int c){ return texelFetch(tRay, ivec2(c, row), 0).r; }
/** 1 / distance along the ray of this row, once it has gone the angle p round the middle. */
float along(float row, int base, float p){
  float c = clamp(p / DP, 0., float(COLS - 1)); int c0 = int(c), c1 = min(c0 + 1, COLS - 1), r0 = int(row), r1 = min(r0 + 1, ROWS - 1); float fc = c - float(c0), fr = row - float(r0);
  return mix(mix(cell(base + r0, c0), cell(base + r0, c1), fc), mix(cell(base + r1, c0), cell(base + r1, c1), fc), fr);
}
float rowOf(float a, bool dark){ float t = pow(clamp(dark ? 1. - a / uEdge : (a - uEdge) / (PI - uEdge), 0., 1.), 1. / 3.); return clamp(t * float(ROWS) - .5, 0., float(ROWS - 1)); }
float endOf(float row){ int r0 = int(row), r1 = min(r0 + 1, ROWS - 1); return mix(texelFetch(tEnd, ivec2(r0, 0), 0).r, texelFetch(tEnd, ivec2(r1, 0), 0).r, row - float(r0)); }
`;
export const HOLE = HEAD + /* glsl */`
uniform samplerCube tSky; uniform sampler2D tGas, tGlow; uniform vec2 uMid, uSize; uniform float uFish, uF, uTime, uGas, uHeat, uSky, uShow, uShine; uniform vec3 uX, uRight, uUp, uFwd; uniform mat3 uTurn; uniform int uPart; out vec4 o;
// Light of a glowing body of this heat, in red, green and blue, against one of 6600 degrees.
vec3 glow(float T){ const vec3 k = vec3(23587., 26160., 30942.); return (exp(k / 6600.) - 1.) / (exp(k / max(T, 500.)) - 1.); }
float lane(vec2 q, float r, float fi, float spin, float t, float lod){ return textureLod(tGas, vec2((fi + spin * t) / (2. * PI) * 3., log(r) * 1.35 + t * .0021), lod).r; }
/** One pass of the ray through the disk. q: where, in the plane of the disk. */
vec4 gas(vec2 q, float g, float grain){
  float r = length(q); if (r < 3. || r > 15.) return vec4(0.);
  float x = 3. / r, heat = pow(x, .75) * pow(max(0., 1. - sqrt(x)), .25) / .488, fi = atan(q.y, q.x), spin = sqrt(.5 / (r * r * r));
  float lod = log2(max(1., grain / r * 512. * 3. / 6.28)), T = 64., a = fract(uTime / T), b = fract(a + .5), wa = 1. - abs(2. * a - 1.);
  float n = mix(lane(q, r, fi, spin, (b - .5) * T, lod), lane(q + 3., r, fi + 2., spin, (a - .5) * T, lod), wa); n = mix(.5, n, 1. / sqrt(wa * wa + (1. - wa) * (1. - wa)) * .5 + .5);
  float band = textureLod(tGas, vec2(.37, log(r) * 2.6), max(0., lod)).r; n = n * .72 + band * .28;
  float s = smoothstep(.18, .86, n), rim = smoothstep(15., 8., r), thick = smoothstep(3., 3.2, r) * (1. - (1. - rim) * (1. - .75 * s * rim)); 
  float lit = mix(.30, 1.55, s) * mix(.35, 1., rim);
  return vec4(glow(uHeat * heat * g) * lit, clamp(thick * mix(.62, 1.15, s), 0., 1.));
}
void main(){
  vec2 s = (gl_FragCoord.xy - uMid) / uF; float far0 = length(s), wide = mix(atan(far0), far0, uFish); s *= sin(min(wide, PI)) / max(far0, 1e-6); vec3 d = normalize(uFwd * cos(min(wide, PI)) + uRight * s.x + uUp * s.y); float m = -dot(d, uX); vec3 side = d + uX * m; float sn = length(side); side /= max(sn, 1e-6); float a = atan(sn, m);
  bool dark = a < uEdge; float row = rowOf(a, dark); int base = dark ? ROWS : 0; float end = dark ? 1e4 : endOf(row), en = uE - uP * m; // en: how much energy the light lost or gained on the way to you
  // Where the ray crosses the plane of the disk (its axis is y): once, and again every half turn.
  float h = uX.y, v = side.y, p0 = atan(-h, v); if (p0 < 0.) p0 += PI; if (p0 < 1e-4) p0 += PI;
  float L = -(uR * sn / max(en, 1e-3)) * (uX.z * side.x - uX.x * side.z); // turning force of the light about the axis
  vec3 sum = vec3(0.); float open = 1.;
  float thin = .008 * uEdge * uF, real = smoothstep(1.2, 2.6, thin); // how many dots wide the third picture of the disk is: a hair around the dark
  for (int k = 0; k < 3; k++) {
    float p = p0 + float(k) * PI, u = along(row, base, p), r = 1. / max(u, .02); vec3 at = uX * cos(p) + side * sin(p); vec2 q = at.xz / max(1e-4, length(at.xz)) * r; float grain = min(60., max(length(dFdx(q)), length(dFdy(q))));
    if (p < end && r > 3. && r < 15. && uGas > 0. && en > 0. && p < DP * float(COLS - 1)) { float g = sqrt(1. - 1.5 / r) / (en * (1. - sqrt(.5 / (r * r * r)) * L)); vec4 c = gas(q, g, grain); c.a *= uGas * (k > 1 ? real : 1.); sum += open * c.a * c.rgb; open *= 1. - c.a; }
  }
  if (uGas > 0. && real < 1. && en > 0.) { float off = (a - uEdge) * uF - .4, g = clamp(.8165 / (en * (1. - .1048 * L)), .2, 4.), part = uGas * (1. - real) * min(1., thin * .75 * exp(-off * off / .9)); sum += open * part * glow(uHeat * .9 * g) * .95; open *= 1. - part * .6; } // too thin to hit dot by dot, so it is drawn as a soft line with the same amount of light
  { float l = max(1e-5, dot(sum, vec3(.3, .55, .15))); sum = l * pow(max(sum, 0.) / l, vec3(1.95)) * uShine; } // the colors of heat, made stronger
  if (uPart == 1) { o = vec4(min(sum, vec3(24.)), 1.); return; }
  float e2 = dark || end > 100. ? 0. : end; vec3 far = uTurn * (uX * cos(e2) + side * sin(e2)); vec3 sky = textureGrad(tSky, far, dFdx(far), dFdy(far)).rgb;
  if (!dark && end < 100. && en > 0.) { float k = clamp(1. / en, .5, 3.4); sky *= k * k * uSky; sky = mix(sky, dot(sky, vec3(.33)) * (k > 1. ? vec3(.72, .92, 1.5) : vec3(1.5, .8, .4)), clamp(abs(k - 1.) * .5, 0., .7)); sum += open * sky; }
  sum += texture(tGlow, gl_FragCoord.xy / uSize).rgb * (dark ? .008 : .1);
  float top = max(1e-5, max(sum.r, max(sum.g, sum.b)) * 1.05); vec3 c = mix(sum * 1.05 * (1. - exp(-top)) / top, 1. - exp(-sum * 1.05), .42); c *= uShow * (1. - smoothstep(2.6, 3., wide));
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 190.; o = vec4(c, 1.);
}`;
// What the radio dishes would see: gas that glows all the way down, seen through, with no star behind it.
export const RADIO = HEAD + /* glsl */`
uniform vec2 uSize; uniform float uWide; uniform vec3 uX, uRight, uUp, uFwd; out vec4 o;
void main(){
  vec2 s = (gl_FragCoord.xy / uSize - .5) * uWide / uR; vec3 d = normalize(uFwd + uRight * s.x + uUp * s.y); float m = -dot(d, uX); vec3 side = d + uX * m; float sn = length(side); side /= max(sn, 1e-7); float a = atan(sn, m);
  bool dark = a < uEdge; float row = rowOf(a, dark); int base = dark ? ROWS : 0; float end = dark ? 1e4 : endOf(row), en = uE - uP * m, b = uR * sn / en; float p0 = atan(-uX.y, side.y); if (p0 < 0.) p0 += PI; float L = -b * (uX.z * side.x - uX.x * side.z), sum = 0.;
  for (int k = 0; k < 3; k++) {
    float p = p0 + float(k) * PI, u = along(row, base, p), r = 1. / max(u, .02); if (p > end || r < 1.02 || r > 30.) continue;
    float way = sign(along(row, base, p + .06) - along(row, base, p - .06)), f = 1. - 1. / r, w;
    if (r >= 3.) w = (1. - sqrt(.5 / (r * r * r)) * L) / sqrt(1. - 1.5 / r);
    else { float E = .942809, J = 1.7320508, ur = -sqrt(max(0., E * E - f * (1. + J * J / (r * r)))); w = E / f - L * J / (r * r) - way * sqrt(max(0., 1. - f * b * b / (r * r))) / f * ur; } // inside the last steady orbit the gas falls
    float g = 1. / max(w, .05); sum += g * g * g * exp(-(r - 1.) / .8) * smoothstep(1.05, 2.3, r);
  }
  o = vec4(sum, 0., 0., 1.);
}`;
export const BLUR = /* glsl */`precision highp float; uniform sampler2D tMap; uniform vec2 uStep, uSize; uniform float uSigma; uniform int uWide; out vec4 o;
void main(){ vec4 c = vec4(0.); float w = 0.; for (int i = -uWide; i <= uWide; i++) { float k = exp(-.5 * float(i * i) / (uSigma * uSigma)); c += texture(tMap, (gl_FragCoord.xy + uStep * float(i)) / uSize) * k; w += k; } o = c / w; }`;
// The colors the telescope team uses: black, red, orange, yellow, white.
export const WARM = /* glsl */`precision highp float; uniform sampler2D tMap; uniform vec4 uBox; uniform float uPeak; out vec4 o; void main(){ vec2 q = (gl_FragCoord.xy - uBox.xy) / uBox.zw; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) { o = vec4(0., 0., 0., 1.); return; } float v = clamp(texture(tMap, q).r / uPeak, 0., 1.); v = pow(v, .85); o = vec4(clamp(vec3(2. * v, 2. * v - .5, 2. * v - 1.), 0., 1.), 1.); }`;
export const DOTS_VERT = /* glsl */`in vec3 position; in vec4 aTint; uniform mat4 projectionMatrix, viewMatrix; uniform float uTex; out vec4 vT; out float vS; void main(){ vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; float s = aTint.a; vS = (2.4 + s * 1.15) * uTex; gl_PointSize = vS + 1.; vT = vec4(aTint.rgb, .35 + s * s * .34); }`;
export const DOTS_FRAG = /* glsl */`precision highp float; in vec4 vT; in float vS; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2. * (vS + 1.) / vS; o = vec4(vT.rgb * vT.a * exp(-d * d * 3.4), 1.); }`;
export const SKY_VERT = /* glsl */`in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`;
export const SKY_FRAG = /* glsl */`precision highp float; uniform sampler2D tSky; uniform mat3 uGal; in vec3 vD; out vec4 o; void main(){ vec3 g = normalize(uGal * vD); vec2 uv = vec2(.5 - atan(g.y, g.x) / 6.2831853, .5 + asin(clamp(g.z, -1., 1.)) / 3.1415927); vec3 c = textureLod(tSky, uv, 0.).rgb; c = mix(vec3(dot(c, vec3(.33))), c, .7) * vec3(.95, .97, 1.05); o = vec4(pow(c, vec3(1.12)) * .62, 1.); }`;
