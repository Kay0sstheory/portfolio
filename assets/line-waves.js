/* Footer line waves: thin flowing lines drawn on a canvas at the foot of every page, in the site's own blues.
   Drawing code (the two shader programs) comes from React Bits "Line Waves" by David Haz,
   https://github.com/DavidHDev/react-bits - MIT + Commons Clause licence, copyright (c) 2026 David Haz.
   Permission is granted to use it as part of a website; the component itself may not be sold or redistributed.
   Rewritten here without React, and without the cursor and click effects (the site allows no extra cursor effects). */
(() => {
  const PIXEL_BUDGET = 1.6e6;
  const VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;
  const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uPixel;
uniform float uTime;
uniform float uLines;
uniform float uWidth;
uniform float uGlow;
uniform float uBrightness;
uniform float uHighlight;
uniform float uHighlightWidth;
uniform float uWarp;
uniform float uScale;
uniform float uRotation;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uCycle;
uniform float uEdge;
uniform vec4 uMouse;
uniform vec4 uRipples[4];
uniform float uReveal;
uniform float uLight;
uniform float uOpacity;
out vec4 fragColor;

vec2 rotate(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), w.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), w.x), w.y);
}

float smootherstep(float edge0, float edge1, float x) {
  float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

float bend(vec2 p, float t) {
  vec2 q = p * 2.0 / uScale;
  float w = 0.6 * sin(q.x * 0.55 + t * 0.4 + 0.6 * sin(q.y * 0.9 - t * 0.28));
  w += 0.21 * sin(q.x * 1.3 - t * 0.33 + q.y * 0.8 + 1.3);
  w += 0.12 * sin(q.y * 2.3 + q.x * 0.9 - t * 0.37 + 0.4);
  return w * uWarp * uScale * 0.46;
}

float river(vec2 p, float y, float t) {
  float drift = 0.7 * (0.18 * sin(p.x * 1.6 - t * 0.33 + 0.7) + 0.1 * sin(p.x * 3.1 + t * 0.21));
  float center = 0.5 * (0.2 * sin(t * 0.17) + 0.08 * sin(t * 0.29 + 1.3));
  float width = 0.13 * uHighlightWidth;
  float near = (y - center - drift) / width;
  float far = (y + 0.22 * sin(t * 0.13 + 2.0) - drift * 0.6 + 0.3) / (width * 0.55);
  return max(exp(-near * near), exp(-far * far) * 0.7);
}

vec3 palette(float x) {
  x = fract(x) * 3.0;
  if (x < 1.0) return mix(uColor1, uColor2, smoothstep(0.0, 1.0, x));
  if (x < 2.0) return mix(uColor2, uColor3, smoothstep(1.0, 2.0, x));
  return mix(uColor3, uColor1, smoothstep(2.0, 3.0, x));
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 p = rotate((gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y, uRotation);
  float t = uTime;

  vec2 mouse = rotate(uMouse.xy, uRotation);
  vec2 toMouse = p - mouse;
  float lens = exp(-dot(toMouse, toMouse) / (uMouse.w * uMouse.w));
  p.y -= (p.y - mouse.y) * lens * uMouse.z;

  float ring = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 ripple = uRipples[i];
    if (ripple.w <= 0.0) continue;
    float x = (length(p - rotate(ripple.xy, uRotation)) - ripple.z * 0.6) / 0.08;
    float fade = exp(-ripple.z * 1.3) * smoothstep(0.0, 0.12, ripple.z);
    float bump = exp(-x * x);
    p.y -= x * bump * 0.07 * fade;
    ring += bump * fade;
  }

  float w = bend(p, t);
  float y = p.y + w;
  float phi = y * uLines;
  float fw = max(fwidth(phi), 1e-5);
  float crowd = smoothstep(0.18, 0.5, fw);

  float fold = smoothstep(1.3, 2.2, fw * uResolution.y / uLines);
  float shimmer = mix(1.0, smoothstep(0.15, 0.85, noise(vec2(y * 1.6 + t * 0.07, p.x * 0.55 - t * 0.22))), 0.5);
  float lit = max(river(p, y, t), fold * 0.9) * shimmer;
  float light = mix(1.0, 0.07 + 0.93 * lit, uHighlight);
  light += (1.0 - light) * min(lens * step(0.0001, uMouse.z) * 0.9 + ring * 0.6, 1.0);

  float dist = abs(fract(phi + 0.5) - 0.5) / fw;
  float width = uWidth * uPixel * (1.0 + mix(1.5, 0.6, uLight) * lit * uHighlight);
  float cover = clamp(min(dist + width * 0.5, 0.5) - max(dist - width * 0.5, -0.5), 0.0, 1.0);
  cover = mix(cover, min(width * fw, 1.0), crowd);
  float halo = exp(-dist / (2.2 * uPixel)) * (1.0 - crowd) * uGlow;
  float thread = mix(1.0, 0.55 + 0.45 * hash(vec2(floor(phi + 0.5), 7.3)), 0.45 * (1.0 - crowd));

  float span = 0.5 * sqrt(aspect * aspect + 1.0);
  float sweep = -span + (2.0 * span + 0.6) * uReveal;
  float reveal = 1.0 - smoothstep(sweep - 0.6, sweep, p.x);

  float edge = 1.0;
  if (uEdge > 0.0) {
    float ex = min(uv.x, 1.0 - uv.x) * aspect;
    float ey = min(uv.y, 1.0 - uv.y);
    edge = smootherstep(0.0, uEdge * 0.5, ex) * smootherstep(0.0, uEdge * 0.5, ey);
  }

  vec3 tint = palette(y * 0.3 + p.x * 0.2 + uCycle);
  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;

  if (uLight > 0.5) {
    float low = min(tint.r, min(tint.g, tint.b));
    float chroma = max(tint.r, max(tint.g, tint.b)) - low;
    vec3 hue = (tint - low) / max(chroma, 1e-3);
    vec3 ink = mix(vec3(0.08), hue * 0.56 + 0.06, smoothstep(0.04, 0.2, chroma));
    float alpha = (cover + halo * 0.35) * thread * light * uBrightness * reveal * edge * 0.78 * uOpacity;
    alpha = clamp(alpha + grain, 0.0, 1.0);
    fragColor = vec4(ink * alpha, alpha);
    return;
  }

  float strength = (cover + halo) * thread * light * uBrightness * reveal * edge;
  vec3 color = clamp(tint * strength * uOpacity, 0.0, 1.0);
  float alpha = max(color.r, max(color.g, color.b));
  color = clamp(color + grain, 0.0, 1.0);
  fragColor = vec4(min(color, vec3(alpha)), alpha);
}`;

  const colourParts = hex => [0, 2, 4].map(start => parseInt(hex.slice(1).slice(start, start + 2), 16) / 255);

  const compileShader = (gl, type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error("Line waves shader failed:", gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
  };

  const buildProgram = gl => {
    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    if (!vertexShader || !fragmentShader) return null;
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Line waves program failed:", gl.getProgramInfoLog(program));
      return null;
    }
    const uniforms = {};
    const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let index = 0; index < uniformCount; index++) {
      const info = gl.getActiveUniform(program, index);
      uniforms[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(program, info.name);
    }
    return { program, uniforms };
  };

  const startWaves = container => {
    const data = container.dataset;
    const settings = {
      colours: [data.color1, data.color2, data.color3].map(colourParts),
      lineSpacing: Number(data.lineSpacing), highlight: Number(data.highlight), lines: 40, brightness: Number(data.brightness), warp: Number(data.warpIntensity),
      speed: 0.3, lineWidth: 1.3, glow: 0.6, rotation: (-33 * Math.PI) / 180,
    };
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    const shader = gl ? buildProgram(gl) : null;
    // No WebGL2 on this device: the footer simply keeps its plain dark band.
    if (!shader) { canvas.remove(); return; }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const vertexArray = gl.createVertexArray();
    const noRipples = new Float32Array(16);
    let time = 20, colourCycle = 0, pixelRatio = 1, frameRequest = 0, lastFrame = 0;
    let onScreen = false, pageShown = document.visibilityState !== "hidden", needsResize = true;

    const fitCanvas = () => {
      const box = container.getBoundingClientRect();
      const width = Math.max(1, box.width), height = Math.max(1, box.height);
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXEL_BUDGET / (width * height)));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      pixelRatio = canvas.width / width;
      // Line count follows the band's height, so the gap between lines is the same on every screen.
      settings.lines = Math.max(8, height / settings.lineSpacing);
    };

    const draw = now => {
      frameRequest = 0;
      if (needsResize) { needsResize = false; fitCanvas(); }
      const elapsed = Math.min(Math.max((now - lastFrame) / 1000 || 0, 0), 0.05);
      lastFrame = now;
      if (!reduceMotion) {
        time += elapsed * settings.speed * 2.5;
        colourCycle += elapsed * settings.speed * 0.05;
      }
      const uniforms = shader.uniforms;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(shader.program);
      gl.bindVertexArray(vertexArray);
      gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
      gl.uniform1f(uniforms.uPixel, pixelRatio);
      gl.uniform1f(uniforms.uTime, time);
      gl.uniform1f(uniforms.uLines, settings.lines);
      gl.uniform1f(uniforms.uWidth, settings.lineWidth);
      gl.uniform1f(uniforms.uGlow, settings.glow);
      gl.uniform1f(uniforms.uBrightness, settings.brightness);
      gl.uniform1f(uniforms.uHighlight, settings.highlight);
      gl.uniform1f(uniforms.uHighlightWidth, 1);
      gl.uniform1f(uniforms.uWarp, settings.warp);
      gl.uniform1f(uniforms.uScale, 1);
      gl.uniform1f(uniforms.uRotation, settings.rotation);
      settings.colours.forEach((colour, index) => gl.uniform3f(uniforms["uColor" + (index + 1)], colour[0], colour[1], colour[2]));
      gl.uniform1f(uniforms.uCycle, colourCycle);
      gl.uniform1f(uniforms.uEdge, 0);
      gl.uniform4f(uniforms.uMouse, 0, 0, 0, 0.2);
      gl.uniform4fv(uniforms.uRipples, noRipples);
      gl.uniform1f(uniforms.uReveal, 1);
      gl.uniform1f(uniforms.uLight, 0);
      gl.uniform1f(uniforms.uOpacity, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduceMotion && onScreen && pageShown) frameRequest = requestAnimationFrame(draw);
    };

    const wake = () => {
      if (frameRequest || !onScreen || !pageShown) return;
      lastFrame = performance.now();
      frameRequest = requestAnimationFrame(draw);
    };

    new ResizeObserver(() => { needsResize = true; wake(); }).observe(container);
    // The waves only run while the footer is in view, so the rest of the page costs nothing.
    new IntersectionObserver(entries => { onScreen = entries.some(entry => entry.isIntersecting); wake(); }).observe(container);
    document.addEventListener("visibilitychange", () => { pageShown = document.visibilityState !== "hidden"; wake(); });
  };

  document.querySelectorAll("[data-line-waves]").forEach(startWaves);
})();
