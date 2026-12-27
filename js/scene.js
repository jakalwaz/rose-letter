// Draws the rose: the night behind it, printed petals, the dust it gathers from, and petals drifting past.
import { CORNERS, MOVING, PARTS, mesh, skin, triangles } from './rose.js';
import { camera, shine } from './camera.js';
import { DEPTH, FLOWER, NIGHT, SKIES, SPECKS } from './shaders.js';
import { SHEET, printSheet } from './print.js';

const DUST = 11000, DRIFT = 16, SKY = 1536, SUN = 2048, HEAD = [0, 0.4, 0];
// Directions spread evenly over the sky and a little below the horizon.
const WAYS = Array.from({ length: SKIES }, (_, i) => { const y = 0.97 - (i / (SKIES - 1)) * 1.3, r = Math.sqrt(1 - y * y); return [r * Math.cos(i * 2.4), y, r * Math.sin(i * 2.4)]; });
const SKYVIEWS = WAYS.map((w) => shine(w, HEAD, 1.45));

function program(gl, [vertex, fragment]) {
  const p = gl.createProgram(), places = new Map();
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  return { p, u: (name) => { if (!places.has(name)) places.set(name, gl.getUniformLocation(p, name)); return places.get(name); } };
}
function shadowMap(gl, size) {
  const map = gl.createTexture(), frame = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, map); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
  gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { map, frame };
}
// The light stays put while the flower turns, so directions are given relative to where you stand.
const from = (yaw, [x, y, z]) => { const c = Math.cos(yaw), s = Math.sin(yaw), n = Math.hypot(x, y, z); return [(c * x + s * z) / n, y / n, (c * z - s * x) / n]; };

export function createScene(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const flower = program(gl, FLOWER), depth = program(gl, DEPTH), night = program(gl, NIGHT), specks = program(gl, SPECKS), sheet = gl.createTexture();
  const fill = (type, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, use); return b; };
  const point = (i, n, stride, start) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, start * 4); };

  const rose = gl.createVertexArray(), order = triangles(), bud = mesh(0), headOrder = MOVING.reduce((n, p) => n + p.nu * p.nv * 6, 0);
  gl.bindVertexArray(rose);
  const corners = fill(gl.ARRAY_BUFFER, bud, gl.DYNAMIC_DRAW);
  point(0, 3, 6, 0); point(1, 3, 6, 3);
  fill(gl.ARRAY_BUFFER, skin(), gl.STATIC_DRAW);
  point(2, 2, 6, 0); point(3, 4, 6, 2);
  fill(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);

  const dust = gl.createVertexArray(), petals = PARTS.filter((p) => p.kind === 0).reduce((n, p) => n + (p.nu + 1) * (p.nv + 1), 0);
  gl.bindVertexArray(dust);
  fill(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: DUST }, () => {
    const o = Math.floor(Math.random() < 0.68 ? Math.random() * petals : petals + Math.random() * (CORNERS - petals)) * 6;
    return [bud[o], bud[o + 1], bud[o + 2], Math.random(), Math.random(), Math.random(), Math.random()];
  }).flat()), gl.STATIC_DRAW);
  point(0, 3, 7, 0); point(1, 4, 7, 3);
  gl.bindVertexArray(null);

  const sky = shadowMap(gl, SKY), sun = shadowMap(gl, SUN);
  let shape = 0, scale = 1, detail = 1, skyDone = false, printed = null;

  function castSky() {
    const cell = SKY / 4;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sky.frame); gl.viewport(0, 0, SKY, SKY); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(depth.p);
    SKYVIEWS.forEach((m, i) => { gl.viewport((i % 4) * cell, Math.floor(i / 4) * cell, cell, cell); gl.uniformMatrix4fv(depth.u('cam'), false, m); gl.drawElements(gl.TRIANGLES, headOrder, gl.UNSIGNED_SHORT, 0); });
    skyDone = true;
  }
  function castSun(view) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, sun.frame); gl.viewport(0, 0, SUN, SUN); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(depth.p);
    gl.uniformMatrix4fv(depth.u('cam'), false, view); gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
  }
  const bind = (unit, map) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, map); };

  return {
    print(lines) {
      const room = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= SHEET.h ? 1 : 0.5;
      printed = printSheet(lines, room);
      bind(0, sheet); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, printed); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      printed.width = 0; // gives the memory back
    },
    // With no size given, fills its place on the page.
    size(w, h) {
      const box = canvas.getBoundingClientRect();
      scale = w ? w / 400 : Math.min(devicePixelRatio, 2) * detail;
      Object.assign(canvas, { width: w ?? Math.round(box.width * scale), height: h ?? Math.round(box.height * scale) });
    },
    ease() { if (detail > 0.55) { detail *= 0.8; this.size(); } },
    draw({ bloom, shown, gather, paper, close, yaw, tilt, time }) {
      const { width: w, height: h } = canvas, cam = camera(close, yaw, tilt, w / h), key = from(yaw, [-0.55, 0.78, 0.42]), back = from(yaw, [0.6, 0.3, -0.75]), sunView = shine(key, HEAD, 1.6);
      if (bloom !== shape) { shape = bloom; skyDone = false; gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh(bloom, MOVING)); }
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(rose);
      if (shown > 0) { if (!skyDone) castSky(); castSun(sunView); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT);

      const m = cam.matrix, spotW = m[7] * 0.35 + m[15];
      gl.disable(gl.DEPTH_TEST); gl.useProgram(night.p);
      gl.uniform3f(night.u('spot'), (m[4] * 0.35 + m[12]) / spotW, (m[5] * 0.35 + m[13]) / spotW, 3.4 / spotW); gl.uniform1f(night.u('wide'), w / h); gl.uniform1f(night.u('warm'), shown * (0.4 + 0.6 * bloom));
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);

      if (shown > 0) {
        gl.useProgram(flower.p); bind(0, sheet); bind(1, sky.map); bind(2, sun.map);
        gl.uniform1i(flower.u('ink'), 0); gl.uniform1i(flower.u('dim'), 1); gl.uniform1i(flower.u('shade'), 2);
        gl.uniformMatrix4fv(flower.u('cam'), false, m); gl.uniformMatrix4fv(flower.u('sun'), false, sunView); gl.uniformMatrix4fv(flower.u('sky'), false, SKYVIEWS.flatMap((v) => [...v]));
        gl.uniform3fv(flower.u('ways'), WAYS.flat()); gl.uniform3fv(flower.u('eye'), cam.eye); gl.uniform3fv(flower.u('key'), key); gl.uniform3fv(flower.u('back'), back);
        gl.uniform1f(flower.u('shown'), shown); gl.uniform1f(flower.u('time'), time);
        gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
      }
      gl.useProgram(specks.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.uniformMatrix4fv(specks.u('cam'), false, m); gl.uniform4f(specks.u('paper'), ...paper);
      gl.uniform1f(specks.u('t'), gather); gl.uniform1f(specks.u('dot_'), Math.max(scale, h / 640)); gl.uniform1f(specks.u('time'), time); gl.uniform1f(specks.u('close'), close);
      gl.bindVertexArray(dust);
      if (gather > 0 && gather < 1.15) { gl.disable(gl.DEPTH_TEST); gl.uniform1i(specks.u('drift'), 0); gl.drawArrays(gl.POINTS, 0, DUST); }
      gl.enable(gl.DEPTH_TEST); gl.uniform1f(specks.u('dot_'), h / 260); gl.uniform1i(specks.u('drift'), 1); gl.drawArrays(gl.POINTS, 0, DRIFT);
      gl.depthMask(true);
    },
  };
}
