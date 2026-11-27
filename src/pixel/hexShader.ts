/**
 * One full-screen triangle; every hexagon is computed per pixel in the
 * fragment shader. This is why cell count costs nothing: the GPU work depends
 * only on pixel count, and the CPU uploads two small textures a frame.
 *
 * Hex tiling: two interleaved rectangular lattices; whichever lattice point is
 * nearer is the hexagon centre (pointy-top hexagons, one cell = uCell px wide).
 * The hexagons are the screen; the camera moves the map behind them.
 */
export const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAG = `
precision highp float;
uniform vec2 uRes;       // backing-store pixels
uniform float uCell;     // hexagon width, backing pixels
uniform float uScale;    // backing pixels per CSS pixel
uniform sampler2D uDye;  // cloud density, coarse grid, screen space
uniform sampler2D uMask; // g = halo around the name, home view
uniform sampler2D uInk;  // the name, one texel per home hexagon
uniform vec2 uInkSize;   // ink texels
uniform vec2 uInkStep;   // ink texel spacing, CSS px
uniform float uTime;     // seconds since start
uniform float uMaskT;    // seconds since the name became ready, < 0 before
uniform vec2 uCenter;    // world point at the screen centre, CSS px
uniform float uZoom;
uniform vec4 uPanel;     // x, y, w, h in screen CSS px
uniform float uReveal;   // 0..1 panel materialisation
uniform float uBand;     // 0..1 darken a band along the bottom for the controls

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = frag / uCell;
  const vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(p, r) - h;
  vec2 b = mod(p - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = p - gv;
  vec2 centre = id * uCell;
  vec2 uv = clamp(centre / uRes, 0.0, 1.0);

  vec2 css = centre / uScale;
  vec2 view = uRes / uScale;
  float cellCss = uCell / uScale;
  vec2 world = uCenter + (css - view * 0.5) / uZoom;

  float d = texture2D(uDye, uv).r;
  float env = 1.0 - smoothstep(0.5, 1.12, length((css - view * 0.5) / (view * vec2(0.6, 0.66))));
  float bri = smoothstep(0.36, 0.74, d) * (0.18 + 0.82 * env);

  // Keep the text legible: feathered dark zones, never hard edges. Top left holds
  // the mark, top right the links, top centre the tagline, bottom centre the mode buttons.
  float zt = 1.0 - smoothstep(64.0, 112.0, css.y);
  float zl = zt * max(1.0 - smoothstep(380.0, 520.0, css.x), smoothstep(view.x - 420.0, view.x - 300.0, css.x));
  float zr = (1.0 - smoothstep(100.0, 148.0, css.y)) * (1.0 - smoothstep(200.0, 300.0, abs(css.x - view.x * 0.5)));
  float zb = smoothstep(view.y - 128.0, view.y - 84.0, css.y) * (1.0 - smoothstep(230.0, 340.0, abs(css.x - view.x * 0.5)));
  bri *= 1.0 - 0.88 * max(zl, max(zr, zb));
  bri *= 1.0 - 0.8 * uBand * smoothstep(view.y - 160.0, view.y - 110.0, css.y);

  float hs = hash(id);
  bri *= step(hs, smoothstep(0.1, 2.2, uTime));

  // The name lives at home on the map: look it up by world position.
  vec2 home = world / view;
  if (home.x > 0.0 && home.y > 0.0 && home.x < 1.0 && home.y < 1.0) {
    bri *= 1.0 - 0.92 * texture2D(uMask, home).g;
    vec2 ii = floor(world / uInkStep + 0.5);
    float n = texture2D(uInk, (ii + 0.5) / uInkSize).r;
    if (uMaskT < 0.0) n = 0.0;
    else {
      float since = uMaskT - (0.15 + hs * 1.1 + home.x * 0.55);
      if (since <= 0.0) n = 0.0;
      else if (since < 0.2) n = step(0.5, n) * mod(floor(uTime * 24.0) + floor(hs * 97.0), 2.0);
    }
    bri = max(bri, n);
  }

  // The panel: cells inside turn white from the middle outward, then their gaps close.
  float gap = 0.45;
  if (uReveal > 0.0) {
    vec2 q0 = css - uPanel.xy;
    bool inside = q0.x >= 0.0 && q0.y >= 0.0 && q0.x <= uPanel.z && q0.y <= uPanel.w;
    if (inside) {
      vec2 rel = (css - uPanel.xy - uPanel.zw * 0.5) / (uPanel.zw * 0.5);
      float dly = length(rel) * 0.62 + hs * 0.38;
      float on = step(dly, uReveal * 1.4 - 0.05);
      bri = mix(bri * (1.0 - 0.8 * smoothstep(0.0, 0.3, uReveal)), 1.0, on);
      gap = mix(0.45, 0.5 + 2.0 * (1.2 / uCell) + 0.02, smoothstep(0.72, 0.98, uReveal));
    } else {
      vec2 o = max(max(uPanel.xy - css, css - uPanel.xy - uPanel.zw), 0.0);
      float near = 1.0 - smoothstep(cellCss * 0.6, cellCss * 2.6, length(o));
      bri *= 1.0 - 0.9 * near * smoothstep(0.0, 0.5, uReveal);
    }
  }

  float lv = floor(clamp(bri, 0.0, 1.0) * 4.999);
  float g = lv < 0.5 ? 0.078 : lv < 1.5 ? 0.184 : lv < 2.5 ? 0.416 : lv < 3.5 ? 0.69 : 1.0;
  vec2 q = abs(gv);
  float hd = max(dot(q, vec2(0.5, 0.8660254)), q.x);
  float aa = 1.2 / uCell;
  float inside = 1.0 - smoothstep(gap - aa, gap, hd);
  gl_FragColor = vec4(vec3(mix(0.039, g, inside)), 1.0);
}
`;
