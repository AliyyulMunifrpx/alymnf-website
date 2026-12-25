"use client";

import { useEffect, useRef, useState } from "react";

// ===== Setelan (satuan px layar) =====
const RADIUS = 90; // besar bukaan di sekitar kursor
const BITE = 28; // besar tiap gigitan ulat
const LIFE = 1.1; // detik sampai bekas gigitan menutup lagi
const POINTS = 24; // jumlah titik jejak kursor

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;

uniform sampler2D uFront, uBack;
uniform vec2 uRes, uFrontSize, uBackSize;
uniform float uDpr, uBite;
uniform vec3 uTrail[${POINTS}]; // x, y, radius

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// > 0 berarti titik p ada di dalam area jejak kursor
float field(vec2 p) {
  float v = -1000.0;
  for (int i = 0; i < ${POINTS}; i++) {
    if (uTrail[i].z > 0.0) v = max(v, uTrail[i].z - distance(p, uTrail[i].xy));
  }
  return v;
}

// object-contain, sama seperti CSS
vec4 contain(sampler2D tex, vec2 size, vec2 p) {
  vec2 fit = size * min(uRes.x / size.x, uRes.y / size.y);
  vec2 uv = (p - (uRes - fit) * 0.5) / fit;
  vec4 c = texture2D(tex, uv);
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return c * inside.x * inside.y;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  vec4 front = contain(uFront, uFrontSize, p);
  vec4 back = contain(uBack, uBackSize, p);

   float d = -field(p); // < 0 = di dalam lingkaran

  float hole = 1.0 - smoothstep(-0.8, 0.8, d);

  // pinggiran daun yang mengering (kecoklatan)

  // back * front.a => pint-1 jadi mask untuk pint-1b
  gl_FragColor = mix(front, back * front.a, hole);
}
`;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat ${src}`));
    img.src = src;
  });
}

export default function LeafReveal({ front, back, alt = "", className = "" }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext("webgl2", { antialias: false });
    if (!gl) return; // fallback: <img> biasa tetap tampil

    let disposed = false;
    let raf = 0;
    let cleanup = () => {};

    Promise.all([loadImage(front), loadImage(back)])
      .then(([frontImg, backImg]) => {
        if (disposed) return;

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
          return;
        }
        gl.useProgram(program);

        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 3, -1, -1, 3]),
          gl.STATIC_DRAW,
        );
        const aPos = gl.getAttribLocation(program, "aPos");
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        const uniform = (name) => gl.getUniformLocation(program, name);

        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        const textures = [frontImg, backImg].map((img, unit) => {
          const texture = gl.createTexture();
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            img,
          );
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          return texture;
        });

        gl.uniform1i(uniform("uFront"), 0);
        gl.uniform1i(uniform("uBack"), 1);
        gl.uniform2f(
          uniform("uFrontSize"),
          frontImg.naturalWidth,
          frontImg.naturalHeight,
        );
        gl.uniform2f(
          uniform("uBackSize"),
          backImg.naturalWidth,
          backImg.naturalHeight,
        );
        gl.uniform1f(uniform("uBite"), BITE);

        const uRes = uniform("uRes");
        const uDpr = uniform("uDpr");
        const uTrail = uniform("uTrail");
        const trail = new Float32Array(POINTS * 3);
        const points = []; // { x, y, t }
        let cursor = null;

        const draw = (now) => {
          raf = 0;

          // titik di bawah kursor selalu segar, sisanya mengecil lalu hilang
          while (points.length && (now - points[0].t) / 1000 > LIFE)
            points.shift();
          trail.fill(0);
          points.forEach((pt, i) => {
            const age = Math.max(0, (now - pt.t) / 1000) / LIFE;
            trail.set([pt.x, pt.y, RADIUS * (1 - age * age)], i * 3);
          });
          if (cursor) {
            const grow = Math.min(1, (now - cursor.since) / 350);
            trail.set([cursor.x, cursor.y, RADIUS * grow], (POINTS - 1) * 3);
          }

          gl.uniform3fv(uTrail, trail);
          gl.drawArrays(gl.TRIANGLES, 0, 3);

          // loop hanya jalan selama ada animasi, diam = 0 beban
          const growing = cursor && now - cursor.since < 350;
          if (points.length || growing) schedule();
        };

        const schedule = () => {
          if (!raf) raf = requestAnimationFrame(draw);
        };

        const resize = () => {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const width = canvas.clientWidth;
          const height = canvas.clientHeight;
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.uniform2f(uRes, width, height);
          gl.uniform1f(uDpr, dpr);
          schedule();
        };

        const move = (e) => {
          const rect = canvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const now = performance.now();
          const last = points[points.length - 1];
          if (!last || Math.hypot(x - last.x, y - last.y) > RADIUS * 0.3) {
            points.push({ x, y, t: now });
            // slot terakhir dipakai kursor
            if (points.length > POINTS - 1) points.shift();
          }
          cursor = { x, y, since: cursor ? cursor.since : now };
          schedule();
        };

        const leave = () => {
          if (cursor)
            points.push({ x: cursor.x, y: cursor.y, t: performance.now() });
          if (points.length > POINTS - 1) points.shift();
          cursor = null;
          schedule();
        };

        const observer = new ResizeObserver(resize);
        observer.observe(canvas);
        canvas.addEventListener("pointermove", move);
        canvas.addEventListener("pointerdown", move);
        canvas.addEventListener("pointerleave", leave);
        canvas.addEventListener("pointercancel", leave);
        resize();
        setReady(true);

        cleanup = () => {
          observer.disconnect();
          canvas.removeEventListener("pointermove", move);
          canvas.removeEventListener("pointerdown", move);
          canvas.removeEventListener("pointerleave", leave);
          canvas.removeEventListener("pointercancel", leave);
          textures.forEach((t) => gl.deleteTexture(t));
          shaders.forEach((s) => gl.deleteShader(s));
          gl.deleteBuffer(buffer);
          gl.deleteProgram(program);
        };
      })
      .catch((error) => console.error(error));

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cleanup();
    };
  }, [front, back]);

  return (
    <div className={className}>
      {!ready && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={front}
          alt=""
          className="absolute inset-0 w-full h-full object-contain"
        />
      )}
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        className="absolute inset-0 w-full h-full touch-pan-y"
      />
    </div>
  );
}
