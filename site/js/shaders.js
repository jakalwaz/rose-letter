// The small programs that run on the graphics card.
import { PETALS, READ } from './rose.js';
import { SHEET } from './print.js';

export const SKIES = 16; // directions that daylight is measured from, to find the dark places between petals
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;

export const DEPTH = [`${HEAD}layout(location=0) in vec3 p; uniform mat4 cam; void main() { gl_Position = cam * vec4(p, 1.); }`, `${HEAD}void main() {}`];

export const FLOWER = [`${HEAD}
layout(location=0) in vec3 p; layout(location=1) in vec3 face; layout(location=2) in vec2 at; layout(location=3) in vec4 kind;
uniform mat4 cam, sky[${SKIES}]; uniform vec3 ways[${SKIES}]; uniform sampler2DShadow dim;
out vec3 w, n; out vec2 s, flat_; out vec2 open; flat out vec4 k;
void main() {
  w = p; n = face; s = at; k = kind; gl_Position = cam * vec4(p, 1.);
  float x = abs(at.x), v = at.y, girth = v < .64 ? mix(.26, 1., pow(sin(v / .64 * 1.5708), 1.15)) : 1. - .24 * pow((v - .64) / .36, 2.6);
  flat_ = vec2(at.x * girth, v * (1. - .27 * pow(x, 3.)) + .045 * x * x); // the petal pressed flat, which is what gets printed
  vec2 got = vec2(0), all = vec2(1e-4);
  for (int i = 0; i < ${SKIES}; i++) {
    float d = dot(face, ways[i]), side = d < 0. ? -1. : 1.; vec3 q = (sky[i] * vec4(p + face * side * .012, 1.)).xyz;
    float lit = any(greaterThan(abs(q.xy), vec2(.98))) ? 1. : texture(dim, vec3((vec2(i % 4, i / 4) + q.xy * .5 + .5) / 4., q.z * .5 + .496));
    float share = abs(d) * (.4 + .6 * max(ways[i].y, 0.)); vec2 pick = d < 0. ? vec2(0, share) : vec2(share, 0);
    got += pick * lit; all += pick;
  }
  open = got / all;
}`, `${HEAD}
in vec3 w, n; in vec2 s, flat_, open; flat in vec4 k;
uniform vec3 eye, key, back; uniform mat4 sun; uniform sampler2DShadow shade; uniform sampler2D ink; uniform float shown, time; out vec4 o;
float hash(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// How high the surface stands, for the veins and the nap.
float height(vec2 f, vec2 at, float fine) {
  if (k.x < .5) return noise(vec2(at.x * 30., at.y * 2.5 + k.y)) * .5 + noise(f * 150.) * .12 * fine;
  if (k.x < 1.5) return noise(vec2(at.x * 9., at.y * 26.) + k.y) * .45 - .7 * smoothstep(.2, .0, abs(fract(at.y * 8. - abs(at.x) * 1.6) - .5) * 2.) * smoothstep(1., .5, abs(at.x)) - .6 * smoothstep(.09, .0, abs(at.x));
  return noise(vec2(at.x * 5., at.y * 60.));
}
float lit(vec3 at) {
  vec3 q = (sun * vec4(at, 1.)).xyz * .5 + .5; if (any(greaterThan(abs(q.xy - .5), vec2(.495)))) return 1.;
  float a = hash(gl_FragCoord.xy) * 6.28, sum = 0.;
  for (int i = 0; i < 6; i++) { float r = .0062 * sqrt((float(i) + .5) / 6.), g = a + float(i) * 2.4; sum += texture(shade, vec3(q.xy + r * vec2(cos(g), sin(g)), q.z - .0035)); }
  return sum / 6.;
}
// Where a point on a petal is on the printed sheet. Petals you can read have their own page; the rest share four.
vec2 page(float across, float down, float place, bool big) {
  vec2 cell = big ? vec2(${SHEET.read.w}, ${SHEET.read.h}) : vec2(${SHEET.fill.w}, ${SHEET.fill.h}); down = clamp(down, .004, .996);
  return vec2((mod(place, 2.) + across * .5 + .5) * cell.x / ${SHEET.w}., ((big ? 0. : ${SHEET.read.h * Math.ceil(READ / 2)}.) + (floor(place / 2.) + down) * cell.y) / ${SHEET.h}.);
}
vec3 tone(vec3 c) { c *= .7; return pow(clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.), vec3(1. / 2.2)); }
void main() {
  if (hash(floor(gl_FragCoord.xy)) > shown) discard;
  vec3 v = normalize(eye - w), face = normalize(n); bool outer = dot(face, v) > 0.; vec3 m = outer ? face : -face;
  float seen = outer ? open.x : open.y, through = outer ? open.y : open.x, far = distance(eye, w);
  float rim = min((1. - abs(s.x)) * k.z, (1. - s.y) * k.w), fine = smoothstep(3.4, 1.2, far);
  vec3 base, glow, sheen; float thin, gloss;
  if (k.x < .5) {
    float rank = k.y / ${PETALS - 1}., vein = noise(vec2(s.x * 30., s.y * 2.5 + k.y)), blotch = noise(flat_ * 4. + k.y * 7.);
    base = mix(vec3(.13, .001, .009), vec3(.34, .004, .018), smoothstep(.25, 1., s.y) * .75 + blotch * .35) * mix(1.12, .82, rank) * (.74 + .2 * vein + .3 * blotch);
    base = mix(base, vec3(.58, .04, .05), .5 * smoothstep(.05, .0, rim));
    glow = vec3(1., .055, .045); sheen = vec3(.8, .06, .12); thin = mix(.35, 1., smoothstep(.2, .9, s.y)); gloss = .03;
  } else if (k.x < 1.5) {
    float ribs = abs(fract(s.y * 8. - abs(s.x) * 1.6) - .5) * 2., rib = smoothstep(.16, .0, ribs) * smoothstep(1., .5, abs(s.x)), mid = smoothstep(.07, .02, abs(s.x));
    float young = noise(vec2(k.y * 3.1, 1.));
    base = mix(vec3(.018, .075, .028), vec3(.05, .13, .035), young) * (outer ? 1.5 : 1.) + vec3(.03, .05, .02) * (rib * .5 + mid); base = mix(base, vec3(.16, .035, .03), .5 * smoothstep(.02, .0, rim));
    glow = vec3(.16, .38, .04); sheen = vec3(.16, .24, .18); thin = .5; gloss = .35;
  } else {
    base = k.x < 2.5 ? mix(vec3(.045, .10, .03), vec3(.13, .05, .035), smoothstep(.35, .9, noise(vec2(s.x * 2., s.y * 12.)))) : mix(vec3(.10, .10, .04), vec3(.30, .045, .035), s.y);
    glow = vec3(0); sheen = vec3(.12, .16, .10); thin = 0.; gloss = .2;
  }
  vec3 wx = dFdx(w), wy = dFdy(w), r1 = cross(wy, m), r2 = cross(m, wx); float turn = dot(wx, r1), here = height(flat_, s, fine);
  vec3 slope = sign(turn) * ((height(flat_ + dFdx(flat_), s + dFdx(s), fine) - here) * r1 + (height(flat_ + dFdy(flat_), s + dFdy(s), fine) - here) * r2);
  m = normalize(abs(turn) * m - slope * (k.x < .5 ? .0045 : .012) * (outer ? 1. : -1.));
  float side = dot(m, key), sunny = lit(w + (side > 0. ? 1. : -1.) * m * .014), facing = max(dot(m, v), 0.);
  float shut = seen * seen, soft = clamp((side + .2) / 1.2, 0., 1.);
  vec3 light = mix(vec3(.12, .14, .20), vec3(.42, .40, .46), m.y * .5 + .5) * mix(shut, seen, .35) + vec3(2.05, 1.75, 1.5) * soft * soft * sunny * mix(.5, 1., seen);
  vec3 c = base * light / (1. - base * .75 * (1. - seen)); // light that bounces between red petals comes out redder
  c += base * glow * thin * (vec3(2.6, 1.5, 1.2) * max(-side, 0.) * sunny + .55 * through * through); // light coming through from behind
  c += sheen * pow(1. - facing, 3.) * .42 * seen * (.4 + soft); // velvet is brightest where you look along it
  c += vec3(.75, .82, 1.) * pow(1. - facing, 4.) * max(dot(m, back) + .35, 0.) * .5 * shut;
  c += gloss * vec3(1., .95, .85) * pow(max(dot(m, normalize(key + v)), 0.), 38.) * sunny * 1.4;
  if (k.x < .5) {
    float line = smoothstep(.013 + fwidth(rim), .003, rim); c += vec3(1., .42, .36) * line * (.04 + .5 * seen * (.15 + soft * sunny)) * mix(.55, 1., fine); // the lit edge
    float lean = dot(vec2(sin(k.y * 2.4), cos(k.y * 2.4)), normalize(eye.xz)); bool near = lean > 0.; // the small print turns over as its petal passes the side, so it is never upside down
    bool big = k.y > ${PETALS - READ}. - .5 && !outer; vec2 uv = big ? page(flat_.x, (flat_.y - ${SHEET.read.from}) / ${(SHEET.read.to - SHEET.read.from).toFixed(3)}, k.y - ${PETALS - READ}., true) : page(outer || near ? flat_.x : -flat_.x, near && !outer ? flat_.y : 1. - flat_.y, mod(k.y, 4.), false);
    vec2 word = texture(ink, uv).rg * (big || outer ? 1. : smoothstep(.0, .2, abs(lean))); float halo = textureLod(ink, uv, big ? 4.5 : 3.5).g, bright = .3 + .7 * smoothstep(.0, 1.4, dot(light, vec3(.33)));
    c = mix(c, c * 1.3 + vec3(.95, .34, .26) * bright, word.r * (big ? .75 : .4)); c = mix(c, vec3(2.5, 1.95, 1.35) * bright, word.g * .95 * float(big)); if (!big) c = mix(c, c * 1.2 + vec3(.95, .36, .28) * bright, word.g * .6); c += vec3(.9, .22, .12) * halo * bright * .22;
    vec2 spot = flat_ * vec2(k.z, k.w) * 130., cell = floor(spot), off = fract(spot) - .5; float star = hash(cell + k.y * 13.); // a little glitter, thickest at the lips
    c += vec3(1.5, 1.1, .8) * step(1. - .012 * smoothstep(.16, .0, rim), star) * pow(.5 + .5 * sin(time * 1.7 + star * 9e4), 6.) * seen * smoothstep(1., 2.4, far) * smoothstep(.45, .1, length(off));
  }
  o = vec4(mix(tone(c), vec3(.05, .045, .04), smoothstep(-2.6, -4.3, w.y)), 1.); // the stem goes down into the dark
}`];

