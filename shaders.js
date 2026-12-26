// All the light on the page. Every body is lit in its own frame: the body is a unit sphere squashed by uOb,
// turned with its map, and uCam and uSun are the camera and the Sun seen from there, in units of its equatorial radius.

export const NOISE = /* glsl */`
float hash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < OCT; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;
const EVEN = '.8';
export const OUT = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

export const BODY_VERT = /* glsl */`
uniform float uOb;
varying vec3 vP; varying vec3 vN; varying vec2 vUvw;
void main(){
  vUvw = uv;
  #ifdef SHAPED
    vP = position; vN = normal;
  #else
    vP = vec3(position.x, position.y * uOb, position.z);
    vN = normalize(vec3(position.x, position.y / uOb, position.z));
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

export const BODY_FRAG = /* glsl */`
#define OCT 3
uniform sampler2D tLow, tHigh, tRing, tClouds, tNight, tWater;
uniform vec3 uCam, uSun, uAtm, uDusk;
uniform vec4 uOcc[4];
uniform int uOccN;
#ifdef TINT
uniform vec3 uTint;
#endif
uniform float uHigh, uTexel, uAtmK, uWrap, uTime, uVeil, uGain, uBump, uPen, uFill, uShade, uFlow, uBands, uRingIn, uRingOut, uEven, uExpo, uSky;
varying vec3 vP; varying vec3 vN; varying vec2 vUvw;
${NOISE}
#ifdef NEAR
// The four squares of the sharpest map that lie under the camera. The whole map is 8 squares across and 4 down.
uniform sampler2D tN0, tN1, tN2, tN3; uniform vec4 uN[4]; uniform float uSide; // uN: column, row from the top, strength
vec2 gx, gy; float sharp = 0.;
vec3 under(vec3 c, sampler2D t, vec4 n, vec2 q, float k){
  vec2 f = q - n.xy; if (n.z <= 0. || f.x < 0. || f.y < 0. || f.x >= 1. || f.y >= 1.) return c;
  vec2 l = f * k + 8. / uSide; sharp = max(sharp, n.z);
  return mix(c, textureGrad(t, vec2(l.x, 1. - l.y), gx * k, gy * k).rgb, n.z);
}
#endif
vec3 pick(vec2 u){
  vec3 c;
  if (uHigh <= 0.) c = texture2D(tLow, u).rgb;
  else { c = texture2D(tHigh, u).rgb; if (uHigh < 1.) c = mix(texture2D(tLow, u).rgb, c, uHigh); }
  #ifdef NEAR
    if (uN[0].z + uN[1].z + uN[2].z + uN[3].z > 0.) {
      vec2 q = vec2(fract(u.x) * 8., (1. - u.y) * 4.); float k = (uSide - 16.) / uSide;
      c = under(c, tN0, uN[0], q, k); c = under(c, tN1, uN[1], q, k); c = under(c, tN2, uN[2], q, k); c = under(c, tN3, uN[3], q, k);
    }
  #endif
  return c;
}
float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
#ifdef ROUGH
// A made-up ground is laid on from three sides and blended, so it does not smear where a lumpy world is steep.
float fold(float b){ return abs(mod(b - .6, 2.4) - 1.2) - .6; }
float side(vec2 q, float o){ return texture2D(tLow, vec2(q.x * .159 + o, .5 + fold(q.y + o * 3.) * .318)).g; }
float high(vec3 q, vec3 w){ return w.x * side(q.zy, .13) + w.y * side(q.xz, .47) + w.z * side(q.xy, .81); }
#endif

void main(){
  vec3 p = vP, n0 = normalize(vN), n = n0, L = uSun, V = normalize(uCam - p);
  float mu = max(dot(n0, V), 0.), fw = length(fwidth(p));
  vec3 col; vec2 uv = vUvw;
  #ifdef NEAR
    gx = dFdx(uv) * vec2(8., 4.); gy = dFdy(uv) * vec2(8., 4.);
  #endif

  #ifdef GAS
    // Two copies of the map drift with the wind and trade places, so the bands stream without ever shearing apart.
    float lat = asin(clamp(n0.y, -1., 1.));
    float wind = sin(lat * uBands) * .6 + sin(lat * uBands * 2.3 + 1.) * .4 + 1.1 * exp(-lat * lat * 30.);
    float a = fract(uTime * .035), b = fract(uTime * .035 + .5);
    vec2 sw = (vec2(noise(p * 9. + uTime * .02), noise(p * 9. + 40. - uTime * .02)) - .5) * .0045 * uFlow;
    vec2 d = vec2(wind * .012 * uFlow, 0.);
    col = mix(pick(uv + d * (a - .5) + sw), pick(uv + d * (b - .5) + sw), abs(a * 2. - 1.));
    float fine = smoothstep(.02, .004, fw) * uFlow;
    if (fine > 0.) col *= 1. + fine * .16 * (fbm(vec3(p.x * 14., p.y * 90., p.z * 14.) + vec3(uTime * .02 * wind, 0., 0.)) - .45);
  #else
    #ifdef ROUGH
      vec3 tri = pow(abs(n0), vec3(5.)); tri /= tri.x + tri.y + tri.z; float raw = high(p, tri); // the picture is mostly height, only a little shade
      col = vec3(mix(.17, raw, .42));
    #else
      col = pick(uv);
    #endif
    #ifndef SMOOTH
      vec3 E = normalize(cross(vec3(0., 1., 0.), n0) + vec3(1e-5, 0., 0.)), N = cross(n0, E);
      #ifdef ROUGH
        float h0 = raw;
      #else
        float h0 = lum(col);
      #endif
      float k = uBump * smoothstep(.02, .004, fw) * (1. - uEven);
      #ifdef ROUGH
        k = uBump * .0215 * smoothstep(.05, .006, fw); float wide = max(.0036, fw * .8);
        if (k > 0.) { n = normalize(n0 - k / wide * ((high(p + E * wide, tri) - raw) * E + (high(p + N * wide, tri) - raw) * N)); k = 0.; }
      #endif
      if (k > 0.) {
        float hx = lum(pick(uv + vec2(uTexel, 0.))), hy = lum(pick(uv + vec2(0., uTexel)));
        n = normalize(n0 - k * ((hx - h0) * E + (hy - h0) * N));
      }
      // Fine grain, so ground stays crisp when the camera is closer than the map is sharp.
      float g = smoothstep(.0045, .0009, fw);
      #ifdef NEAR
        g *= 1. - sharp;
      #endif
      if (g > 0.) {
        float q = fbm(p * 150.), q2 = fbm(p * 150. + E * .35), q3 = fbm(p * 150. + N * .35);
        col *= 1. + g * .32 * (q - .45);
        n = normalize(n - g * .55 * uBump * .35 * ((q2 - q) * E + (q3 - q) * N) * 2.);
      }
    #endif
  #endif

  #ifdef TINT
    col *= uTint;
  #endif
  float cloud = 0., night = 0., water = 0.;
  #ifdef EARTH
    vec3 e = normalize(cross(vec3(0., 1., 0.), n0) + vec3(1e-5, 0., 0.)), nn = cross(n0, e);
    vec2 toUv = vec2(1. / (6.2832 * max(.08, length(n0.xz))), 1. / 3.1416);
    vec2 par = vec2(dot(V, e), dot(V, nn)) / max(.25, mu) * toUv * .004;
    vec2 shade = vec2(dot(L, e), dot(L, nn)) / max(.2, dot(L, n0)) * toUv * .006;
    vec2 cu = uv + vec2(uTime * .00004, 0.);
    cloud = texture2D(tClouds, cu - par).r; cloud = smoothstep(.06, .95, cloud) * uSky;
    float cs = smoothstep(.1, 1., texture2D(tClouds, cu + shade).r) * uSky * (1. - uEven);
    water = texture2D(tWater, uv).r; night = texture2D(tNight, uv).r;
    col = mix(col, col * vec3(.72, .86, 1.12) + vec3(.002, .006, .014), water);
    col *= 1. - .55 * cs * (1. - cloud);
  #endif

  float ndl = dot(n, L), g0 = dot(n0, L);
  float lit = max((ndl + uWrap) / (1. + uWrap), 0.);
  #ifndef ATMOS
    // Dusty ground sends light back the way it came: a full Moon looks flat, not like a ball.
    float s = max(ndl, 0.);
    lit = mix(s, 1.35 * s / (s + mu + .08), .55) * smoothstep(-.02, .05, g0);
  #endif

  float sh = 1.;
  for (int i = 0; i < 4; i++) {
    if (i >= uOccN) break;
    vec3 q = uOcc[i].xyz - p; float t = dot(q, L);
    if (t > 0.) { float r = uOcc[i].w, w = max(t * uPen, .002), x = length(q - L * t);
      sh *= 1. - min(1., r * r / (w * w)) * smoothstep(r + w, max(r - w, 0.), x); }
  }
  // A moon in its planet's shadow goes dim and coppery, not black, as ours does in an eclipse.
  vec3 dusky = mix(vec3(1., .55, .36) * uShade, vec3(1.), sh);
  #ifdef RINGED
    if (p.y * L.y < 0.) {
      vec3 q = p - L * (p.y / L.y); float rr = (length(q.xz) - uRingIn) / (uRingOut - uRingIn);
      if (rr > 0. && rr < 1.) sh *= 1. - .82 * texture2D(tRing, vec2(rr, .5)).a;
    }
  #endif

  #ifdef VEIL
    if (uVeil > 0.) {
      #ifdef TITAN
        float hood = smoothstep(.35, .95, n0.y);
        vec3 v = mix(vec3(.80, .47, .13), vec3(.62, .33, .09), hood) * (1. + .05 * (fbm(vec3(p.x, p.y * 5., p.z) * 2.) - .45));
      #else
        // Venus's clouds: streaks swept back into a sideways V by the wind.
        float la = asin(clamp(n0.y, -1., 1.)), tw = -1.5 * la * la + uTime * .006;
        vec3 q = vec3(cos(tw) * p.x - sin(tw) * p.z, p.y * 2.6, sin(tw) * p.x + cos(tw) * p.z);
        float f = fbm(q * 1.7 + fbm(q * 3.1) * .9), f2 = fbm(q * vec3(5., 11., 5.));
        vec3 v = mix(vec3(.66, .46, .22), vec3(.98, .88, .66), smoothstep(.22, .68, f + (f2 - .45) * .35));
      #endif
      float hole = fbm(p * 3.2 + 9.);
      float veil = smoothstep(0., .25, uVeil * 1.25 - hole);
      col = mix(col, v, uVeil >= 1. ? 1. : veil);
    }
  #endif

  vec3 light = uShade > 0. ? lit * dusky : vec3(lit * sh);
  #ifdef ATMOS
    // Sunlight reddens where it grazes the ground.
    light *= mix(uDusk, vec3(1.), smoothstep(-.05, .32, g0));
  #endif
  #ifdef GAS
    light *= .55 + .45 * pow(mu, .55);
  #endif
  // Close to the ground the light evens out, as it does in the pictures laid there.
  light = mix(light, vec3(${EVEN}), uEven);
  vec3 outc = col * light * uGain * uExpo;

  #ifdef EARTH
    float sun = lit * sh;
    vec3 H = normalize(L + V); float nh = max(dot(n0, H), 0.);
    float glint = (pow(nh, 420.) * 2.2 + pow(nh, 60.) * .26) * water * (1. - cloud) * smoothstep(0., .2, g0) * (1. - uEven);
    outc += glint * vec3(1., .86, .66) * sh;
    vec3 cl = vec3(1.02, 1.0, .98) * mix(vec3(1.), vec3(1.05, .66, .45), smoothstep(.28, -.02, g0)) * max((g0 + .1) / 1.1, 0.) * uGain * .92;
    outc = mix(outc, cl * sh, cloud * .93);
    float dark = smoothstep(.06, -.16, g0) * (1. - uEven);
    outc += vec3(1., .69, .36) * pow(night, 1.25) * 2.6 * dark * (1. - cloud * .75);
    outc += col * vec3(.004, .007, .014) * dark;
  #else
    outc += col * .0045;
  #endif

  outc += col * uGain * uFill;
  #ifdef ATMOS
    float path = pow(1. - mu, 3.) * 1.25 + .055;
    float day = smoothstep(-.22, .35, g0) * mix(1., sh, .6);
    vec3 haze = mix(uDusk * uAtm * 1.6, uAtm, smoothstep(-.05, .3, g0));
    outc += haze * path * day * uAtmK * (1. - uEven);
  #endif

  gl_FragColor = vec4(outc, 1.);
  ${OUT}
}`;

// A picture of a real place, laid on the ground where it belongs. Its edges melt into the map around it.
export const SITE_VERT = /* glsl */`
attribute vec3 aUp; varying vec2 vU; varying vec3 vN;
void main(){ vU = uv; vN = aUp; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const SITE_FRAG = /* glsl */`
uniform sampler2D tMap; uniform float uA, uTone, uEven, uExpo, uGain; uniform vec3 uSun, uCam;
varying vec2 vU; varying vec3 vN;
void main(){
  vec3 n = normalize(vN); float s = max(dot(n, uSun), 0.), mu = max(dot(n, normalize(uCam - n)), 0.);
  float lit = mix(mix(s, 1.35 * s / (s + mu + .08), .55) * smoothstep(-.02, .05, s), ${EVEN}, uEven);
  vec2 e = min(vU, 1. - vU); float a = smoothstep(0., .09, e.x) * smoothstep(0., .09, e.y) * uA;
  gl_FragColor = vec4(texture2D(tMap, vU).rgb * uTone * uGain * uExpo * lit, a);
  ${OUT}
}`;

// The glow outside a planet's edge: how much air each line of sight passes through, and how the Sun lights it.
export const AIR_VERT = /* glsl */`
uniform float uTop; varying vec3 vP;
void main(){ vP = position * (1. + uTop); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const AIR_FRAG = /* glsl */`
uniform vec3 uCamS, uSunS, uAtm, uDusk; uniform float uH, uK, uTop, uBack;
varying vec3 vP;
void main(){
  vec3 D = normalize(vP - uCamS); float t = -dot(uCamS, D);
  vec3 q = uCamS + D * t; float b = length(q);
  if (t < 0.) discard;
  float alt = b - 1.;
  float rim = smoothstep(-.012, .002, alt);
  float den = exp(-max(alt, 0.) / uH) * (1. - smoothstep(uTop * .55, uTop, alt));
  float g = dot(q / b, uSunS);
  float day = smoothstep(-.32, .3, g);
  float fwd = pow(max(dot(D, uSunS), 0.), 9.) * uBack;
  vec3 c = mix(uDusk * uAtm * 2., uAtm, smoothstep(-.12, .3, g)) * (day + fwd * smoothstep(-.9, .2, g));
  gl_FragColor = vec4(c * den * rim * uK, 1.);
  ${OUT}
}`;

export const RING_VERT = /* glsl */`
varying vec3 vP;
void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const RING_FRAG = /* glsl */`
#define OCT 3
uniform sampler2D tRing; uniform vec3 uCam, uSun; uniform float uOb, uRingIn, uRingOut, uGain, uGrain, uAlpha;
varying vec3 vP;
${NOISE}
void main(){
  float r = length(vP.xz), u = (r - uRingIn) / (uRingOut - uRingIn);
  float fw = fwidth(r), pen = max(fwidth(u), 1e-5), rim = clamp(min(u, 1. - u) / pen + .5, 0., 1.); // the edges fade over one pixel, so they stay smooth
  if (rim <= 0.) discard;
  vec4 t = texture2D(tRing, vec2(clamp(u, 0., 1.), .5)); t.a *= rim;
  // Thousands of ringlets finer than the picture can hold, seen only from close by.
  float fine = uGrain * smoothstep(.0035, .0004, fw);
  if (fine > 0.) t.a *= 1. + fine * .9 * (noise(vec3(r * 900., 3., 7.)) * .6 + noise(vec3(r * 2600., 1., 2.)) * .4 - .5);
  // The planet's shadow, soft at its edge.
  vec3 P = vec3(vP.x, 0., vP.z), S = vec3(uSun.x, uSun.y / uOb, uSun.z), sn = normalize(S);
  float along = dot(P, sn), miss = length(P - sn * along);
  float soft = max(.0135, fwidth(miss)), sh = along < 0. ? smoothstep(1. - soft, 1. + soft, miss) : 1.;
  float same = sign(uSun.y) * sign(uCam.y), el = abs(uSun.y);
  vec3 V = normalize(uCam - vP);
  float back = pow(max(dot(-V, uSun), 0.), 6.);
  float bright;
  if (same > 0.) bright = .55 + .75 * smoothstep(0., .35, el) + .25 * pow(max(dot(V, uSun), 0.), 10.);
  else bright = (.16 + .9 * t.a * (1. - t.a)) * (.5 + smoothstep(0., .35, el)) + back * 1.4 * (1. - t.a);
  vec3 c = t.rgb * bright * sh * uGain + t.rgb * .004;
  gl_FragColor = vec4(c, clamp(t.a * 1.12, 0., 1.) * uAlpha);
  ${OUT}
}`;

export const SUN_FRAG = /* glsl */`
#define OCT 4
uniform sampler2D tLow; uniform vec3 uCam; uniform float uTime;
varying vec3 vP; varying vec3 vN; varying vec2 vUvw;
${NOISE}
void main(){
  vec3 n = normalize(vN), V = normalize(uCam - vP); float mu = max(dot(n, V), 0.);
  float t = uTime * .02;
  vec3 q = vP * 3.; vec3 w = (vec3(noise(q + t), noise(q + 8. - t), noise(q + 21.)) - .5) * .8;
  float cells = fbm(vP * 26. + w * 5. + t * 2.), big = fbm(vP * 5.5 + w * 2.2 - t);
  float fw = length(fwidth(vP));
  float grain = noise(vP * 130. + w * 9. + t * 5.) * smoothstep(.012, .003, fw);
  float m = dot(texture2D(tLow, vUvw + w.xy * .006).rgb, vec3(.35, .5, .15));
  float heat = .34 + .62 * m + .55 * (cells - .45) + .4 * (big - .45) + .22 * (grain - .4) * step(.0001, grain);
  heat = max(heat, .02);
  float spot = smoothstep(.70, .80, fbm(vP * 4.2 + 31.)) * smoothstep(.75, .4, abs(n.y));
  heat *= 1. - .8 * spot;
  vec3 c = mix(vec3(.62, .05, .002), vec3(1., .27, .02), smoothstep(.15, .6, heat));
  c = mix(c, vec3(1., .58, .16), smoothstep(.55, .95, heat));
  c = mix(c, vec3(1., .90, .62), smoothstep(.95, 1.45, heat));
  c *= (.10 + .85 * heat * heat) * (.30 + .70 * pow(mu, .7));
  c += vec3(1., .26, .04) * pow(1. - mu, 3.) * .35;
  gl_FragColor = vec4(c, 1.);
  ${OUT}
}`;

// The Sun's glow: a flat card that always faces the camera. uR is the Sun's radius on the card (the card runs -1 to 1).
export const GLOW_VERT = /* glsl */`
uniform float uSize; varying vec2 vC;
void main(){ vC = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }`;
export const GLOW_FRAG = /* glsl */`
#define OCT 4
uniform float uR, uTime, uK, uRays; varying vec2 vC;
${NOISE}
void main(){
  float d = length(vC); if (d > 1.) discard;
  float x = max(d - uR * .96, 0.) / uR, edge = 1. - smoothstep(.55, 1., d);
  float g = .62 * exp(-x * 5.) + .16 / (1. + x * x * 3.5) + .03 / (1. + x * .8);
  if (uRays > 0.) {
    vec2 a = vC / max(d, 1e-4);
    float r = fbm(vec3(a * 2.6, d * 1.4 / uR * .35 - uTime * .015) + 5.), r2 = noise(vec3(a * 9., uTime * .03));
    g *= mix(1., .45 + 1.25 * r * (.7 + .5 * r2), uRays * smoothstep(0., .5, x));
  }
  vec3 c = mix(vec3(1., .42, .12), vec3(1., .8, .52), exp(-x * 1.3)) * g * edge * uK;
  gl_FragColor = vec4(c, 1.);
  ${OUT}
}`;

export const SKY_VERT = /* glsl */`
varying vec3 vD;
void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`;
export const SKY_FRAG = /* glsl */`
uniform sampler2D tSky; uniform mat3 uGal; uniform float uK; varying vec3 vD;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 g = normalize(uGal * vD);
  vec2 uv = vec2(.5 - atan(g.y, g.x) / 6.2831853, .5 + asin(clamp(g.z, -1., 1.)) / 3.1415927);
  vec3 c = texture2D(tSky, uv).rgb; float l = dot(c, vec3(.33));
  c = mix(vec3(l), c, .55) * vec3(.92, .97, 1.08);
  c = pow(c, vec3(1.05)) * uK + vec3(.0009, .0011, .0017);
  gl_FragColor = vec4(c, 1.);
  ${OUT}
  gl_FragColor.rgb += (h(gl_FragCoord.xy) - .5) / 170.; // breaks up banding in the dark
}`;

export const STAR_VERT = /* glsl */`
attribute vec4 aTint; uniform float uDpr, uK; varying vec4 vT; varying float vS;
void main(){
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww;
  float s = aTint.a; vS = max(2., s * 1.35) * uDpr; gl_PointSize = vS; vT = vec4(aTint.rgb, min(1., .12 + s * s / 3.2) * uK);
}`;
export const STAR_FRAG = /* glsl */`
varying vec4 vT; varying float vS;
void main(){
  float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 4.5) * (1. - smoothstep(.75, 1., d));
  gl_FragColor = vec4(vT.rgb * a * vT.a * 1.9, 1.);
}`;

// Points and orbit lines share one rule for turning real distances into drawn ones, so they always agree.
const SPREAD = /* glsl */`
uniform float uS; uniform vec4 uMap; // drawn = x + y * r^z when compressed, w * r when true
vec3 spread(vec3 v){ float r = max(length(v), 1e-6); return v / r * exp(mix(log(uMap.x + uMap.y * pow(r, uMap.z)), log(uMap.w * r), uS)); }
`;
// Thousands of real asteroids, each on its own orbit. The graphics card works out where every one of them is.
export const BELT_VERT = /* glsl */`
attribute vec4 aOrb, aTurn; uniform float uDays, uDpr, uH, uLift; uniform vec4 uPick; varying vec4 vC;
${SPREAD}
void main(){ // aOrb: size of the orbit, degrees a day, e, brightness; aTurn: tilt, node, angle to the closest point, where it was on the first day (as shares of a turn, the tilt of half a turn)
  float e = aOrb.z, M = (fract(aTurn.w + fract(aOrb.y / 360. * uDays) + .5) - .5) * 6.2831853, E = M + e * sin(M) * (1. + e * cos(M));
  for (int i = 0; i < 4; i++) E -= (E - e * sin(E) - M) / (1. - e * cos(E));
  float x = aOrb.x * (cos(E) - e), y = aOrb.x * sqrt(1. - e * e) * sin(E), w = aTurn.z * 6.2831853, n = aTurn.y * 6.2831853, I = aTurn.x * 3.14159265;
  float cw = cos(w), sw = sin(w), cn = cos(n), sn = sin(n), ci = cos(I), si = sin(I);
  vec3 v = vec3((cw * cn - sw * sn * ci) * x + (-sw * cn - cw * sn * ci) * y, sw * si * x + cw * si * y, -((cw * sn + sw * cn * ci) * x + (-sw * sn + cw * cn * ci) * y));
  vec4 m = modelViewMatrix * vec4(spread(v), 1.); gl_Position = projectionMatrix * m;
  float size = uH * .05 * aOrb.w / max(-m.z, .001), a = aOrb.x; gl_PointSize = clamp(size, 1.15 + uLift * aOrb.w * .7, 2.8 + uLift) * uDpr;
  vec3 c = a > 25. ? vec3(.46, .56, .74) : a > 5.8 ? vec3(.44, .70, .66) : a > 4.9 ? vec3(.86, .58, .34) : mix(vec3(.86, .68, .50), vec3(.62, .60, .60), smoothstep(2.4, 3.1, a));
  vC = vec4(c, aOrb.w * min(.95, size * 1.3 + .24 + uLift * .20));
}`;
export const BELT_FRAG = /* glsl */`
uniform float uK; varying vec4 vC;
void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb * vC.a * uK * (1. - smoothstep(.4, 1., d)), 1.); }`;

export const LINE_VERT = /* glsl */`
attribute vec3 aA, aB; attribute vec2 aT; uniform vec2 uRes; uniform float uWidth, uNear;
varying float vT, vSide, vZ;
${SPREAD}
void main(){
  vec3 a = (modelViewMatrix * vec4(spread(aA), 1.)).xyz, b = (modelViewMatrix * vec4(spread(aB), 1.)).xyz;
  float z = -uNear * 1.01;
  if (a.z > z && b.z > z) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (a.z > z) a = mix(a, b, (z - a.z) / (b.z - a.z)); else if (b.z > z) b = mix(b, a, (z - b.z) / (a.z - b.z));
  vec4 ca = projectionMatrix * vec4(a, 1.), cb = projectionMatrix * vec4(b, 1.);
  vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes; float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.);
  vec4 c = position.x < .5 ? ca : cb;
  vec2 off = vec2(-d.y, d.x) * position.y * (uWidth * .5 + 1.);
  c.xy += off * 2. / uRes * c.w; gl_Position = c;
  vT = position.x < .5 ? aT.x : aT.y; vSide = position.y * (uWidth * .5 + 1.); vZ = -(position.x < .5 ? a.z : b.z);
}`;
export const LINE_FRAG = /* glsl */`
uniform vec3 uTint; uniform float uHead, uK, uWidth, uFadeA, uFadeB; varying float vT, vSide, vZ;
void main(){
  float behind = fract(uHead - vT + 1.), tail = pow(1. - behind, 2.2);
  float a = (.13 + .87 * tail) * uK * smoothstep(uFadeA, uFadeB, vZ);
  a *= 1. - smoothstep(uWidth * .5 - .4, uWidth * .5 + .8, abs(vSide));
  if (a < .003) discard;
  gl_FragColor = vec4(uTint, a);
}`;
