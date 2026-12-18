"use strict";

// Marbled ink covers drawn by a fragment shader, one palette per book.

const Cover = (() => {
  const palettes = [
    ["#18233a", "#2e4a6e", "#c9a66b", "#efe4cc"],
    ["#1d1a18", "#3d3430", "#b4492f", "#ecdcc4"],
    ["#16261f", "#2c4a3b", "#a9b47c", "#e9e3cb"],
    ["#251a2b", "#4b2f50", "#c98d6b", "#eedccb"],
    ["#0f2b2a", "#1f5653", "#d2aa5e", "#e4eee5"],
    ["#271d15", "#58412c", "#cb9c5c", "#f1e4ca"],
  ];

  const vertex = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

  const fragment = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform float seed;
uniform vec3 ink0, ink1, ink2, ink3;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0, amplitude = 0.5;
  mat2 turn = mat2(1.6, 1.2, -1.2, 1.6);
  for (int octave = 0; octave < 5; octave++) {
    value += amplitude * noise(p);
    p = turn * p;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 p = uv * vec2(size.x / size.y, 1.0) * 1.6 + seed;
  vec2 q = vec2(fbm(p + 0.05 * time), fbm(p + vec2(5.2, 1.3) - 0.04 * time));
  vec2 r = vec2(fbm(p + 3.5 * q + vec2(1.7, 9.2) + 0.07 * time), fbm(p + 3.5 * q + vec2(8.3, 2.8) - 0.05 * time));
  float field = fbm(p + 3.0 * r);
  float rings = sin((field * 5.0 + length(q)) * 7.54) * 0.5 + 0.5;
  vec3 color = mix(ink0, ink1, smoothstep(0.2, 0.7, field));
  color = mix(color, ink2, smoothstep(0.5, 0.95, length(r)) * 0.9);
  color = mix(color, ink3, smoothstep(0.7, 1.0, rings) * 0.35 * smoothstep(0.35, 0.75, field));
  color *= 0.78 + 0.22 * smoothstep(1.3, 0.2, length(uv - vec2(0.5, 0.65)));
  color += (hash(gl_FragCoord.xy + fract(time)) - 0.5) * 0.03;
  gl_FragColor = vec4(color, 1.0);
}`;

  function hashText(text) {
    let value = 2166136261;
    for (const character of text) value = Math.imul(value ^ character.codePointAt(0), 16777619);
    return value >>> 0;
  }

  function rgb(hex) {
    const value = parseInt(hex.slice(1), 16);
    return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
  }

  function look(slug) {
    const hash = hashText(slug);
    return { palette: palettes[(hash >>> 13) % palettes.length], seed: (hash % 1000) / 37 };
  }

  function program(gl) {
    const build = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const linked = gl.createProgram();
    gl.attachShader(linked, build(gl.VERTEX_SHADER, vertex));
    gl.attachShader(linked, build(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(linked);
    if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) return null;
    gl.useProgram(linked);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(linked, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const at = (name) => gl.getUniformLocation(linked, name);
    return { size: at("size"), time: at("time"), seed: at("seed"), inks: ["ink0", "ink1", "ink2", "ink3"].map(at) };
  }

  function context(canvas, options) {
    const gl = canvas.getContext("webgl", { antialias: false, ...options });
    if (!gl) return null;
    const uniforms = program(gl);
    return uniforms ? { gl, uniforms } : null;
  }

  function draw({ gl, uniforms }, slug, time) {
    const { palette, seed } = look(slug);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform2f(uniforms.size, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform1f(uniforms.time, time);
    gl.uniform1f(uniforms.seed, seed);
    palette.forEach((hex, index) => gl.uniform3fv(uniforms.inks[index], rgb(hex)));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Still covers share one context and are kept as blob URLs.
  const images = new Map();
  let still;

  function image(slug) {
    if (images.has(slug)) return images.get(slug);
    const made = new Promise((resolve) => {
      if (still === undefined) {
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 720;
        still = context(canvas, { preserveDrawingBuffer: true });
      }
      if (!still) return resolve(null);
      draw(still, slug, 0);
      still.gl.canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : null));
    });
    images.set(slug, made);
    return made;
  }

  function fallback(slug) {
    const [deep, middle, warm] = look(slug).palette;
    return `radial-gradient(120% 80% at 30% 20%, ${middle}, transparent 60%), radial-gradient(90% 70% at 80% 90%, ${warm}55, transparent 70%), ${deep}`;
  }

  // Fills a cover element: the shader image behind its typeset title.
  function paint(node, slug) {
    node.style.background = fallback(slug);
    image(slug).then((url) => {
      if (url) node.style.backgroundImage = `url(${url})`;
    });
  }

  // A slowly flowing version of the cover for a book's page. Returns a stop function.
  function flow(canvas, slug) {
    const scale = Math.min(2, window.devicePixelRatio || 1) * 0.5;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    const live = context(canvas, {});
    if (!live) {
      canvas.style.background = fallback(slug);
      return () => {};
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = 0;
    const start = performance.now();
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 33 || document.hidden) return;
      last = now;
      draw(live, slug, (now - start) / 1000 * 0.35);
    };
    if (calm) draw(live, slug, 0);
    else frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      live.gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }

  // Paper grain as a tiling image.
  function grain() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const context2d = canvas.getContext("2d");
    const pixels = context2d.createImageData(192, 192);
    for (let index = 0; index < pixels.data.length; index += 4) {
      const fiber = Math.random() < 0.015 ? 70 : 0;
      const value = 128 + (Math.random() - 0.5) * 90 - fiber;
      pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = value;
      pixels.data[index + 3] = 255;
    }
    context2d.putImageData(pixels, 0, 0);
    return canvas.toDataURL("image/png");
  }

  return { paint, flow, grain, look };
})();
