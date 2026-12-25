"use client";

import { useEffect, useRef } from "react";

// =============== ATUR PERSPEKTIF DI SINI ===============
const LEAN = 46; // derajat kemiringan menara. + = puncak menjauh, - = mendekat, 0 = tegak
const PERSPECTIVE = 1600; // jarak kamera (px). makin kecil makin dramatis
const EYE_HEIGHT = 0; // tinggi mata (px). + = lihat dari atas garis tengah, - = dari bawah
const POSITION_Y = 270; // dipakai kalau prop posisiY ga diisi
const RADIUS = 300; // jari-jari menara (px)

// =============== ATUR PUTARAN ===============
const SPEED = 20; // derajat per detik. negatif = arah sebaliknya
const REPEAT = 3; // tiap foto muncul 3 kali
const MIN_GAP = 24; // jarak minimal antar card (px), sisanya diacak
const JITTER_Y = 18; // acak naik-turun (px). 0 = rata
const BACK_OPACITY = 0.55; // kepekatan card saat di belakang

// =============== MOTION BLUR (sisi barat & timur) ===============
const BLUR = 14; // panjang blur (derajat orbit). 0 = tanpa blur
const BLUR_START = 0.55; // 0..1, mulai blur. makin besar makin hanya di ujung pinggir
const BLUR_TAPS = 20; // kehalusan blur. turunkan kalau berat

// =============== UKURAN CARD ===============
const CARD_W = 160; // w-40
const CARD_H = 107;
const ROW_GAP = 40; // jarak antar baris
const COLS = 2; // 4 foto jadi 2 baris x 2
const SEGMENTS = 32; // kehalusan lengkungan

const VERT = `
attribute vec2 aPos; // 0..1 di dalam card
uniform vec2 uRes;
uniform float uTheta, uRow, uRadius, uScale, uBase;
uniform mediump float uSpan;
varying vec2 vUv;
varying float vDepth; // 1 = paling depan, -1 = paling belakang
varying float vSide; // -1 = barat, 1 = timur

void main() {
  float a = radians(${LEAN.toFixed(2)});
  float D = ${PERSPECTIVE.toFixed(1)};
  float eye = ${EYE_HEIGHT.toFixed(1)};

  // lebarkan bidang ke arah belakang gerakan sebagai tempat ekor blur
  float tail = radians(${BLUR.toFixed(2)}) / uSpan;
  float u = aPos.x * (1.0 + tail) - ${SPEED >= 0 ? "tail" : "0.0"};

  // tempel card ke permukaan tabung
  float t = uTheta + (u - 0.5) * uSpan;
  float x = uRadius * sin(t);
  float z = uRadius * cos(t);
  float y = uRow + (0.5 - aPos.y) * ${CARD_H.toFixed(1)};

  // miringkan tabungnya
  float yy = y * cos(a) + z * sin(a) - uRadius * sin(a) * 0.5;
  float zz = -y * sin(a) + z * cos(a) - uRadius;

  // proyeksi perspektif
  float w = D - zz;
  float s = D / w;
  vec2 screen = vec2(x * s, eye + (yy - eye) * s) * uScale;
  vec2 ndc = vec2(screen.x / (uRes.x * 0.5),
                  (uBase + screen.y) / (uRes.y * 0.5) - 1.0);

  vUv = vec2(u, aPos.y);
  vDepth = cos(t);
  vSide = sin(t);
  gl_Position = vec4(ndc * w, 0.0, w);
}
`;

const FRAG = `
precision mediump float;
uniform sampler2D uTex;
uniform mediump float uSpan;
uniform float uFront; // 1 = lapisan depan foto, 0 = lapisan belakang
varying vec2 vUv;
varying float vDepth;
varying float vSide;
void main() {
  if ((vDepth >= 0.0) != (uFront > 0.5)) discard;
  float fade = mix(${BACK_OPACITY.toFixed(2)}, 1.0, smoothstep(-1.0, 0.3, vDepth));

  // blur sejajar lintasan orbit, makin kuat makin ke pinggir
  float strength = smoothstep(${BLUR_START.toFixed(2)}, 1.0, abs(vSide));
  float len = strength * radians(${BLUR.toFixed(2)}) / uSpan * ${SPEED >= 0 ? "1.0" : "-1.0"};
  vec4 sum = vec4(0.0);
  for (int i = 0; i < ${BLUR_TAPS}; i++) {
    float u = vUv.x + len * float(i) / ${(BLUR_TAPS - 1).toFixed(1)};
    float inside = step(0.0, u) * step(u, 1.0);
    sum += texture2D(uTex, vec2(u, vUv.y)) * inside;
  }
  vec4 color = sum / ${BLUR_TAPS.toFixed(1)} * fade;
  // hitam putih
  float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
  gl_FragColor = vec4(vec3(gray), color.a);
}
`;

// sebar card satu baris keliling lingkaran dengan jarak acak
function randomAngles(count, span, minGap) {
  const free = Math.PI * 2 - count * (span + minGap);
  const weights = Array.from({ length: count }, () => 0.15 + Math.random());
  const total = weights.reduce((sum, w) => sum + w, 0);
  let angle = Math.random() * Math.PI * 2;
  return weights.map((w) => {
    const current = angle;
    angle += span + minGap + (free * w) / total;
    return current;
  });
}

