// HD-2D Poetic Village Diorama Engine (Three.js WebGL + Tilt-Shift DoF + Warm Bloom + Weather).
// 100% original procedural pixel-art textures, sprites, and GLSL shaders — zero external assets.
//
// Features:
//   - Telephoto diorama framing (narrow FOV) with multi-plane depth:
//       * Distant misty hills, atmospheric sunbeams, flying birds, and giant ancient oak tree.
//       * Upper stone-walled terrace with 3 half-timbered cottages, glowing windows, flower boxes,
//         chimney smoke, fluttering laundry line, wooden barrels, and carved stone stairs.
//       * Lower reflective stream with GLSL water shader, mossy stone arch bridge, wet-sheen
//         cobblestone path, warm wrought-iron street lanterns (real PointLights), and lush grass.
//       * Animated 2D pixel-art scholar/traveler sprite who walks the lantern path and opens an
//         umbrella during rain.
//   - Single-pass HD-2D Post-Processing Shader: Soft Warm Bloom + Tilt-Shift Miniature Blur + Vignette.
//   - 4 Weather / Time Moods: Golden Sunset, Firefly Night, Cozy Lantern Rain, Crisp Morning.
//   - Honours prefers-reduced-motion, document.hidden, and Low-Power mode (0% idle GPU when paused).

import * as THREE from "./vendor/three.module.js";

export function clearanceLevel(views = 0) {
  // Thresholds: L1 < 10 views, L2 < 50 views, L3 >= 50 views
  if (views >= 50) return { code: "L3", label: "FEATURED · L3", color: "#fbbf24", rgb: "251, 191, 36" };
  if (views >= 10) return { code: "L2", label: "VERIFIED · L2", color: "#38bdf8", rgb: "56, 189, 248" };
  return { code: "L1", label: "ARCHIVE · L1", color: "#c084fc", rgb: "192, 132, 252" };
}

export const MOOD_NAMES = [
  "🌅 Golden Sunset",
  "🌙 Firefly Night",
  "🌧️ Cozy Rain",
  "☀️ Crisp Morning",
];