export const NIGHT = [`${HEAD}out vec2 q; void main() { q = vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1); gl_Position = vec4(q, 1, 1); }`, `${HEAD}
in vec2 q; uniform vec3 spot; uniform float wide, warm; out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float d = length((q - spot.xy) * vec2(wide, 1.)), g = length(q * vec2(min(wide, 1.), .8));
  vec3 c = mix(vec3(.052, .088, .078), vec3(.014, .026, .026), smoothstep(.0, 1.25, g)); c += vec3(.20, .035, .035) * exp(-d * d / (spot.z * spot.z)) * warm;
  o = vec4(c + (hash(gl_FragCoord.xy) - .5) / 160., 1.);
}`];

// Every speck leaves the letter, circles once and lands on the bud. A few loose petals drift past afterwards.
export const SPECKS = [`${HEAD}
layout(location=0) in vec3 to; layout(location=1) in vec4 r;
uniform mat4 cam; uniform vec4 paper; uniform float t, dot_, time, close; uniform int drift; out vec4 c; flat out vec2 turn;
void main() {
  turn = vec2(r.x * 6.28 + time * (r.y - .5) * 1.4, .45 + .55 * abs(sin(time * (.4 + r.z) + r.w * 6.)));
  if (drift == 1) {
    float fall = fract(r.y - time * (.010 + .014 * r.z)); vec3 q = vec3((r.x - .5) * 5. + .35 * sin(time * .5 + r.w * 9.), fall * 5. - 3., (r.z - .5) * 4.5);
    gl_Position = cam * vec4(q, 1); gl_PointSize = dot_ * (22. + 26. * r.w) / gl_Position.w; c = vec4(mix(vec3(.20, .008, .02), vec3(.42, .02, .05), r.w), .9 * smoothstep(0., .1, fall) * smoothstep(1., .9, fall) * smoothstep(.75, .35, close)); return; // none in the way while she reads
  }
  float go = smoothstep(0., 1., clamp(t * 1.5 - r.z * .5, 0., 1.)), swirl = go * (1. - go) * 4.;
  vec4 a = vec4(mix(paper.xy, paper.zw, r.xy), 0, 1), b = cam * vec4(to, 1); b /= b.w;
  float g = r.w * 6.28 + t * 5.; vec2 q = mix(a.xy, b.xy, go) + vec2(cos(g), sin(g)) * swirl * (.05 + .3 * r.z * r.z);
  gl_Position = vec4(q, 0, 1); gl_PointSize = dot_ * (1.1 + 2.4 * r.w * r.w);
  vec3 land = to.y > -.05 ? mix(vec3(.75, .06, .10), vec3(1., .45, .35), step(.85, r.w)) : vec3(.25, .48, .24);
  c = vec4(mix(vec3(.98, .9, .74), land, smoothstep(.35, 1., go)), min(1., t * 12.) * (1. - smoothstep(.93, 1.15, t)));
}`, `${HEAD}
in vec4 c; flat in vec2 turn; uniform int drift; out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.; float a = c.a, light = 1.;
  if (drift == 1) {
    q = mat2(cos(turn.x), -sin(turn.x), sin(turn.x), cos(turn.x)) * q; q.x /= turn.y; q.y += .1;
    float u = clamp((q.y + .88) / 1.62, 0., 1.), top = 1. - .1 * exp(-q.x * q.x * 40.), edge = .66 * pow(sin(3.1416 * pow(u / top, 1.35)) + .001, .62); a *= smoothstep(.05, -.05, abs(q.x) - edge) * step(u, top) * step(.001, u); light = .55 + .6 * u + .35 * q.x + .6 * smoothstep(.14, .0, edge - abs(q.x));
  } else a *= smoothstep(1., .3, length(q));
  o = vec4(c.rgb * light * a, a);
}`];