// isi card digambar di canvas 2D lalu dijadikan tekstur
function paintCard(card, image, style) {
  const c = document.createElement("canvas");
  c.width = CARD_W * 3;
  c.height = CARD_H * 3;
  const ctx = c.getContext("2d");
  ctx.scale(3, 3);

  ctx.beginPath();
  ctx.roundRect(1, 1, CARD_W - 2, CARD_H - 2, 16);
  ctx.save();
  ctx.clip();
  if (image) {
    const s = Math.max(CARD_W / image.width, CARD_H / image.height);
    const w = image.width * s;
    const h = image.height * s;
    ctx.drawImage(image, (CARD_W - w) / 2, (CARD_H - h) / 2, w, h);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillRect(0, 0, CARD_W, CARD_H);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = style.color;
  ctx.font = `20px ${style.fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(card.title ?? "", CARD_W / 2, CARD_H / 2);
  return c;
}

const loadImage = (src) =>
  new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

// satu renderer per canvas (belakang dan depan foto)
function createRenderer(canvas, textures2d, isFront, radius, posisiY) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return null;

  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ].map(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(shaders.map((s) => gl.getShaderInfoLog(s)).join("\n"));
    return null;
  }
  gl.useProgram(program);

  // satu card = pita berisi banyak segmen supaya bisa melengkung
  const strip = [];
  for (let i = 0; i <= SEGMENTS; i++)
    strip.push(i / SEGMENTS, 0, i / SEGMENTS, 1);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const textures = textures2d.map((source) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  });

  const uniform = (name) => gl.getUniformLocation(program, name);
  const u = {
    res: uniform("uRes"),
    theta: uniform("uTheta"),
    row: uniform("uRow"),
    scale: uniform("uScale"),
    base: uniform("uBase"),
  };
  gl.uniform1f(uniform("uSpan"), CARD_W / radius);
  gl.uniform1f(uniform("uRadius"), radius);
  gl.uniform1f(uniform("uFront"), isFront ? 1 : 0);

  return {
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.res, width, height);
      const scale = Math.min(1, width / (radius * 2 + CARD_W));
      gl.uniform1f(u.scale, scale);
      // posisiY = tinggi pusat orbit dari bawah, 0..1 dari tinggi layar
      gl.uniform1f(u.base, posisiY ? height * posisiY : POSITION_Y * scale);
    },
    draw(meshes) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      meshes.forEach((mesh) => {
        gl.bindTexture(gl.TEXTURE_2D, textures[mesh.card]);
        gl.uniform1f(u.theta, mesh.angle);
        gl.uniform1f(u.row, mesh.y);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, strip.length / 2);
      });
    },
    destroy() {
      textures.forEach((t) => gl.deleteTexture(t));
      shaders.forEach((s) => gl.deleteShader(s));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

// cards: [{ title, image? }] dengan referensi tetap (taruh di luar komponen)
export default function CurvedCards({ cards, className = "", posisiY }) {
  const backRef = useRef(null);
  const frontRef = useRef(null);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};

    Promise.all([
      Promise.all(cards.map((card) => loadImage(card.image))),
      document.fonts.ready,
    ]).then(([images]) => {
      if (disposed) return;

      const style = getComputedStyle(frontRef.current);
      const painted = cards.map((card, i) => paintCard(card, images[i], style));

      const rows = Math.ceil(cards.length / COLS);
      // radius otomatis membesar kalau card-nya tidak muat
      const radius = Math.max(
        RADIUS,
        (COLS * REPEAT * (CARD_W + MIN_GAP)) / (Math.PI * 2),
      );

      const meshes = [];
      for (let row = 0; row < rows; row++) {
        const inRow = cards
          .map((_, i) => i)
          .slice(row * COLS, (row + 1) * COLS);
        const list = Array.from({ length: REPEAT }, () => inRow).flat();
        const angles = randomAngles(
          list.length,
          CARD_W / radius,
          MIN_GAP / radius,
        );
        list.forEach((card, i) => {
          meshes.push({
            card,
            base: angles[i],
            angle: angles[i],
            y:
              ((rows - 1) / 2 - row) * (CARD_H + ROW_GAP) +
              (Math.random() * 2 - 1) * JITTER_Y,
          });
        });
      }

      const renderers = [
        createRenderer(backRef.current, painted, false, radius, posisiY),
        createRenderer(frontRef.current, painted, true, radius, posisiY),
      ].filter(Boolean);

      const still = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      let spin = 0;
      let last = performance.now();
      let raf = 0;

      const render = () => {
        meshes.forEach((m) => (m.angle = m.base + spin));
        // yang paling jauh digambar dulu
        meshes.sort((a, b) => Math.cos(a.angle) - Math.cos(b.angle));
        renderers.forEach((r) => r.draw(meshes));
      };

      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        spin = (spin + (SPEED * Math.PI * dt) / 180) % (Math.PI * 2);
        render();
        raf = requestAnimationFrame(tick);
      };

      const observer = new ResizeObserver(() => {
        renderers.forEach((r) => r.resize());
        render();
      });
      observer.observe(frontRef.current);
      if (!still) raf = requestAnimationFrame(tick);

      cleanup = () => {
        cancelAnimationFrame(raf);
        observer.disconnect();
        renderers.forEach((r) => r.destroy());
      };
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, [cards, posisiY]);

  const layer = `pointer-events-none absolute inset-0 w-full h-full ${className}`;

  return (
    <>
      <canvas ref={backRef} aria-hidden="true" className={`${layer} z-0`} />
      <canvas ref={frontRef} aria-hidden="true" className={`${layer} z-10`} />
      <ul className="sr-only">
        {cards.map((card, i) => (
          <li key={i}>{card.title}</li>
        ))}
      </ul>
    </>
  );
}