// Deterministic hash for procedural pixel art
function hash2(x, y, seed = 1) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makePixelTexture(w, h, drawFn, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

// =========================================================================
// 1. PROCEDURAL PIXEL-ART TEXTURES & SPRITES
// =========================================================================
function buildTextures() {
  // Mossy retaining stone wall (32x32)
  const stoneWall = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = "#2b2927";
      ctx.fillRect(0, 0, w, h);
      const rowH = 8;
      for (let row = 0; row < h / rowH; row++) {
        const y = row * rowH;
        const offset = (row % 2) * 8;
        for (let col = -1; col < 5; col++) {
          const bw = col % 2 === 0 ? 10 : 6;
          const x = col * 8 + offset;
          const r = hash2(col + row * 7, row, 3);
          const shade = r > 0.65 ? "#66625b" : r > 0.3 ? "#534f49" : "#433f3a";
          ctx.fillStyle = shade;
          ctx.fillRect(x + 1, y + 1, bw - 1, rowH - 1);
          // Top highlight
          ctx.fillStyle = "rgba(255,255,255,0.12)";
          ctx.fillRect(x + 1, y + 1, bw - 1, 1);
          // Mossy crevices near top & random stones
          if (row === 0 || r > 0.78) {
            ctx.fillStyle = r > 0.86 ? "#4d7c0f" : "#3f6212";
            ctx.fillRect(x + 1, y + 1, Math.max(2, bw - 3), 2);
          }
        }
      }
    },
    { repeatX: 14, repeatY: 2 }
  );

  // Cobblestone pathway (32x32)
  const cobble = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = "#2a2725";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 4) {
          const r = hash2(x, y, 9);
          const ox = (y / 4) % 2 === 0 ? 0 : 2;
          ctx.fillStyle = r > 0.72 ? "#686259" : r > 0.35 ? "#524d46" : "#3f3b36";
          ctx.fillRect((x + ox) % w, y, 3, 3);
          if (r < 0.14) {
            ctx.fillStyle = "#3f6212";
            ctx.fillRect((x + ox) % w, y, 2, 1);
          }
        }
      }
    },
    { repeatX: 12, repeatY: 5 }
  );

  // Lush meadow grass ground (32x32)
  const grassGround = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const r = hash2(x, y, 15);
          ctx.fillStyle = r > 0.7 ? "#3f6a28" : r > 0.35 ? "#325820" : "#264618";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    },
    { repeatX: 16, repeatY: 8 }
  );

  // Clay / Slate Roof Tiles (32x32)
  const makeRoofTex = (c1, c2, c3) =>
    makePixelTexture(
      32,
      32,
      (ctx, w, h) => {
        ctx.fillStyle = c3;
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 4) {
          const shift = (y / 4) % 2 === 0 ? 0 : 2;
          for (let x = 0; x < w; x += 4) {
            const r = hash2(x, y, 21);
            ctx.fillStyle = r > 0.55 ? c1 : c2;
            ctx.fillRect((x + shift) % w, y, 3, 3);
            ctx.fillStyle = "rgba(0,0,0,0.28)";
            ctx.fillRect((x + shift) % w, y + 3, 4, 1);
          }
        }
      },
      { repeatX: 4, repeatY: 3 }
    );

  const roofRed = makeRoofTex("#8c3b2b", "#722e22", "#4a1c15");
  const roofSlate = makeRoofTex("#334155", "#263244", "#17202e");
  const roofBrown = makeRoofTex("#6b442a", "#563520", "#382113");

  // Half-timbered cottage front facade (64x48) + matching emissive window map
  function makeCottageFacade(plasterHex, shutterHex) {
    const diffuse = makePixelTexture(64, 48, (ctx, w, h) => {
      // Warm stucco plaster
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const r = hash2(x, y, 31);
          ctx.fillStyle = plasterHex;
          ctx.fillRect(x, y, 1, 1);
          if (r > 0.78) {
            ctx.fillStyle = "rgba(0,0,0,0.05)";
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Stone foundationskirt
      ctx.fillStyle = "#4b4741";
      ctx.fillRect(0, h - 6, w, 6);

      // Dark oak timber frame beams
      ctx.fillStyle = "#3b2618";
      ctx.fillRect(0, 0, w, 3);
      ctx.fillRect(0, 20, w, 3);
      ctx.fillRect(0, h - 7, w, 2);
      for (const bx of [0, 19, 42, 61]) ctx.fillRect(bx, 0, 3, h);
      // Diagonal timber braces
      for (let i = 0; i < 16; i++) {
        ctx.fillRect(3 + i, 23 + i, 2, 2);
        ctx.fillRect(58 - i, 23 + i, 2, 2);
      }

      // Wooden front door (center-right x=26..36, y=26..42)
      ctx.fillStyle = "#29180e";
      ctx.fillRect(25, 25, 13, 18);
      ctx.fillStyle = "#5c3822";
      ctx.fillRect(27, 27, 9, 15);
      // Warm transom window in door
      ctx.fillStyle = "#ffcf70";
      ctx.fillRect(29, 29, 5, 4);

      // Helper to draw glowing window + shutters + flower box
      const drawWindow = (wx, wy, ww, wh, hasFlowers) => {
        // Shutters
        ctx.fillStyle = shutterHex;
        ctx.fillRect(wx - 3, wy, 3, wh);
        ctx.fillRect(wx + ww, wy, 3, wh);
        // Frame
        ctx.fillStyle = "#2d1c11";
        ctx.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);
        // Warm glowing glass panes
        ctx.fillStyle = "#ffbe55";
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = "#fff0b3";
        ctx.fillRect(wx + 1, wy + 1, ww - 2, wh - 3);
        // Mullion crossbars
        ctx.fillStyle = "#3b2618";
        ctx.fillRect(wx + Math.floor(ww / 2), wy, 1, wh);
        ctx.fillRect(wx, wy + Math.floor(wh / 2), ww, 1);
        if (hasFlowers) {
          ctx.fillStyle = "#4a2e1b";
          ctx.fillRect(wx - 2, wy + wh + 1, ww + 4, 3);
          const cols = ["#2e6f28", "#ef4444", "#facc15", "#3f8f38", "#fb7185"];
          for (let fx = wx - 1; fx < wx + ww + 1; fx++) {
            ctx.fillStyle = cols[fx % cols.length];
            ctx.fillRect(fx, wy + wh - 1 + (fx % 2), 1, 2);
          }
        }
      };

      // Ground floor windows + Upper floor window
      drawWindow(7, 26, 9, 10, true);
      drawWindow(47, 26, 9, 10, true);
      drawWindow(26, 6, 11, 10, true);
    });

    const emissive = makePixelTexture(64, 48, (ctx, w, h) => {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);
      const glowPane = (wx, wy, ww, wh) => {
        ctx.fillStyle = "#ff9d2e";
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = "#ffe08a";
        ctx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
        ctx.fillStyle = "#1a0d05";
        ctx.fillRect(wx + Math.floor(ww / 2), wy, 1, wh);
        ctx.fillRect(wx, wy + Math.floor(wh / 2), ww, 1);
      };
      glowPane(7, 26, 9, 10);
      glowPane(47, 26, 9, 10);
      glowPane(26, 6, 11, 10);
      // Door transom
      ctx.fillStyle = "#ffae42";
      ctx.fillRect(29, 29, 5, 4);
    });

    return { diffuse, emissive };
  }

  const facadeWarm = makeCottageFacade("#dfd3c3", "#365378");
  const facadeCream = makeCottageFacade("#e6dcc8", "#3d5a45");
  const facadeSide = makePixelTexture(32, 48, (ctx, w, h) => {
    ctx.fillStyle = "#cfc2b0";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#3b2618";
    ctx.fillRect(0, 0, w, 3);
    ctx.fillRect(0, 20, w, 3);
    ctx.fillRect(0, 0, 3, h);
    ctx.fillRect(w - 3, 0, 3, h);
    ctx.fillRect(14, 0, 3, h);
    ctx.fillStyle = "#4b4741";
    ctx.fillRect(0, h - 6, w, 6);
  });

  // Lush pixel bush / hedge sprite (32x24 alpha)
  const bushSprite = makePixelTexture(32, 24, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let y = 2; y < h; y++) {
      for (let x = 2; x < w - 2; x++) {
        const nx = (x - w * 0.5) / (w * 0.46);
        const ny = (y - h * 0.58) / (h * 0.48);
        const r = hash2(x, y, 42);
        if (nx * nx + ny * ny < 0.92 + (r - 0.5) * 0.35) {
          ctx.fillStyle = y < h * 0.42 ? (r > 0.5 ? "#5b8c32" : "#4a7729") : y < h * 0.72 ? "#365d1e" : "#223d13";
          ctx.fillRect(x, y, 1, 1);
          if (r > 0.93 && y < h * 0.75) {
            ctx.fillStyle = x % 2 === 0 ? "#fbbf24" : "#f87171";
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }
  });

  // Swaying grass blade tuft sprite (16x16 alpha)
  const grassTuft = makePixelTexture(16, 16, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const blades = [
      [3, 15, 2, 7, "#3f6d24"],
      [5, 15, 4, 4, "#588b32"],
      [8, 15, 8, 3, "#6aa13c"],
      [10, 15, 11, 5, "#4c7c2b"],
      [13, 15, 14, 8, "#365c1f"],
    ];
    for (const [x0, y0, x1, y1, col] of blades) {
      ctx.fillStyle = col;
      for (let t = 0; t <= 10; t++) {
        const px = Math.round(x0 + (x1 - x0) * (t / 10));
        const py = Math.round(y0 + (y1 - y0) * (t / 10));
        ctx.fillRect(px, py, 1, 2);
      }
    }
    // Occasional tiny wildflower tip
    ctx.fillStyle = "#fde047";
    ctx.fillRect(8, 2, 2, 2);
  });

  // Giant Ancient Oak Tree Sprite (96x96 alpha)
  const oakTree = makePixelTexture(96, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Gnarled trunk & roots
    ctx.fillStyle = "#2c1e16";
    ctx.fillRect(41, 44, 14, 46);
    ctx.fillRect(36, 80, 24, 12);
    ctx.fillRect(33, 88, 30, 6);
    // Branches
    ctx.fillRect(28, 36, 16, 6);
    ctx.fillRect(52, 34, 18, 6);
    // Bark highlights
    ctx.fillStyle = "#3f2b20";
    ctx.fillRect(44, 48, 4, 38);

    // Multi-dome pixel canopy
    const domes = [
      [48, 28, 34, 24],
      [26, 36, 22, 18],
      [70, 36, 22, 18],
      [36, 18, 24, 16],
      [60, 20, 22, 16],
    ];
    for (let y = 2; y < 60; y++) {
      for (let x = 4; x < 92; x++) {
        let inside = false;
        let topDist = 1;
        for (const [cx, cy, rx, ry] of domes) {
          const dx = (x - cx) / rx;
          const dy = (y - cy) / ry;
          const d = dx * dx + dy * dy;
          if (d < 1.0 + (hash2(x, y, 55) - 0.5) * 0.28) {
            inside = true;
            topDist = Math.min(topDist, (y - (cy - ry)) / (ry * 2));
          }
        }
        if (inside) {
          const r = hash2(x, y, 61);
          ctx.fillStyle =
            topDist < 0.32
              ? r > 0.45
                ? "#5d8a36"
                : "#4a7429"
              : topDist < 0.68
              ? r > 0.5
                ? "#385d20"
                : "#2c4b19"
              : "#1d3311";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });

  // 2D Chibi Pixel-Art Traveler / Scholar Sprite (4 frames: walk1, walk2, rainWalk1, rainWalk2)
  function makeScholarFrame(stepPhase, hasUmbrella) {
    return makePixelTexture(32, 36, (ctx) => {
      ctx.clearRect(0, 0, 32, 36);
      const bob = stepPhase === 1 ? 1 : 0;

      if (hasUmbrella) {
        // Cozy warm-red dome umbrella overhead
        ctx.fillStyle = "#991b1b";
        ctx.fillRect(6, 3 + bob, 20, 3);
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(8, 1 + bob, 16, 3);
        ctx.fillStyle = "#fca5a5";
        ctx.fillRect(11, 1 + bob, 5, 1);
        // Wooden umbrella handle
        ctx.fillStyle = "#78350f";
        ctx.fillRect(19, 6 + bob, 1, 16);
      }

      // Tousled warm chestnut hair
      ctx.fillStyle = "#451a03";
      ctx.fillRect(10, 8 + bob, 12, 8);
      ctx.fillStyle = "#78350f";
      ctx.fillRect(11, 7 + bob, 10, 4);
      ctx.fillRect(9, 10 + bob, 2, 4);

      // Face & gentle eyes
      ctx.fillStyle = "#fed7aa";
      ctx.fillRect(12, 12 + bob, 8, 6);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(14, 14 + bob, 1, 2);
      ctx.fillRect(18, 14 + bob, 1, 2);

      // Cozy scholar scarf (amber-gold)
      ctx.fillStyle = "#d97706";
      ctx.fillRect(11, 18 + bob, 10, 3);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(10, 20 + bob, 3, 4);

      // Traveler coat & satchel
      ctx.fillStyle = "#1e3a5f";
      ctx.fillRect(11, 21 + bob, 10, 8);
      ctx.fillStyle = "#92400e";
      ctx.fillRect(12, 22 + bob, 7, 5);

      // Walking boots
      ctx.fillStyle = "#29180e";
      if (stepPhase === 0) {
        ctx.fillRect(12, 29, 3, 5);
        ctx.fillRect(17, 30, 3, 4);
      } else {
        ctx.fillRect(11, 30, 3, 4);
        ctx.fillRect(18, 29, 3, 5);
      }
    });
  }

  const scholarDry = [makeScholarFrame(0, false), makeScholarFrame(1, false)];
  const scholarRain = [makeScholarFrame(0, true), makeScholarFrame(1, true)];

  return {
    stoneWall,
    cobble,
    grassGround,
    roofRed,
    roofSlate,
    roofBrown,
    facadeWarm,
    facadeCream,
    facadeSide,
    bushSprite,
    grassTuft,
    oakTree,
    scholarDry,
    scholarRain,
  };
}

// =========================================================================
// 2. MOOD / WEATHER PRESETS
// =========================================================================
const MOODS = [
  // 0: Golden Sunset
  {
    skyTop: new THREE.Color("#2b244d"),
    skyHorizon: new THREE.Color("#e07a48"),
    fogColor: new THREE.Color("#4a3344"),
    fogDensity: 0.026,
    sunColor: new THREE.Color("#ff9e52"),
    sunIntensity: 1.55,
    sunPos: new THREE.Vector3(-8, 7.5, -6),
    hemiSky: new THREE.Color("#ffb076"),
    hemiGround: new THREE.Color("#282120"),
    hemiIntensity: 0.65,
    lanternIntensity: 2.35,
    windowEmissive: 1.35,
    rain: 0.0,
    fireflies: 0.55,
    sunbeamOpacity: 0.22,
    cobbleRoughness: 0.42,
    bloomStrength: 0.52,
  },
  // 1: Firefly Night
  {
    skyTop: new THREE.Color("#070b1e"),
    skyHorizon: new THREE.Color("#182447"),
    fogColor: new THREE.Color("#0d152c"),
    fogDensity: 0.032,
    sunColor: new THREE.Color("#64748b"),
    sunIntensity: 0.22,
    sunPos: new THREE.Vector3(6, 9, -5),
    hemiSky: new THREE.Color("#3b4f7a"),
    hemiGround: new THREE.Color("#0f131f"),
    hemiIntensity: 0.35,
    lanternIntensity: 3.6,
    windowEmissive: 2.1,
    rain: 0.0,
    fireflies: 1.0,
    sunbeamOpacity: 0.0,
    cobbleRoughness: 0.45,
    bloomStrength: 0.72,
  },
  // 2: Cozy Lantern Rain
  {
    skyTop: new THREE.Color("#141c2b"),
    skyHorizon: new THREE.Color("#374457"),
    fogColor: new THREE.Color("#232d3d"),
    fogDensity: 0.038,
    sunColor: new THREE.Color("#94a3b8"),
    sunIntensity: 0.38,
    sunPos: new THREE.Vector3(-4, 8, -4),
    hemiSky: new THREE.Color("#64748b"),
    hemiGround: new THREE.Color("#1a202c"),
    hemiIntensity: 0.48,
    lanternIntensity: 3.25,
    windowEmissive: 1.85,
    rain: 1.0,
    fireflies: 0.15,
    sunbeamOpacity: 0.04,
    cobbleRoughness: 0.13, // Wet reflective cobblestones!
    bloomStrength: 0.64,
  },
  // 3: Crisp Morning
  {
    skyTop: new THREE.Color("#3b6ea5"),
    skyHorizon: new THREE.Color("#f3d5b5"),
    fogColor: new THREE.Color("#8da3b8"),
    fogDensity: 0.020,
    sunColor: new THREE.Color("#fff1d0"),
    sunIntensity: 1.85,
    sunPos: new THREE.Vector3(9, 10, 4),
    hemiSky: new THREE.Color("#bae6fd"),
    hemiGround: new THREE.Color("#364531"),
    hemiIntensity: 0.85,
    lanternIntensity: 0.65,
    windowEmissive: 0.35,
    rain: 0.0,
    fireflies: 0.1,
    sunbeamOpacity: 0.25,
    cobbleRoughness: 0.48,
    bloomStrength: 0.38,
  },
];

// =========================================================================
// 3. MAIN WORLD FACTORY
// =========================================================================
export function createWorld(canvas) {
  const reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let reducedMotion = !!reducedMotionQuery?.matches;
  let lowPower = false;
  let paused = false;
  let moodIdx = 0;
  let level2 = false; // Zoomed cinematic diorama tour mode

  const noopApi = {
    setPapers() {},
    setPaused() {},
    setLowPower() { return false; },
    cycleTimeMode() { return 0; },
    setMood() { return 0; },
    setLevel2() { return false; },
    isLevel2() { return false; },
    renderOnce() {},
  };

  if (!canvas) return noopApi;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
    });
  } catch {
    return noopApi;
  }

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.65);
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#4a3344", 0.026);

  // Telephoto narrow FOV (29 deg) produces the signature flat-yet-3D HD-2D miniature diorama look
  const camera = new THREE.PerspectiveCamera(29, width / Math.max(1, height), 0.5, 80);
  camera.position.set(0, 2.95, 12.8);
  camera.lookAt(0, 1.45, -0.5);

  const tex = buildTextures();

  // ----- Sky Backdrop Shader Plane -----
  const skyUniforms = {
    uTop: { value: MOODS[0].skyTop.clone() },
    uHorizon: { value: MOODS[0].skyHorizon.clone() },
    uTime: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float h = smoothstep(0.08, 0.92, vUv.y);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.78));
        // Soft drifting clouds band
        float cloud = sin(vUv.x * 14.0 + uTime * 0.08) * 0.5 + 0.5;
        cloud *= sin(vUv.x * 29.0 - uTime * 0.05) * 0.5 + 0.5;
        float band = smoothstep(0.25, 0.55, vUv.y) * smoothstep(0.88, 0.52, vUv.y);
        col += uHorizon * cloud * band * 0.16;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(68, 28), skyMat);
  skyPlane.position.set(0, 7.5, -14);
  scene.add(skyPlane);

  // Volumetric God-Rays (Sunbeams behind the Giant Oak Tree)
  const sunbeamMat = new THREE.MeshBasicMaterial({
    color: "#ffd28a",
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sunbeamGroup = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + i * 0.4, 14), sunbeamMat);
    beam.position.set(-5.5 + i * 2.1, 4.8, -5.8);
    beam.rotation.z = -0.38 - i * 0.04;
    sunbeamGroup.add(beam);
  }
  scene.add(sunbeamGroup);

  // Distant Misty Hills Silhouette
  const hillMat = new THREE.MeshStandardMaterial({ color: "#1e2923", roughness: 0.95 });
  for (const [hx, hy, hz, sx, sy] of [
    [-11, 2.2, -9.5, 16, 4.8],
    [3, 2.6, -10.2, 20, 5.4],
    [14, 2.1, -9.0, 15, 4.4],
  ]) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), hillMat);
    hill.position.set(hx, hy - 1.5, hz);
    hill.scale.set(sx * 0.5, sy * 0.5, 2.2);
    scene.add(hill);
  }

  // ----- Lighting Rig -----
  const hemiLight = new THREE.HemisphereLight(MOODS[0].hemiSky, MOODS[0].hemiGround, MOODS[0].hemiIntensity);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(MOODS[0].sunColor, MOODS[0].sunIntensity);
  sunLight.position.copy(MOODS[0].sunPos);
  scene.add(sunLight);

  // ----- Terrain: Upper Village Terrace + Stone Retaining Wall + Stairs + Lower Path -----
  const grassMat = new THREE.MeshStandardMaterial({ map: tex.grassGround, roughness: 0.92 });
  const stoneWallMat = new THREE.MeshStandardMaterial({ map: tex.stoneWall, roughness: 0.85 });
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: tex.cobble,
    roughness: MOODS[0].cobbleRoughness,
    metalness: 0.08,
  });

  // Upper Terrace Ground (y = 1.65, z = -8..-0.35)
  const upperGround = new THREE.Mesh(new THREE.BoxGeometry(38, 1.7, 8.2), grassMat);
  upperGround.position.set(0, 0.82, -4.45);
  scene.add(upperGround);

  // Stone Retaining Wall (left of stairs x = -19..3.1, right of stairs x = 4.9..19)
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(22.1, 1.72, 0.55), stoneWallMat);
  wallLeft.position.set(-7.95, 0.86, -0.35);
  scene.add(wallLeft);

  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(14.1, 1.72, 0.55), stoneWallMat);
  wallRight.position.set(11.95, 0.86, -0.35);
  scene.add(wallRight);

  // Carved Stone Staircase at x = 4.0 leading up from lower cobble path to upper cottages
  for (let s = 0; s < 6; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 0.42), stoneWallMat);
    step.position.set(4.0, 0.14 + s * 0.27, 1.45 - s * 0.34);
    scene.add(step);
  }
  // Stair side parapets
  for (const sx of [3.05, 4.95]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 2.2), stoneWallMat);
    rail.position.set(sx, 0.58, 0.55);
    scene.add(rail);
  }

  // Lower Right Cobblestone Courtyard & Pathway (x = -1.6..19, z = -0.3..6.5)
  const lowerCobble = new THREE.Mesh(new THREE.BoxGeometry(21.0, 0.4, 7.2), cobbleMat);
  lowerCobble.position.set(8.9, -0.18, 3.1);
  scene.add(lowerCobble);

  // Grassy Riverbanks framing the stream on the left (x = -19..-1.4)
  const bankBack = new THREE.Mesh(new THREE.BoxGeometry(18, 0.42, 1.5), grassMat);
  bankBack.position.set(-10.2, -0.15, 0.3);
  scene.add(bankBack);

  const bankFront = new THREE.Mesh(new THREE.BoxGeometry(38, 0.55, 3.2), grassMat);
  bankFront.position.set(0, -0.16, 4.9);
  scene.add(bankFront);

  // ----- Reflective Stream / Pond (Left Side x = -16..-1.3, z = 0.8..3.6) -----
  const lanternPositions = [
    new THREE.Vector3(-7.6, 1.35, 0.65),
    new THREE.Vector3(-4.8, 1.35, 2.55),
    new THREE.Vector3(-1.3, 1.35, 0.75),
    new THREE.Vector3(2.55, 1.35, 2.35),
    new THREE.Vector3(5.35, 2.75, -0.15),
  ];

  const waterUniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: MOODS[0].skyHorizon.clone() },
    uDeepColor: { value: new THREE.Color("#10212b") },
    uLanternGlow: { value: 1.0 },
    uRain: { value: 0.0 },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSkyColor;
      uniform vec3 uDeepColor;
      uniform float uLanternGlow;
      uniform float uRain;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float ring(vec2 p, vec2 center, float t) {
        float age = fract(t);
        float r = age * 0.65;
        float d = length(p - center);
        return smoothstep(0.035, 0.0, abs(d - r)) * (1.0 - age);
      }

      void main() {
        float wave1 = sin(vWorldPos.x * 4.5 + uTime * 2.1) * 0.035;
        float wave2 = cos(vWorldPos.z * 7.0 - uTime * 1.7) * 0.025;
        float ripple = wave1 + wave2;

        // Base water with Fresnel sky reflection
        float fresnel = smoothstep(0.0, 1.0, vUv.y * 0.85 + 0.15);
        vec3 col = mix(uDeepColor, uSkyColor * 0.58, fresnel * 0.62);

        // Shimmering vertical reflection columns of warm street lanterns & cottage windows
        float wx = vWorldPos.x + ripple * 3.2;
        float g1 = exp(-pow((wx - (-7.6)) * 1.6, 2.0));
        float g2 = exp(-pow((wx - (-4.8)) * 1.5, 2.0));
        float g3 = exp(-pow((wx - (-6.2)) * 0.9, 2.0)) * 0.7; // left cottage reflection
        float g4 = exp(-pow((wx - (-1.3)) * 1.6, 2.0));
        float shimmer = 0.75 + 0.25 * sin(vWorldPos.z * 18.0 + uTime * 5.0);
        vec3 warmReflect = vec3(1.0, 0.62, 0.22) * (g1 + g2 + g3 + g4) * shimmer * uLanternGlow * 0.85;
        col += warmReflect;

        // Raindrop concentric ripple rings on stream surface
        if (uRain > 0.01) {
          float rings = 0.0;
          vec2 cell = fract(vWorldPos.xz * 0.85);
          vec2 id = floor(vWorldPos.xz * 0.85);
          float seed = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
          rings += ring(cell, vec2(0.5, 0.5), uTime * 0.85 + seed);
          col += vec3(0.75, 0.85, 0.95) * rings * uRain * 0.45;
        }

        // Shoreline foam edge
        float edge = smoothstep(0.08, 0.0, vUv.y) + smoothstep(0.92, 1.0, vUv.y);
        col += vec3(0.65, 0.75, 0.8) * edge * 0.14;

        gl_FragColor = vec4(col, 0.93);
      }
    `,
  });
  const streamMesh = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 3.2), waterMat);
  streamMesh.rotation.x = -Math.PI * 0.5;
  streamMesh.position.set(-8.6, -0.02, 2.05);
  scene.add(streamMesh);

  // ----- Mossy Stone Arch Bridge spanning the stream (x = -3.3, z = 1.95) -----
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(-3.3, 0.0, 1.95);
  for (let i = -4; i <= 4; i++) {
    const t = i / 4;
    const archY = Math.cos(t * Math.PI * 0.48) * 0.52;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 1.75), stoneWallMat);
    deck.position.set(i * 0.42, archY, 0);
    deck.rotation.z = -Math.sin(t * Math.PI * 0.48) * 0.22;
    bridgeGroup.add(deck);

    // Bridge low stone parapets
    for (const bz of [-0.78, 0.78]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.32, 0.18), stoneWallMat);
      rail.position.set(i * 0.42, archY + 0.24, bz);
      bridgeGroup.add(rail);
    }
  }
  scene.add(bridgeGroup);

  // ----- Three Cozy Half-Timbered Cottages on Upper Terrace -----
  const cottageMaterials = [];
  function createCottage({ x, z, w, h, d, facadeSet, roofTex }) {
    const g = new THREE.Group();
    g.position.set(x, 1.65, z);

    const frontMat = new THREE.MeshStandardMaterial({
      map: facadeSet.diffuse,
      emissive: new THREE.Color("#ff9d2e"),
      emissiveMap: facadeSet.emissive,
      emissiveIntensity: MOODS[0].windowEmissive,
      roughness: 0.85,
    });
    cottageMaterials.push(frontMat);

    const sideMat = new THREE.MeshStandardMaterial({ map: tex.facadeSide, roughness: 0.88 });
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat]
    );
    body.position.y = h * 0.5;
    g.add(body);

    // Pitched Gables & Roof Slopes
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.78 });
    const slopeLen = Math.hypot(d * 0.58, 1.35);
    const slopeAngle = Math.atan2(1.35, d * 0.58);

    const roofFront = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.16, slopeLen), roofMat);
    roofFront.position.set(0, h + 0.58, d * 0.27);
    roofFront.rotation.x = slopeAngle;
    g.add(roofFront);

    const roofBack = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.16, slopeLen), roofMat);
    roofBack.position.set(0, h + 0.58, -d * 0.27);
    roofBack.rotation.x = -slopeAngle;
    g.add(roofBack);

    // Brick Chimney
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 1.3, 0.48),
      new THREE.MeshStandardMaterial({ color: "#5c3328", roughness: 0.9 })
    );
    chimney.position.set(w * 0.3, h + 1.15, -0.3);
    g.add(chimney);

    scene.add(g);
    return g;
  }

  createCottage({ x: -6.4, z: -2.2, w: 3.6, h: 2.45, d: 2.8, facadeSet: tex.facadeCream, roofTex: tex.roofBrown });
  createCottage({ x: 0.8, z: -2.35, w: 4.1, h: 2.65, d: 3.0, facadeSet: tex.facadeWarm, roofTex: tex.roofRed });
  createCottage({ x: 7.4, z: -2.15, w: 3.7, h: 2.45, d: 2.8, facadeSet: tex.facadeCream, roofTex: tex.roofSlate });

  // Warm Window Glow PointLights right in front of the 3 cottages
  const cottageLights = [];
  for (const cx of [-6.4, 0.8, 7.4]) {
    const wl = new THREE.PointLight("#ff982e", MOODS[0].lanternIntensity * 0.75, 6.8, 1.8);
    wl.position.set(cx, 2.75, -0.4);
    scene.add(wl);
    cottageLights.push(wl);
  }

  // Fluttering Clothes / Pennant Banner Line between Center & Right Cottages
  const bannerPieces = [];
  const lineCurvePoints = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const lx = 2.85 + t * 2.7;
    const ly = 3.25 - Math.sin(t * Math.PI) * 0.26;
    lineCurvePoints.push(new THREE.Vector3(lx, ly, -1.5));
    if (i > 1 && i < 9) {
      const clothColors = ["#e2e8f0", "#38bdf8", "#f87171", "#fbbf24", "#a7f3d0"];
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(0.22, 0.32),
        new THREE.MeshStandardMaterial({
          color: clothColors[i % clothColors.length],
          side: THREE.DoubleSide,
          roughness: 0.8,
        })
      );
      cloth.position.set(lx, ly - 0.17, -1.5);
      scene.add(cloth);
      bannerPieces.push({ mesh: cloth, phase: i * 0.8 });
    }
  }
  const ropeLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(lineCurvePoints),
    new THREE.LineBasicMaterial({ color: "#94a3b8" })
  );
  scene.add(ropeLine);

  // Wooden Barrels tucked beside the Stone Retaining Wall (x = 5.6..6.4, z = 0.25)
  const barrelMat = new THREE.MeshStandardMaterial({ color: "#6b4226", roughness: 0.82 });
  for (const [bx, by, bz] of [
    [5.55, 0.28, 0.28],
    [6.05, 0.28, 0.35],
    [5.8, 0.78, 0.22],
  ]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.54, 10), barrelMat);
    barrel.position.set(bx, by, bz);
    scene.add(barrel);
  }

  // ----- Giant Ancient Oak Tree + Village Bushes -----
  const oakMat = new THREE.MeshStandardMaterial({
    map: tex.oakTree,
    transparent: true,
    alphaTest: 0.4,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const oakMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), oakMat);
  oakMesh.position.set(-2.9, 4.75, -4.6);
  scene.add(oakMesh);

  const bushMat = new THREE.MeshStandardMaterial({
    map: tex.bushSprite,
    transparent: true,
    alphaTest: 0.4,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const bushes = [];
  for (const [bx, by, bz, sc] of [
    [-8.6, 2.18, -0.45, 1.2],
    [-4.3, 2.22, -0.42, 1.35],
    [-1.6, 2.20, -0.40, 1.3],
    [2.9, 2.18, -0.42, 1.15],
    [5.4, 2.20, -0.42, 1.25],
    [9.6, 2.18, -0.45, 1.2],
    [-6.2, 0.42, 0.55, 0.95],
    [7.2, 0.45, 0.55, 1.05],
  ]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.55 * sc, 1.15 * sc), bushMat);
    b.position.set(bx, by, bz);
    scene.add(b);
    bushes.push({ mesh: b, baseRot: 0, phase: bx * 1.3 });
  }

  //Foreground Out-of-Focus Bokeh Foliage Branch (Top-Left for Tilt-Shift Depth)
  const fgBranch = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.5), bushMat);
  fgBranch.position.set(-3.9, 4.45, 6.8);
  fgBranch.rotation.z = -0.35;
  scene.add(fgBranch);

  // ----- Wrought-Iron Warm Street Lanterns + Real PointLights -----
  const lampPostMat = new THREE.MeshStandardMaterial({ color: "#272220", roughness: 0.7 });
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: "#ffd88a" });
  const streetLights = [];

  for (const pos of lanternPositions) {
    const baseY = pos.y - 1.25;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.3, 6), lampPostMat);
    post.position.set(pos.x, baseY + 0.65, pos.z);
    scene.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), lampPostMat);
    arm.position.set(pos.x + 0.1, pos.y + 0.05, pos.z);
    scene.add(arm);

    const lanternBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), lampHeadMat);
    lanternBox.position.set(pos.x + 0.2, pos.y - 0.06, pos.z);
    scene.add(lanternBox);

    const pl = new THREE.PointLight("#ff9e32", MOODS[0].lanternIntensity, 6.5, 1.75);
    pl.position.set(pos.x + 0.2, pos.y - 0.05, pos.z + 0.15);
    scene.add(pl);
    streetLights.push({ light: pl, phase: pos.x * 1.9 });
  }

  // ----- Instanced Swaying Meadow Grass Blades -----
  const GRASS_COUNT = 220;
  const grassGeo = new THREE.PlaneGeometry(0.46, 0.46);
  const grassBladeMat = new THREE.MeshStandardMaterial({
    map: tex.grassTuft,
    transparent: true,
    alphaTest: 0.35,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const grassInst = new THREE.InstancedMesh(grassGeo, grassBladeMat, GRASS_COUNT);
  const grassData = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < GRASS_COUNT; i++) {
    let gx, gy, gz;
    if (i < 130) {
      // Foreground meadow & riverbank (z = 3.2..5.8)
      gx = (hash2(i, 1, 71) - 0.5) * 24;
      gz = 3.25 + hash2(i, 2, 73) * 2.5;
      gy = 0.24;
    } else {
      // Upper terrace lawn & around stream bank
      gx = (hash2(i, 3, 79) - 0.5) * 22;
      gz = -0.7 - hash2(i, 4, 83) * 1.1;
      gy = 1.88;
      if (Math.abs(gx - 4.0) < 1.2) gx += 2.2; // keep stone stairs clear
    }
    const sc = 0.75 + hash2(i, 5, 89) * 0.65;
    grassData.push({ gx, gy, gz, sc, phase: i * 0.7 });
    dummy.position.set(gx, gy, gz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
  }
  scene.add(grassInst);

  // ----- 2D Pixel-Art Traveler / Scholar Character on the Cobblestone Path -----
  const scholarMat = new THREE.MeshStandardMaterial({
    map: tex.scholarDry[0],
    transparent: true,
    alphaTest: 0.4,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const scholarMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.08), scholarMat);
  scholarMesh.position.set(-0.6, 0.52, 2.05);
  scene.add(scholarMesh);

  let scholarX = -0.6;
  let scholarDir = 1;

  // ----- Atmospheric Particles: Fireflies, Chimney Smoke & Slanted Rain -----
  // 1) Fireflies
  const FIREFLY_COUNT = 55;
  const fireflyPos = new Float32Array(FIREFLY_COUNT * 3);
  const fireflySeeds = [];
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    const fx = (Math.random() - 0.5) * 22;
    const fy = 0.35 + Math.random() * 3.4;
    const fz = -2.5 + Math.random() * 7.5;
    fireflyPos[i * 3] = fx;
    fireflyPos[i * 3 + 1] = fy;
    fireflyPos[i * 3 + 2] = fz;
    fireflySeeds.push({ bx: fx, by: fy, bz: fz, phase: Math.random() * Math.PI * 2 });
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute("position", new THREE.BufferAttribute(fireflyPos, 3));
  const fireflyMat = new THREE.PointsMaterial({
    color: "#fde047",
    size: 0.14,
    transparent: true,
    opacity: MOODS[0].fireflies,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
  scene.add(fireflyPoints);

  // 2) Rain Streaks (LineSegments)
  const RAIN_COUNT = 320;
  const rainVerts = new Float32Array(RAIN_COUNT * 6);
  const rainDrops = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    const rx = (Math.random() - 0.5) * 28;
    const ry = Math.random() * 10;
    const rz = -4 + Math.random() * 11;
    rainDrops.push({ x: rx, y: ry, z: rz, speed: 9.5 + Math.random() * 4.5 });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainVerts, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: "#cbd5e1",
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  scene.add(rainLines);

  // 3) Distant Sunset Birds
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: "#1e1b2e", side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const bGroup = new THREE.Group();
    const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.05), birdMat);
    const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.05), birdMat);
    wL.position.x = -0.08;
    wR.position.x = 0.08;
    bGroup.add(wL, wR);
    bGroup.position.set(-12 + i * 1.1, 5.6 + (i % 3) * 0.35, -8.5);
    scene.add(bGroup);
    birds.push({ group: bGroup, wL, wR, phase: i * 0.9 });
  }

  // =========================================================================
  // 4. SINGLE-PASS HD-2D POST-PROCESSING (BLOOM + TILT-SHIFT DOF + VIGNETTE)
  // =========================================================================
  let renderTarget = new THREE.WebGLRenderTarget(Math.floor(width * dpr), Math.floor(height * dpr), {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });

  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postUniforms = {
    tDiffuse: { value: renderTarget.texture },
    uResolution: { value: new THREE.Vector2(width * dpr, height * dpr) },
    uBloomStrength: { value: MOODS[0].bloomStrength },
  };

  const postMat = new THREE.ShaderMaterial({
    uniforms: postUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uResolution;
      uniform float uBloomStrength;
      varying vec2 vUv;

      vec3 brightPass(vec3 c) {
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        return c * smoothstep(0.58, 0.98, lum);
      }

      void main() {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));

        // Tilt-Shift Miniature Depth-of-Field (blur top 16% & bottom 18% of screen)
        float focusDist = max(
          smoothstep(0.80, 0.98, vUv.y),
          smoothstep(0.22, 0.02, vUv.y)
        );
        float dofRadius = focusDist * 3.2;

        vec3 base = texture2D(tDiffuse, vUv).rgb;
        if (dofRadius > 0.05) {
          vec3 blur = vec3(0.0);
          blur += texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * texel * dofRadius).rgb;
          blur += texture2D(tDiffuse, vUv + vec2( 1.0, -1.0) * texel * dofRadius).rgb;
          blur += texture2D(tDiffuse, vUv + vec2(-1.0,  1.0) * texel * dofRadius).rgb;
          blur += texture2D(tDiffuse, vUv + vec2( 1.0,  1.0) * texel * dofRadius).rgb;
          blur += texture2D(tDiffuse, vUv + vec2( 0.0,  1.5) * texel * dofRadius).rgb;
          blur += texture2D(tDiffuse, vUv + vec2( 0.0, -1.5) * texel * dofRadius).rgb;
          base = mix(base, blur / 6.0, smoothstep(0.0, 1.0, focusDist));
        }

        // Soft Wide Warm Bloom (8-tap halo around glowing windows & street lanterns)
        vec3 bloom = vec3(0.0);
        float r1 = 3.5;
        float r2 = 8.5;
        bloom += brightPass(texture2D(tDiffuse, vUv + vec2( r1,  0.0) * texel).rgb);
        bloom += brightPass(texture2D(tDiffuse, vUv + vec2(-r1,  0.0) * texel).rgb);
        bloom += brightPass(texture2D(tDiffuse, vUv + vec2( 0.0,  r1) * texel).rgb);
        bloom += brightPass(texture2D(tDiffuse, vUv + vec2( 0.0, -r1) * texel).rgb);
        bloom += brightPass(texture2D(tDiffuse, vUv + vec2( r2,  r2) * texel).rgb) * 0.75;
        bloom += brightPass(texture2D(tDiffuse, vUv + vec2(-r2,  r2) * texel).rgb) * 0.75;
        bloom += brightPass(texture2D(tDiffuse, vUv + vec2( r2, -r2) * texel).rgb) * 0.75;
        bloom += brightPass(texture2D(tDiffuse, vUv + vec2(-r2, -r2) * texel).rgb) * 0.75;
        bloom /= 7.0;

        vec3 col = base + bloom * uBloomStrength;

        // Poetic Storybook Vignette & Film Contrast
        float dist = distance(vUv, vec2(0.5, 0.5));
        col *= smoothstep(0.95, 0.34, dist * 0.92);
        col = col / (col + vec3(0.14)) * 1.12;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

  // ----- Smooth Mood Interpolation + Scroll & Pointer Camera Panning -----
  let scrollProgress = 0;
  const pointer = { nx: 0, ny: 0 };

  function updateScroll() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollProgress = Math.min(1, Math.max(0, (window.scrollY || 0) / maxScroll));
    if (isStaticMode()) renderFrame(performance.now());
  }

  window.addEventListener("scroll", updateScroll, { passive: true });
  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.nx = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointer.ny = (e.clientY / Math.max(1, height) - 0.5) * 2;
    },
    { passive: true }
  );

  window.addEventListener("resize", () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.65);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderTarget.setSize(Math.floor(width * dpr), Math.floor(height * dpr));
    postUniforms.uResolution.value.set(width * dpr, height * dpr);
    renderFrame(performance.now());
  });

  function isStaticMode() {
    return reducedMotion || lowPower;
  }

  reducedMotionQuery?.addEventListener?.("change", (e) => {
    reducedMotion = !!e.matches;
    renderFrame(performance.now());
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !isStaticMode()) {
      lastTime = performance.now();
      renderFrame(lastTime);
    }
  });

  function applyMoodTarget(m, lerpAlpha) {
    skyUniforms.uTop.value.lerp(m.skyTop, lerpAlpha);
    skyUniforms.uHorizon.value.lerp(m.skyHorizon, lerpAlpha);
    scene.fog.color.lerp(m.fogColor, lerpAlpha);
    scene.fog.density += (m.fogDensity - scene.fog.density) * lerpAlpha;

    sunLight.color.lerp(m.sunColor, lerpAlpha);
    sunLight.intensity += (m.sunIntensity - sunLight.intensity) * lerpAlpha;
    sunLight.position.lerp(m.sunPos, lerpAlpha);

    hemiLight.color.lerp(m.hemiSky, lerpAlpha);
    hemiLight.groundColor.lerp(m.hemiGround, lerpAlpha);
    hemiLight.intensity += (m.hemiIntensity - hemiLight.intensity) * lerpAlpha;

    cobbleMat.roughness += (m.cobbleRoughness - cobbleMat.roughness) * lerpAlpha;
    sunbeamMat.opacity += (m.sunbeamOpacity - sunbeamMat.opacity) * lerpAlpha;
    fireflyMat.opacity += (m.fireflies - fireflyMat.opacity) * lerpAlpha;
    rainMat.opacity += (m.rain * 0.52 - rainMat.opacity) * lerpAlpha;

    waterUniforms.uSkyColor.value.lerp(m.skyHorizon, lerpAlpha);
    waterUniforms.uRain.value += (m.rain - waterUniforms.uRain.value) * lerpAlpha;
    waterUniforms.uLanternGlow.value += (m.lanternIntensity / 2.6 - waterUniforms.uLanternGlow.value) * lerpAlpha;

    postUniforms.uBloomStrength.value += (m.bloomStrength - postUniforms.uBloomStrength.value) * lerpAlpha;

    for (const fm of cottageMaterials) {
      fm.emissiveIntensity += (m.windowEmissive - fm.emissiveIntensity) * lerpAlpha;
    }
    for (const wl of cottageLights) {
      wl.intensity += (m.lanternIntensity * 0.75 - wl.intensity) * lerpAlpha;
    }
  }

  let camX = -2.2;
  let lastTime = performance.now();

  function renderFrame(now) {
    const dt = Math.min((now - lastTime) * 0.001, 0.05);
    lastTime = now;
    const t = now * 0.001;

    const targetMood = MOODS[moodIdx];
    applyMoodTarget(targetMood, isStaticMode() ? 1.0 : Math.min(1, dt * 3.2));

    // Smooth horizontal diorama pan as user scrolls down the portfolio (from bridge/left cottage to stairs/right cottage)
    const targetCamX = level2
      ? Math.sin(t * 0.25) * 4.5
      : -2.6 + scrollProgress * 6.2 + pointer.nx * 0.45;
    camX += (targetCamX - camX) * (isStaticMode() ? 1.0 : Math.min(1, dt * 4.5));

    const targetCamZ = level2 ? 9.6 : 12.8;
    camera.position.z += (targetCamZ - camera.position.z) * (isStaticMode() ? 1.0 : Math.min(1, dt * 3.5));
    camera.position.x = camX;
    camera.position.y = 2.95 - pointer.ny * 0.18;
    camera.lookAt(camX * 0.88, 1.52, -0.6);

    if (!isStaticMode()) {
      skyUniforms.uTime.value = t;
      waterUniforms.uTime.value = t;

      // Flickering street lanterns
      for (const sl of streetLights) {
        const flicker = 0.92 + Math.sin(t * 7.0 + sl.phase) * 0.05 + Math.cos(t * 13.0 + sl.phase) * 0.03;
        sl.light.intensity = targetMood.lanternIntensity * flicker;
      }

      // Swaying meadow grass tufts (update subset or subtle wind wave)
      for (let i = 0; i < GRASS_COUNT; i++) {
        const g = grassData[i];
        dummy.position.set(g.gx, g.gy, g.gz);
        dummy.scale.set(g.sc, g.sc, g.sc);
        dummy.rotation.z = Math.sin(t * 2.2 + g.gx * 0.6 + g.phase) * (targetMood.rain > 0.5 ? 0.16 : 0.09);
        dummy.updateMatrix();
        grassInst.setMatrixAt(i, dummy.matrix);
      }
      grassInst.instanceMatrix.needsUpdate = true;

      // Swaying laundry banner & bushes
      for (const bp of bannerPieces) {
        bp.mesh.rotation.z = Math.sin(t * 3.1 + bp.phase) * 0.14;
        bp.mesh.rotation.x = 0.12 + Math.cos(t * 2.4 + bp.phase) * 0.12;
      }
      for (const b of bushes) {
        b.mesh.rotation.z = Math.sin(t * 1.6 + b.phase) * 0.025;
      }
      fgBranch.rotation.z = -0.35 + Math.sin(t * 1.4) * 0.04;

      // Scholar character strolling gently along the lantern-lit path (-1.8 .. +3.2)
      scholarX += scholarDir * dt * 0.62;
      if (scholarX > 3.1) scholarDir = -1;
      else if (scholarX < -1.6) scholarDir = 1;
      scholarMesh.position.x = scholarX;
      scholarMesh.scale.x = scholarDir;
      const frameIdx = Math.floor(t * 3.6) % 2;
      const isRaining = targetMood.rain > 0.4;
      scholarMat.map = isRaining ? tex.scholarRain[frameIdx] : tex.scholarDry[frameIdx];

      // Fireflies dancing above the river & path
      const fArr = fireflyGeo.attributes.position.array;
      for (let i = 0; i < FIREFLY_COUNT; i++) {
        const s = fireflySeeds[i];
        fArr[i * 3] = s.bx + Math.sin(t * 0.9 + s.phase) * 0.65;
        fArr[i * 3 + 1] = s.by + Math.cos(t * 1.3 + s.phase) * 0.35;
      }
      fireflyGeo.attributes.position.needsUpdate = true;

      // Rain streaks falling diagonally
      if (rainMat.opacity > 0.02) {
        const rArr = rainGeo.attributes.position.array;
        for (let i = 0; i < RAIN_COUNT; i++) {
          const d = rainDrops[i];
          d.y -= d.speed * dt;
          d.x -= d.speed * 0.18 * dt;
          if (d.y < -0.2) {
            d.y = 9.5;
            d.x = camX + (Math.random() - 0.5) * 24;
          }
          const idx = i * 6;
          rArr[idx] = d.x;
          rArr[idx + 1] = d.y;
          rArr[idx + 2] = d.z;
          rArr[idx + 3] = d.x - 0.09;
          rArr[idx + 4] = d.y - 0.48;
          rArr[idx + 5] = d.z;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // Sunset birds gliding across sky
      for (const b of birds) {
        b.group.position.x += dt * 1.15;
        if (b.group.position.x > 18) b.group.position.x = -18;
        const flap = Math.sin(t * 7.5 + b.phase) * 0.45;
        b.wL.rotation.z = flap;
        b.wR.rotation.z = -flap;
      }
    }

    // Pass 1: Render 3D Diorama into offscreen target
    renderer.setRenderTarget(renderTarget);
    renderer.render(scene, camera);

    // Pass 2: Apply HD-2D Bloom + Tilt-Shift Depth of Field + Vignette to screen
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (paused || document.hidden || isStaticMode()) {
      lastTime = now;
      return;
    }
    renderFrame(now);
  }

  updateScroll();
  renderFrame(performance.now());
  requestAnimationFrame(loop);

  return {
    setPapers() {
      if (isStaticMode()) renderFrame(performance.now());
    },
    setPaused(p) {
      paused = !!p;
      if (!paused) renderFrame(performance.now());
    },
    setLowPower(lp) {
      lowPower = !!lp;
      renderFrame(performance.now());
      return lowPower;
    },
    cycleTimeMode() {
      moodIdx = (moodIdx + 1) % MOODS.length;
      renderFrame(performance.now());
      return moodIdx;
    },
    setMood(idx) {
      moodIdx = ((idx % MOODS.length) + MOODS.length) % MOODS.length;
      renderFrame(performance.now());
      return moodIdx;
    },
    setLevel2(enable) {
      level2 = typeof enable === "boolean" ? enable : !level2;
      renderFrame(performance.now());
      return level2;
    },
    isLevel2() {
      return level2;
    },
    renderOnce() {
      renderFrame(performance.now());
    },
  };
}
