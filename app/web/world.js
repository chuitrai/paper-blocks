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

  // Soft radial glow sprite (24x24 alpha) for subtle gleams & fireflies
  const softGlow = makePixelTexture(24, 24, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, w * 0.5);
    g.addColorStop(0.0, "rgba(255, 244, 196, 0.92)");
    g.addColorStop(0.35, "rgba(251, 191, 36, 0.58)");
    g.addColorStop(0.7, "rgba(217, 119, 6, 0.18)");
    g.addColorStop(1.0, "rgba(217, 119, 6, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  // Rich muted storybook flowers (never blown-out white):
  //   0: Wild Crimson Rosebud (11x11)
  //   1: Drooping Indigo-Teal Moonbell (11x12)
  const roseBud = makePixelTexture(11, 11, (ctx) => {
    ctx.clearRect(0, 0, 11, 11);
    ctx.fillStyle = "#881337";
    ctx.fillRect(3, 2, 5, 7);
    ctx.fillRect(2, 3, 7, 5);
    ctx.fillStyle = "#e11d48";
    ctx.fillRect(3, 3, 5, 5);
    ctx.fillStyle = "#fb7185";
    ctx.fillRect(4, 3, 3, 2);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(5, 5, 1, 1);
  });

  const moonbellFlower = makePixelTexture(11, 12, (ctx) => {
    ctx.clearRect(0, 0, 11, 12);
    // Tiny green stem cap
    ctx.fillStyle = "#365314";
    ctx.fillRect(4, 1, 3, 2);
    ctx.fillStyle = "#4d7c0f";
    ctx.fillRect(5, 0, 1, 2);
    // Drooping bell skirt
    ctx.fillStyle = "#3730a3";
    ctx.fillRect(3, 3, 5, 5);
    ctx.fillRect(2, 7, 7, 3);
    ctx.fillStyle = "#6366f1";
    ctx.fillRect(4, 3, 3, 6);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(3, 8, 5, 2);
    // Soft golden clapper stamen
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(5, 10, 1, 2);
  });

  const blossoms = [roseBud, moonbellFlower];

  // Drifting rose petal (7x7), tumbling leaf (8x8), flapping butterfly (2 frames 12x10), pixel robin (2 frames 14x12)
  const petalSprite = makePixelTexture(7, 7, (ctx) => {
    ctx.clearRect(0, 0, 7, 7);
    ctx.fillStyle = "#be123c";
    ctx.fillRect(2, 2, 4, 3);
    ctx.fillStyle = "#fb7185";
    ctx.fillRect(1, 1, 4, 3);
  });

  const leafParticle = makePixelTexture(8, 8, (ctx) => {
    ctx.clearRect(0, 0, 8, 8);
    ctx.fillStyle = "#3f6212";
    ctx.fillRect(2, 2, 4, 4);
    ctx.fillStyle = "#65a30d";
    ctx.fillRect(1, 3, 4, 3);
    ctx.fillStyle = "#ca8a04";
    ctx.fillRect(4, 1, 2, 2);
  });

  function makeButterflyFrame(wingsOpen) {
    return makePixelTexture(12, 10, (ctx) => {
      ctx.clearRect(0, 0, 12, 10);
      ctx.fillStyle = "#29180e";
      ctx.fillRect(5, 3, 2, 5);
      if (wingsOpen) {
        ctx.fillStyle = "#d97706";
        ctx.fillRect(1, 1, 4, 4);
        ctx.fillRect(7, 1, 4, 4);
        ctx.fillRect(2, 5, 3, 3);
        ctx.fillRect(7, 5, 3, 3);
        ctx.fillStyle = "#fde047";
        ctx.fillRect(2, 2, 2, 2);
        ctx.fillRect(8, 2, 2, 2);
      } else {
        ctx.fillStyle = "#b45309";
        ctx.fillRect(4, 1, 2, 6);
        ctx.fillRect(6, 1, 2, 6);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(4, 2, 1, 3);
        ctx.fillRect(7, 2, 1, 3);
      }
    });
  }
  const butterflyFrames = [makeButterflyFrame(true), makeButterflyFrame(false)];

  function makeRobinFrame(wingUp) {
    return makePixelTexture(14, 12, (ctx) => {
      ctx.clearRect(0, 0, 14, 12);
      // Tail (left)
      ctx.fillStyle = "#451a03";
      ctx.fillRect(1, 5, 3, 2);
      // Plump brown back & head
      ctx.fillStyle = "#78350f";
      ctx.fillRect(4, 4, 6, 5);
      ctx.fillRect(7, 2, 4, 4);
      // Warm orange-red robin breast
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(7, 5, 4, 4);
      // Wing
      ctx.fillStyle = "#451a03";
      if (wingUp) ctx.fillRect(5, 1, 3, 4);
      else ctx.fillRect(5, 5, 4, 3);
      // Beak & eye
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(11, 4, 2, 1);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(9, 3, 1, 1);
      // Tiny legs
      ctx.fillStyle = "#29180e";
      ctx.fillRect(6, 9, 1, 2);
      ctx.fillRect(8, 9, 1, 2);
    });
  }
  const robinFrames = [makeRobinFrame(false), makeRobinFrame(true)];

  // Musical eighth-note sprite (10x12) & soft chimney smoke puff (14x14)
  const musicNote = makePixelTexture(10, 12, (ctx) => {
    ctx.clearRect(0, 0, 10, 12);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(2, 7, 3, 3);
    ctx.fillRect(4, 2, 1, 7);
    ctx.fillRect(5, 2, 3, 2);
    ctx.fillRect(7, 4, 1, 2);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(3, 8, 1, 1);
  });

  const smokePuff = makePixelTexture(14, 14, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, w * 0.5);
    g.addColorStop(0.0, "rgba(226, 232, 240, 0.65)");
    g.addColorStop(0.55, "rgba(148, 163, 184, 0.32)");
    g.addColorStop(1.0, "rgba(148, 163, 184, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  // Windowsill Cat (2 tail-swish frames 16x14), Shy Peeking Eyes (12x18), Scholar Silhouette (16x16)
  function makeCatFrame(tailRight) {
    return makePixelTexture(16, 14, (ctx) => {
      ctx.clearRect(0, 0, 16, 14);
      // Dark silhouette body + pointy ears against warm window
      ctx.fillStyle = "#27170e";
      ctx.fillRect(5, 6, 6, 7);
      ctx.fillRect(6, 3, 4, 4);
      ctx.fillRect(6, 2, 1, 2);
      ctx.fillRect(9, 2, 1, 2);
      // Glowing amber cat eyes
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(7, 4, 1, 1);
      ctx.fillRect(9, 4, 1, 1);
      // Swishing tail
      ctx.fillStyle = "#27170e";
      if (tailRight) {
        ctx.fillRect(11, 8, 2, 4);
        ctx.fillRect(12, 6, 2, 3);
      } else {
        ctx.fillRect(3, 8, 2, 4);
        ctx.fillRect(2, 6, 2, 3);
      }
    });
  }
  const catFrames = [makeCatFrame(false), makeCatFrame(true)];

  const shyEyes = makePixelTexture(12, 18, (ctx) => {
    ctx.clearRect(0, 0, 12, 18);
    ctx.fillStyle = "#1c1008";
    ctx.fillRect(1, 0, 10, 18);
    // Warm amber slit & two curious eyes peeking through the ajar door crack
    ctx.fillStyle = "#b45309";
    ctx.fillRect(2, 1, 2, 16);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(4, 7, 2, 2);
    ctx.fillRect(7, 7, 2, 2);
  });

  const readerSilhouette = makePixelTexture(16, 16, (ctx) => {
    ctx.clearRect(0, 0, 16, 16);
    ctx.fillStyle = "rgba(38, 22, 12, 0.82)";
    // Head & shoulders leaning over an open book
    ctx.fillRect(5, 3, 5, 5);
    ctx.fillRect(3, 8, 8, 7);
    // Held open book on right
    ctx.fillRect(10, 8, 4, 4);
    ctx.fillStyle = "rgba(253, 230, 138, 0.65)";
    ctx.fillRect(11, 9, 2, 2);
  });

  // Hinged 3D Cottage Wooden Door Leaf (16x24) & Window Shutter (8x16)
  const doorLeaf = makePixelTexture(16, 24, (ctx, w, h) => {
    ctx.fillStyle = "#3b2314";
    ctx.fillRect(0, 0, w, h);
    for (let x = 1; x < w - 1; x++) {
      ctx.fillStyle = x % 4 === 0 ? "#472b19" : "#633c24";
      ctx.fillRect(x, 1, 1, h - 2);
    }
    // Warm upper glass pane (toned down so it stays amber, not white)
    ctx.fillStyle = "#29180e";
    ctx.fillRect(3, 3, 10, 7);
    ctx.fillStyle = "#e09f3e";
    ctx.fillRect(4, 4, 8, 5);
    ctx.fillStyle = "#3b2314";
    ctx.fillRect(7, 4, 2, 5);
    // Iron strap hinges & brass doorknob
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(1, 5, 3, 1);
    ctx.fillRect(1, 18, 3, 1);
    ctx.fillStyle = "#d97706";
    ctx.fillRect(12, 13, 2, 2);
  });

  const shutterLeaf = makePixelTexture(8, 16, (ctx, w, h) => {
    ctx.fillStyle = "#293d32";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#3d5a45";
    ctx.fillRect(1, 1, w - 2, h - 2);
    ctx.fillStyle = "#24362b";
    for (let y = 3; y < h - 2; y += 3) ctx.fillRect(2, y, w - 4, 1);
  });

  // Friendly Pixel-Art Cottage Resident / Villager Sprite (2 outfits: amber apron & forest-blue tunic)
  function makeVillagerSet(tunicHex) {
    return [false, true].map((waveUp) =>
      makePixelTexture(24, 28, (ctx) => {
        ctx.clearRect(0, 0, 24, 28);
        ctx.fillStyle = "#4a2411";
        ctx.fillRect(7, 4, 10, 7);
        ctx.fillStyle = "#6b3419";
        ctx.fillRect(8, 3, 8, 3);
        ctx.fillStyle = "#e8b88a";
        ctx.fillRect(8, 8, 8, 6);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(10, 10, 1, 2);
        ctx.fillRect(14, 10, 1, 2);
        ctx.fillStyle = "#e11d48";
        ctx.fillRect(8, 12, 2, 1);
        ctx.fillRect(15, 12, 2, 1);
        ctx.fillStyle = "#d6c5a9";
        ctx.fillRect(7, 14, 10, 9);
        ctx.fillStyle = tunicHex;
        ctx.fillRect(8, 15, 8, 9);
        ctx.fillStyle = "#e8b88a";
        if (waveUp) {
          ctx.fillRect(17, 10, 3, 5);
          ctx.fillRect(18, 8, 2, 3);
        } else {
          ctx.fillRect(17, 12, 3, 5);
          ctx.fillRect(19, 10, 2, 3);
        }
        ctx.fillStyle = "#29180e";
        ctx.fillRect(8, 24, 3, 4);
        ctx.fillRect(13, 24, 3, 4);
      })
    );
  }

  const villagerPeek = makeVillagerSet("#9a3412");
  const villagerBlue = makeVillagerSet("#1e40af");

  // Golden-Coral River Koi / Carp Fish Sprite (18x12 alpha, facing +X right)
  const fishSprite = makePixelTexture(18, 12, (ctx) => {
    ctx.clearRect(0, 0, 18, 12);
    // Forked tail fin (left)
    ctx.fillStyle = "#fb923c";
    ctx.fillRect(1, 2, 3, 3);
    ctx.fillRect(1, 7, 3, 3);
    ctx.fillRect(3, 4, 2, 4);
    // Dorsal & pectoral fins
    ctx.fillStyle = "#f97316";
    ctx.fillRect(8, 1, 4, 2);
    ctx.fillRect(9, 9, 3, 2);
    // Streamlined body (coral-gold upper, warm pearl belly)
    ctx.fillStyle = "#ea580c";
    ctx.fillRect(5, 3, 10, 3);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(4, 5, 12, 2);
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(6, 7, 9, 2);
    // Nose & bright pixel eye (right)
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(15, 4, 2, 3);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(13, 4, 1, 2);
  });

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
    softGlow,
    blossoms,
    petalSprite,
    leafParticle,
    butterflyFrames,
    robinFrames,
    musicNote,
    smokePuff,
    catFrames,
    shyEyes,
    readerSilhouette,
    doorLeaf,
    shutterLeaf,
    villagerPeek,
    villagerBlue,
    fishSprite,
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
    uCursorWater: { value: new THREE.Vector3(-999, -999, 0) }, // (worldX, worldZ, hoverStrength)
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
      uniform vec3 uCursorWater;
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
        float cDist = distance(vWorldPos.xz, uCursorWater.xy);
        float cWave = sin(cDist * 16.0 - uTime * 9.5) * exp(-cDist * 1.8) * uCursorWater.z * 0.075;
        float ripple = wave1 + wave2 + cWave;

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

        // Subtle cursor water-wave highlight rings directly in the surface shader
        if (uCursorWater.z > 0.01) {
          float crest = max(0.0, sin(cDist * 18.0 - uTime * 10.0)) * exp(-cDist * 2.1) * uCursorWater.z;
          col += vec3(0.62, 0.86, 1.0) * crest * 0.34;
        }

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

  // ----- Interactive River Ripples & Leaping Pixel Koi Fish -----
  const RIPPLE_POOL_SIZE = 18;
  const rippleGeo = new THREE.RingGeometry(0.14, 0.20, 28);
  const waterRipples = [];
  let rippleCursor = 0;
  for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
    const rm = new THREE.MeshBasicMaterial({
      color: "#bae6fd",
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(rippleGeo, rm);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.visible = false;
    scene.add(mesh);
    waterRipples.push({ mesh, mat: rm, age: 0, maxAge: 0.9, maxScale: 2.2 });
  }

  function spawnWaterRipple(wx, wz, strength = 1.0) {
    const r = waterRipples[rippleCursor % RIPPLE_POOL_SIZE];
    rippleCursor++;
    r.age = 0.001;
    r.maxAge = 0.78 + Math.random() * 0.32;
    r.maxScale = (1.6 + Math.random() * 0.75) * strength;
    r.strength = strength;
    r.mesh.position.set(wx, 0.012, wz);
    r.mesh.scale.setScalar(0.25);
    r.mat.opacity = 0.65 * Math.min(1.2, strength);
    r.mesh.visible = true;
  }

  // Water splash droplets when fish leaps / dives
  const SPLASH_POOL_SIZE = 32;
  const splashGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
  const splashMat = new THREE.MeshBasicMaterial({
    color: "#e0f2fe",
    transparent: true,
    opacity: 0.9,
  });
  const splashDrops = [];
  let splashCursor = 0;
  for (let i = 0; i < SPLASH_POOL_SIZE; i++) {
    const m = new THREE.Mesh(splashGeo, splashMat);
    m.visible = false;
    scene.add(m);
    splashDrops.push({ mesh: m, vx: 0, vy: 0, vz: 0, age: 0, maxAge: 0.5 });
  }

  function spawnSplash(wx, wz, count = 9, power = 1.0) {
    for (let i = 0; i < count; i++) {
      const d = splashDrops[splashCursor % SPLASH_POOL_SIZE];
      splashCursor++;
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.65 + Math.random() * 0.95) * power;
      d.mesh.position.set(wx, 0.02, wz);
      d.mesh.scale.setScalar(0.85 + Math.random() * 0.45);
      d.vx = Math.cos(ang) * spd;
      d.vy = (1.6 + Math.random() * 1.45) * power;
      d.vz = Math.sin(ang) * spd * 0.7;
      d.age = 0.001;
      d.maxAge = 0.42 + Math.random() * 0.22;
      d.mesh.visible = true;
    }
  }

  // Leaping River Fish Pool (triggered on clicking the stream)
  const FISH_POOL_SIZE = 6;
  const fishGeo = new THREE.PlaneGeometry(0.58, 0.39);
  const fishMat = new THREE.MeshStandardMaterial({
    map: tex.fishSprite,
    transparent: true,
    alphaTest: 0.35,
    roughness: 0.55,
    emissive: new THREE.Color("#fb923c"),
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide,
  });
  const jumpingFish = [];
  let fishCursor = 0;
  for (let i = 0; i < FISH_POOL_SIZE; i++) {
    const mesh = new THREE.Mesh(fishGeo, fishMat);
    mesh.visible = false;
    scene.add(mesh);
    jumpingFish.push({ mesh, active: false, vx: 0, vy: 0, vz: 0, dir: 1, age: 0, splashedOut: false });
  }

  function spawnJumpingFish(wx, wz) {
    // Clamp within river banks so fish never lands on dry cobble
    const cx = Math.min(-1.6, Math.max(-15.5, wx));
    const cz = Math.min(3.25, Math.max(0.85, wz));
    const f = jumpingFish[fishCursor % FISH_POOL_SIZE];
    fishCursor++;
    const dir = cx > -4.2 ? -1 : cx < -13.0 ? 1 : Math.random() < 0.5 ? 1 : -1;
    f.active = true;
    f.dir = dir;
    f.age = 0;
    f.splashedOut = false;
    f.vx = dir * (1.05 + Math.random() * 0.45);
    f.vy = 3.75 + Math.random() * 0.55;
    f.vz = (Math.random() - 0.5) * 0.28;
    f.mesh.position.set(cx, -0.02, cz);
    f.mesh.scale.set(dir, 1, 1);
    f.mesh.visible = true;

    spawnWaterRipple(cx, cz, 1.35);
    spawnSplash(cx, cz, 10, 1.05);
  }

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

  // ----- Shared Subtle Micro-Effect Particle Pool (Petals, Butterflies, Spores, Leaves, Music Notes, Chimney Smoke) -----
  const FX_POOL_SIZE = 72;
  const fxPlaneGeo = new THREE.PlaneGeometry(0.24, 0.24);
  const fxMatTemplates = {
    petal: new THREE.MeshBasicMaterial({ map: tex.petalSprite, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide }),
    leaf: new THREE.MeshBasicMaterial({ map: tex.leafParticle, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide }),
    butterfly0: new THREE.MeshBasicMaterial({ map: tex.butterflyFrames[0], transparent: true, alphaTest: 0.2, side: THREE.DoubleSide }),
    music: new THREE.MeshBasicMaterial({ map: tex.musicNote, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide }),
    spore: new THREE.MeshBasicMaterial({
      map: tex.softGlow,
      color: "#5eead4",
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    smoke: new THREE.MeshBasicMaterial({
      map: tex.smokePuff,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };

  const fxParticles = [];
  let fxCursor = 0;
  for (let i = 0; i < FX_POOL_SIZE; i++) {
    const mat = fxMatTemplates.spore.clone();
    const mesh = new THREE.Mesh(fxPlaneGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    fxParticles.push({
      mesh,
      kind: "spore",
      age: 0,
      maxAge: 1.4,
      baseX: 0,
      vx: 0,
      vy: 0.5,
      swayAmp: 0.15,
      swayFreq: 3.5,
      rotSpeed: 0,
      baseScale: 0.8,
      peakOpacity: 0.5,
      phase: 0,
    });
  }

  function spawnFxParticle(kind, wx, wy, wz) {
    const p = fxParticles[fxCursor % FX_POOL_SIZE];
    fxCursor++;
    p.kind = kind;
    p.age = 0.001;
    p.phase = Math.random() * Math.PI * 2;
    p.mesh.rotation.set(0, 0, 0);

    if (kind === "petal") {
      p.mesh.material.map = tex.petalSprite;
      p.mesh.material.color.set("#ffffff");
      p.mesh.material.blending = THREE.NormalBlending;
      p.maxAge = 1.6 + Math.random() * 0.6;
      p.baseX = wx + (Math.random() - 0.5) * 0.9;
      p.vx = 0.28 + Math.random() * 0.25;
      p.vy = -0.26 - Math.random() * 0.18;
      p.swayAmp = 0.18;
      p.swayFreq = 3.2;
      p.rotSpeed = (Math.random() - 0.5) * 3.5;
      p.baseScale = 0.58 + Math.random() * 0.22;
      p.peakOpacity = 0.85;
      p.mesh.position.set(p.baseX, wy + 0.15 + Math.random() * 0.35, wz + 0.08);
    } else if (kind === "butterfly") {
      p.mesh.material.map = tex.butterflyFrames[0];
      p.mesh.material.color.set("#ffffff");
      p.mesh.material.blending = THREE.NormalBlending;
      p.maxAge = 1.75 + Math.random() * 0.65;
      p.baseX = wx + (Math.random() - 0.5) * 0.7;
      p.vx = (Math.random() - 0.5) * 0.55;
      p.vy = 0.58 + Math.random() * 0.38;
      p.swayAmp = 0.26;
      p.swayFreq = 5.0;
      p.rotSpeed = 0;
      p.baseScale = 0.88 + Math.random() * 0.22;
      p.peakOpacity = 0.95;
      p.mesh.position.set(p.baseX, wy + 0.1, wz + 0.12);
    } else if (kind === "leaf") {
      p.mesh.material.map = tex.leafParticle;
      p.mesh.material.color.set("#ffffff");
      p.mesh.material.blending = THREE.NormalBlending;
      p.maxAge = 1.3 + Math.random() * 0.5;
      p.baseX = wx + (Math.random() - 0.5) * 0.85;
      p.vx = (Math.random() - 0.3) * 0.32;
      p.vy = -0.45 - Math.random() * 0.25;
      p.swayAmp = 0.16;
      p.swayFreq = 4.2;
      p.rotSpeed = (Math.random() - 0.5) * 4.8;
      p.baseScale = 0.65 + Math.random() * 0.2;
      p.peakOpacity = 0.88;
      p.mesh.position.set(p.baseX, wy + 0.22 + Math.random() * 0.25, wz + 0.09);
    } else if (kind === "music") {
      p.mesh.material.map = tex.musicNote;
      p.mesh.material.color.set("#ffffff");
      p.mesh.material.blending = THREE.NormalBlending;
      p.maxAge = 1.65 + Math.random() * 0.45;
      p.baseX = wx + (Math.random() - 0.5) * 0.28;
      p.vx = 0.14 + Math.random() * 0.12;
      p.vy = 0.44 + Math.random() * 0.18;
      p.swayAmp = 0.12;
      p.swayFreq = 3.0;
      p.rotSpeed = 0;
      p.baseScale = 0.78 + Math.random() * 0.18;
      p.peakOpacity = 0.85;
      p.mesh.position.set(p.baseX, wy, wz + 0.1);
    } else if (kind === "smoke") {
      p.mesh.material.map = tex.smokePuff;
      p.mesh.material.color.set("#e2e8f0");
      p.mesh.material.blending = THREE.NormalBlending;
      p.maxAge = 1.9 + Math.random() * 0.6;
      p.baseX = wx + (Math.random() - 0.5) * 0.12;
      p.vx = 0.16 + Math.random() * 0.1;
      p.vy = 0.52 + Math.random() * 0.22;
      p.swayAmp = 0.14;
      p.swayFreq = 2.2;
      p.rotSpeed = (Math.random() - 0.5) * 0.8;
      p.baseScale = 1.15 + Math.random() * 0.45;
      p.peakOpacity = 0.48;
      p.mesh.position.set(p.baseX, wy, wz);
    } else {
      // "spore": subtle bioluminescent cyan-emerald forest dew mote
      p.mesh.material.map = tex.softGlow;
      p.mesh.material.color.set("#5eead4");
      p.mesh.material.blending = THREE.AdditiveBlending;
      p.maxAge = 1.45 + Math.random() * 0.55;
      p.baseX = wx + (Math.random() - 0.5) * 0.85;
      p.vx = 0;
      p.vy = 0.46 + Math.random() * 0.34;
      p.swayAmp = 0.14;
      p.swayFreq = 3.1;
      p.rotSpeed = 0;
      p.baseScale = 0.52 + Math.random() * 0.3;
      p.peakOpacity = 0.42;
      p.mesh.position.set(p.baseX, wy + (Math.random() - 0.2) * 0.35, wz + 0.08);
    }

    p.mesh.material.needsUpdate = true;
    p.mesh.scale.setScalar(p.baseScale);
    p.mesh.visible = true;
  }

  // ----- Three Cozy Half-Timbered Cottages + Distinct Subtle Per-Opening Reactions -----
  const cottageMaterials = [];
  const interactiveOpenings = [];
  const openingHitMeshes = [];
  const cottageChimneyTops = [];
  const invisibleHitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  // Distinct story reaction for each of the 12 cottage openings (never uniform, never blown-out white):
  //   idx 0 (Left):   winLeft="reader_silhouette", winRight="hearth_chimney", winUpper="window_cat", door="villager_door"
  //   idx 1 (Center): winLeft="shutter_close",     winRight="candle_breathe", winUpper="music_notes", door="shy_crack"
  //   idx 2 (Right):  winLeft="shutter_villager",  winRight="hearth_chimney", winUpper="starlight_tint", door="porch_glint"
  const OPENING_BEHAVIORS = [
    { winLeft: "reader_silhouette", winRight: "hearth_chimney", winUpper: "window_cat", door: "villager_door" },
    { winLeft: "shutter_close", winRight: "candle_breathe", winUpper: "music_notes", door: "shy_crack" },
    { winLeft: "shutter_villager", winRight: "hearth_chimney", winUpper: "starlight_tint", door: "porch_glint" },
  ];

  function createCottage({ idx, x, z, w, h, d, facadeSet, roofTex }) {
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

    const zFront = d * 0.5;
    const bMap = OPENING_BEHAVIORS[idx];
    const specs = [
      { key: "winLeft", cx: 11.5, cy: 31, pw: 9, ph: 10, kind: "window", behavior: bMap.winLeft },
      { key: "winRight", cx: 51.5, cy: 31, pw: 9, ph: 10, kind: "window", behavior: bMap.winRight },
      { key: "winUpper", cx: 31.5, cy: 11, pw: 11, ph: 10, kind: "window", behavior: bMap.winUpper },
      { key: "door", cx: 31.5, cy: 34, pw: 13, ph: 18, kind: "door", behavior: bMap.door },
    ];

    for (const sp of specs) {
      const lx = (sp.cx / 64 - 0.5) * w;
      const ly = (1 - sp.cy / 48) * h;
      const ow = (sp.pw / 64) * w;
      const oh = (sp.ph / 48) * h;

      const hitMesh = new THREE.Mesh(new THREE.PlaneGeometry(ow * 1.75, oh * 1.6), invisibleHitMat);
      hitMesh.position.set(lx, ly, zFront + 0.08);
      g.add(hitMesh);

      // Subtle warm tint (never blinding white — preserves window crossbars & silhouettes!)
      const glowColor =
        sp.behavior === "starlight_tint"
          ? "#818cf8"
          : sp.behavior === "hearth_chimney"
          ? "#ea580c"
          : "#d97706";

      const glowMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glowPane = new THREE.Mesh(new THREE.PlaneGeometry(ow * 0.98, oh * 0.98), glowMat);
      glowPane.position.set(lx, ly, zFront + 0.011);
      g.add(glowPane);

      const haloMat = new THREE.MeshBasicMaterial({
        map: tex.softGlow,
        color: glowColor,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(ow * 1.9, oh * 1.8), haloMat);
      haloMesh.position.set(lx, ly, zFront + 0.022);
      g.add(haloMesh);

      let doorPivot = null;
      let shutterPivotL = null;
      let shutterPivotR = null;
      let interiorMat = null;
      let actorMesh = null;
      let actorMat = null;

      if (sp.behavior === "villager_door" || sp.behavior === "shy_crack") {
        // Cozy dim tavern-wood alcove (NOT bright yellow/white so pixel characters stay sharp!)
        interiorMat = new THREE.MeshBasicMaterial({
          color: sp.behavior === "shy_crack" ? "#2e190c" : "#6e3b16",
          transparent: true,
          opacity: 0.95,
        });
        const interiorPlane = new THREE.Mesh(new THREE.PlaneGeometry(ow * 0.88, oh * 0.92), interiorMat);
        interiorPlane.position.set(lx, ly, zFront + 0.008);
        g.add(interiorPlane);

        actorMat = new THREE.MeshBasicMaterial({
          map: sp.behavior === "shy_crack" ? tex.shyEyes : tex.villagerPeek[0],
          transparent: true,
          opacity: 0,
          alphaTest: 0.2,
          side: THREE.DoubleSide,
        });
        actorMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(
            sp.behavior === "shy_crack" ? ow * 0.55 : ow * 0.86,
            sp.behavior === "shy_crack" ? oh * 0.85 : oh * 0.80
          ),
          actorMat
        );
        actorMesh.position.set(
          sp.behavior === "shy_crack" ? lx + ow * 0.16 : lx + ow * 0.04,
          ly - oh * 0.05,
          zFront + 0.015
        );
        g.add(actorMesh);

        doorPivot = new THREE.Group();
        doorPivot.position.set(lx - ow * 0.45, ly, zFront + 0.02);
        const leafMesh = new THREE.Mesh(
          new THREE.BoxGeometry(ow * 0.9, oh * 0.94, 0.04),
          new THREE.MeshStandardMaterial({ map: tex.doorLeaf, roughness: 0.82 })
        );
        leafMesh.position.set(ow * 0.45, 0, 0);
        doorPivot.add(leafMesh);
        g.add(doorPivot);
      } else if (sp.behavior === "shutter_villager" || sp.behavior === "shutter_close") {
        if (sp.behavior === "shutter_villager") {
          interiorMat = new THREE.MeshBasicMaterial({
            color: "#6e3b16",
            transparent: true,
            opacity: 0,
          });
          const interiorPlane = new THREE.Mesh(new THREE.PlaneGeometry(ow * 0.94, oh * 0.94), interiorMat);
          interiorPlane.position.set(lx, ly, zFront + 0.009);
          g.add(interiorPlane);

          actorMat = new THREE.MeshBasicMaterial({
            map: tex.villagerBlue[0],
            transparent: true,
            opacity: 0,
            alphaTest: 0.2,
            side: THREE.DoubleSide,
          });
          actorMesh = new THREE.Mesh(new THREE.PlaneGeometry(ow * 0.86, oh * 0.90), actorMat);
          actorMesh.position.set(lx, ly - oh * 0.08, zFront + 0.015);
          g.add(actorMesh);
        }

        const sMat = new THREE.MeshStandardMaterial({ map: tex.shutterLeaf, roughness: 0.84 });
        shutterPivotL = new THREE.Group();
        shutterPivotL.position.set(lx - ow * 0.5, ly, zFront + 0.02);
        const sL = new THREE.Mesh(new THREE.BoxGeometry(ow * 0.48, oh * 0.98, 0.03), sMat);
        // For "shutter_close", shutters rest open beside the window and fold INWARD to close!
        sL.position.set(sp.behavior === "shutter_close" ? -ow * 0.24 : ow * 0.24, 0, 0);
        shutterPivotL.add(sL);
        g.add(shutterPivotL);

        shutterPivotR = new THREE.Group();
        shutterPivotR.position.set(lx + ow * 0.5, ly, zFront + 0.02);
        const sR = new THREE.Mesh(new THREE.BoxGeometry(ow * 0.48, oh * 0.98, 0.03), sMat);
        sR.position.set(sp.behavior === "shutter_close" ? ow * 0.24 : -ow * 0.24, 0, 0);
        shutterPivotR.add(sR);
        g.add(shutterPivotR);
      } else if (sp.behavior === "window_cat" || sp.behavior === "reader_silhouette") {
        actorMat = new THREE.MeshBasicMaterial({
          map: sp.behavior === "window_cat" ? tex.catFrames[0] : tex.readerSilhouette,
          transparent: true,
          opacity: 0,
          alphaTest: 0.15,
          side: THREE.DoubleSide,
        });
        actorMesh = new THREE.Mesh(new THREE.PlaneGeometry(ow * 0.78, oh * 0.78), actorMat);
        actorMesh.position.set(lx, ly - oh * 0.12, zFront + 0.015);
        g.add(actorMesh);
      }

      const opening = {
        cottageIdx: idx,
        kind: sp.kind,
        behavior: sp.behavior,
        hitMesh,
        glowMat,
        haloMat,
        doorPivot,
        shutterPivotL,
        shutterPivotR,
        interiorMat,
        actorMesh,
        actorMat,
        worldX: x + lx,
        worldY: 1.65 + ly,
        worldZ: z + zFront,
        baseLx: lx,
        baseLy: ly,
        ow,
        oh,
        zFront,
        hoverHold: 0,
        glowLevel: 0,
        openLevel: 0,
        fxTimer: 0,
      };
      hitMesh.userData.opening = opening;
      interactiveOpenings.push(opening);
      openingHitMeshes.push(hitMesh);
    }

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
    cottageChimneyTops[idx] = new THREE.Vector3(x + w * 0.3, 1.65 + h + 1.85, z - 0.3);

    scene.add(g);
    return g;
  }

  createCottage({ idx: 0, x: -6.4, z: -2.2, w: 3.6, h: 2.45, d: 2.8, facadeSet: tex.facadeCream, roofTex: tex.roofBrown });
  createCottage({ idx: 1, x: 0.8, z: -2.35, w: 4.1, h: 2.65, d: 3.0, facadeSet: tex.facadeWarm, roofTex: tex.roofRed });
  createCottage({ idx: 2, x: 7.4, z: -2.15, w: 3.7, h: 2.45, d: 2.8, facadeSet: tex.facadeCream, roofTex: tex.roofSlate });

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

  const baseBushMat = new THREE.MeshStandardMaterial({
    map: tex.bushSprite,
    transparent: true,
    alphaTest: 0.4,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });

  // Use MeshStandardMaterial for flowers & perched robin so they respond naturally to twilight/lantern lighting
  // instead of glowing blindingly white!
  const roseFlowerMat = new THREE.MeshStandardMaterial({
    map: tex.blossoms[0],
    transparent: true,
    alphaTest: 0.3,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const moonbellMat = new THREE.MeshStandardMaterial({
    map: tex.blossoms[1],
    transparent: true,
    alphaTest: 0.3,
    roughness: 0.82,
    emissive: new THREE.Color("#38bdf8"),
    emissiveIntensity: 0.14,
    side: THREE.DoubleSide,
  });

  // 4 Distinct Bush Reaction Personalities across the 8 village bushes:
  //   0 ("rose_petals")     : faint rosy rim glint + 4 crimson wild-rosebuds bloom + pink petals drift in wind
  //   1 ("butterflies")     : faint golden-dew glint + quick leaf shiver + flapping golden butterflies spiral out
  //   2 ("moonbell_spores") : faint cool teal glint + 3 drooping indigo moonbells nod open + soft cyan dew spores rise
  //   3 ("robin_leaves")    : faint olive glint + red-breasted pixel robin hops onto bush crown + loose leaves tumble
  const BUSH_BEHAVIORS = ["rose_petals", "butterflies", "moonbell_spores", "robin_leaves"];
  const bushes = [];
  const bushHitMeshes = [];

  const bushCoords = [
    [-8.6, 2.18, -0.45, 1.2],
    [-4.3, 2.22, -0.42, 1.35],
    [-1.6, 2.20, -0.40, 1.3],
    [2.9, 2.18, -0.42, 1.15],
    [5.4, 2.20, -0.42, 1.25],
    [9.6, 2.18, -0.45, 1.2],
    [-6.2, 0.42, 0.55, 0.95],
    [7.2, 0.45, 0.55, 1.05],
  ];

  for (let bi = 0; bi < bushCoords.length; bi++) {
    const [bx, by, bz, sc] = bushCoords[bi];
    const behavior = BUSH_BEHAVIORS[bi % BUSH_BEHAVIORS.length];
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, by, bz);

    const bMat = baseBushMat.clone();
    bMat.emissive = new THREE.Color(
      behavior === "rose_petals"
        ? "#e11d48"
        : behavior === "moonbell_spores"
        ? "#2dd4bf"
        : "#a3e635"
    );
    bMat.emissiveIntensity = 0;

    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.55 * sc, 1.15 * sc), bMat);
    bGroup.add(b);

    // Barely-there poetic aura behind the bush ("chỉ hơi ánh lên thôi")
    const auraMat = new THREE.MeshBasicMaterial({
      map: tex.softGlow,
      color:
        behavior === "rose_petals"
          ? "#fb7185"
          : behavior === "moonbell_spores"
          ? "#5eead4"
          : "#fde047",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(2.0 * sc, 1.55 * sc), auraMat);
    aura.position.z = -0.03;
    bGroup.add(aura);

    const flowers = [];
    if (behavior === "rose_petals") {
      const roseSpots = [
        [-0.38, 0.16, 0.21],
        [-0.10, 0.30, 0.24],
        [0.22, 0.22, 0.20],
        [0.36, -0.04, 0.19],
      ];
      for (let fi = 0; fi < roseSpots.length; fi++) {
        const [fox, foy, fsz] = roseSpots[fi];
        const fm = new THREE.Mesh(new THREE.PlaneGeometry(fsz * sc, fsz * sc), roseFlowerMat);
        fm.position.set(fox * sc, foy * sc, 0.03 + fi * 0.003);
        fm.scale.setScalar(0.001);
        fm.visible = false;
        bGroup.add(fm);
        flowers.push({ mesh: fm, delay: fi * 0.1, seedRot: (fi % 2 === 0 ? 1 : -1) * 0.3 });
      }
    } else if (behavior === "moonbell_spores") {
      const bellSpots = [
        [-0.32, 0.22, 0.23],
        [0.04, 0.28, 0.25],
        [0.34, 0.14, 0.22],
      ];
      for (let fi = 0; fi < bellSpots.length; fi++) {
        const [fox, foy, fsz] = bellSpots[fi];
        const fm = new THREE.Mesh(new THREE.PlaneGeometry(fsz * sc, fsz * 1.1 * sc), moonbellMat);
        fm.position.set(fox * sc, foy * sc, 0.03 + fi * 0.003);
        fm.scale.setScalar(0.001);
        fm.visible = false;
        bGroup.add(fm);
        flowers.push({ mesh: fm, delay: fi * 0.12, seedRot: 0.18 });
      }
    }

    // Perched pixel songbird for "robin_leaves" bushes
    let robinMesh = null;
    let robinMat = null;
    if (behavior === "robin_leaves") {
      robinMat = new THREE.MeshStandardMaterial({
        map: tex.robinFrames[0],
        transparent: true,
        alphaTest: 0.25,
        roughness: 0.85,
        side: THREE.DoubleSide,
      });
      robinMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36 * sc, 0.31 * sc), robinMat);
      robinMesh.position.set(0.12 * sc, 0.36 * sc, 0.04);
      robinMesh.visible = false;
      bGroup.add(robinMesh);
    }

    const hitMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.95 * sc, 1.55 * sc), invisibleHitMat);
    hitMesh.position.z = 0.06;
    bGroup.add(hitMesh);

    scene.add(bGroup);

    const bushObj = {
      group: bGroup,
      mesh: b,
      mat: bMat,
      auraMat,
      behavior,
      flowers,
      robinMesh,
      robinMat,
      bx,
      by,
      bz,
      sc,
      phase: bx * 1.3,
      hoverHold: 0,
      bloomLevel: 0,
      fxAccumulator: 0,
    };
    hitMesh.userData.bush = bushObj;
    bushes.push(bushObj);
    bushHitMeshes.push(hitMesh);
  }

  // Foreground Out-of-Focus Bokeh Foliage Branch (Top-Left for Tilt-Shift Depth)
  const fgBranch = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.5), baseBushMat);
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

  // 1b) Delicate Cursor Firefly Wisp Swarm (10 subtle breathing fireflies, never glaring)
  const CURSOR_FLY_COUNT = 10;
  const cursorFlyPos = new Float32Array(CURSOR_FLY_COUNT * 3);
  const cursorFlies = [];
  for (let i = 0; i < CURSOR_FLY_COUNT; i++) {
    cursorFlies.push({
      x: -2.0,
      y: 1.8,
      z: 1.2,
      radius: 0.20 + (i % 5) * 0.15,
      speed: 1.3 + (i % 4) * 0.45,
      dir: i % 2 === 0 ? 1 : -1,
      follow: 2.8 + (i % 6) * 1.05,
      phase: (i / CURSOR_FLY_COUNT) * Math.PI * 2,
      yOff: ((i % 5) - 2) * 0.12,
    });
  }
  const cursorFlyGeo = new THREE.BufferGeometry();
  cursorFlyGeo.setAttribute("position", new THREE.BufferAttribute(cursorFlyPos, 3));
  const cursorFlyMat = new THREE.PointsMaterial({
    map: tex.softGlow,
    color: "#fbbf24",
    size: 0.21,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cursorFlyPoints = new THREE.Points(cursorFlyGeo, cursorFlyMat);
  scene.add(cursorFlyPoints);

  const cursorLight = new THREE.PointLight("#f59e0b", 0.0, 3.8, 2.0);
  cursorLight.position.set(-2.0, 1.8, 1.5);
  scene.add(cursorLight);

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

  // ----- Smooth Mood Interpolation + Scroll, Pointer Raycasting & Diorama Interactions -----
  let scrollProgress = 0;
  const pointer = { nx: 0, ny: 0, active: false, lastMoveAt: 0 };
  const ndcVec = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();
  const cursorPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.95);
  const cursorWorld = new THREE.Vector3(-2.0, 1.8, 0.95);
  const planeHitTmp = new THREE.Vector3();

  let lastWaterRippleAt = 0;
  let lastWaterX = -999;
  let lastWaterZ = -999;
  let waterHoverHold = 0;
  const cottageLightBoost = [0, 0, 0];

  function updateScroll() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollProgress = Math.min(1, Math.max(0, (window.scrollY || 0) / maxScroll));
    if (isStaticMode()) renderFrame(performance.now());
  }

  function updateInteractionsFromPointer(nowMs, isClick = false) {
    if (isStaticMode()) return;
    ndcVec.set(pointer.nx, -pointer.ny);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndcVec, camera);

    // Default 3D cursor projection onto diorama plane for cursor firefly swarm
    if (raycaster.ray.intersectPlane(cursorPlane, planeHitTmp)) {
      cursorWorld.copy(planeHitTmp);
    }

    // 1. Check cottage windows & hinged doors (distinct per-opening reaction)
    const openHits = raycaster.intersectObjects(openingHitMeshes, false);
    if (openHits.length > 0) {
      const op = openHits[0].object.userData.opening;
      if (op) {
        if (op.hoverHold <= 0.05) {
          if (op.behavior === "music_notes") {
            spawnFxParticle("music", op.worldX, op.worldY + 0.08, op.worldZ);
          } else if (op.behavior === "hearth_chimney") {
            const cTop = cottageChimneyTops[op.cottageIdx];
            if (cTop) spawnFxParticle("smoke", cTop.x, cTop.y, cTop.z);
          }
        }
        op.hoverHold = 0.95;
        cursorWorld.copy(openHits[0].point).z += 0.35;
      }
    }

    // 2. Check village bushes (4 distinct botanical/wildlife reactions)
    const bushHits = raycaster.intersectObjects(bushHitMeshes, false);
    if (bushHits.length > 0) {
      const b = bushHits[0].object.userData.bush;
      if (b) {
        if (b.hoverHold <= 0.05) {
          if (b.behavior === "butterflies") {
            for (let k = 0; k < 2; k++) spawnFxParticle("butterfly", b.bx, b.by, b.bz);
          } else if (b.behavior === "rose_petals") {
            for (let k = 0; k < 2; k++) spawnFxParticle("petal", b.bx, b.by, b.bz);
          } else if (b.behavior === "robin_leaves") {
            for (let k = 0; k < 3; k++) spawnFxParticle("leaf", b.bx, b.by, b.bz);
          } else {
            for (let k = 0; k < 2; k++) spawnFxParticle("spore", b.bx, b.by, b.bz);
          }
        }
        b.hoverHold = 1.25;
        cursorWorld.copy(bushHits[0].point).z += 0.35;
      }
    }

    // 3. Check stream / river (water waves on hover, leaping koi fish on click!)
    const streamHits = raycaster.intersectObject(streamMesh, false);
    if (streamHits.length > 0) {
      const pt = streamHits[0].point;
      cursorWorld.set(pt.x, pt.y + 0.42, pt.z + 0.15);
      waterUniforms.uCursorWater.value.x = pt.x;
      waterUniforms.uCursorWater.value.y = pt.z;
      waterHoverHold = 0.55;

      if (isClick) {
        spawnJumpingFish(pt.x, pt.z);
      } else {
        const moved = Math.hypot(pt.x - lastWaterX, pt.z - lastWaterZ);
        if (nowMs - lastWaterRippleAt > 105 && moved > 0.16) {
          spawnWaterRipple(pt.x, pt.z, 0.92);
          lastWaterRippleAt = nowMs;
          lastWaterX = pt.x;
          lastWaterZ = pt.z;
        }
      }
    }
  }

  window.addEventListener("scroll", updateScroll, { passive: true });
  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.nx = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointer.ny = (e.clientY / Math.max(1, height) - 0.5) * 2;
      pointer.active = true;
      pointer.lastMoveAt = performance.now();
      updateInteractionsFromPointer(pointer.lastMoveAt, false);
    },
    { passive: true }
  );

  window.addEventListener("click", (e) => {
    if (isStaticMode()) return;
    // Ignore clicks on portfolio cards, navbar, buttons, links, inputs, modals, or console
    if (
      e.target?.closest?.(
        "a, button, input, textarea, select, label, summary, dialog, .frosted-section, .bar, .rt-console, .modal"
      )
    ) {
      return;
    }
    pointer.nx = (e.clientX / Math.max(1, width) - 0.5) * 2;
    pointer.ny = (e.clientY / Math.max(1, height) - 0.5) * 2;
    pointer.active = true;
    pointer.lastMoveAt = performance.now();
    updateInteractionsFromPointer(pointer.lastMoveAt, true);
  });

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
    for (let i = 0; i < cottageLights.length; i++) {
      const wl = cottageLights[i];
      const targetInt = m.lanternIntensity * 0.75 + cottageLightBoost[i];
      wl.intensity += (targetInt - wl.intensity) * lerpAlpha;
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

      // Swaying laundry banner
      for (const bp of bannerPieces) {
        bp.mesh.rotation.z = Math.sin(t * 3.1 + bp.phase) * 0.14;
        bp.mesh.rotation.x = 0.12 + Math.cos(t * 2.4 + bp.phase) * 0.12;
      }

      // Interactive Bushes: Subtle Gleam ("chỉ hơi ánh lên") + 4 Distinct Reactions
      const wingFrame = Math.floor(t * 11.0) % 2;
      for (const b of bushes) {
        b.hoverHold = Math.max(0, b.hoverHold - dt);
        const targetBloom = b.hoverHold > 0 ? 1.0 : 0.0;
        const speed = targetBloom > b.bloomLevel ? 4.8 : 1.7;
        b.bloomLevel += (targetBloom - b.bloomLevel) * Math.min(1, dt * speed);

        // Distinct rustle cadence per bush personality
        const rustleAmp =
          b.behavior === "butterflies" || b.behavior === "robin_leaves" ? 0.048 : 0.024;
        const rustle = b.hoverHold > 0 ? Math.sin(t * 13.5 + b.phase) * rustleAmp : 0;
        b.mesh.rotation.z = Math.sin(t * 1.6 + b.phase) * 0.025 + rustle;
        const bounce = 1.0 + b.bloomLevel * 0.032;
        b.mesh.scale.set(bounce, bounce, 1);

        // Subtle leaf glint ONLY — preserves dark storybook foliage without neon whiteout!
        b.mat.emissiveIntensity = b.bloomLevel * 0.075;
        b.auraMat.opacity = b.bloomLevel * 0.08;

        // Unfurl blossoms on rose & moonbell bushes
        for (const fl of b.flowers) {
          const localP = Math.max(0, Math.min(1, (b.bloomLevel - fl.delay * 0.45) / (1 - fl.delay * 0.45)));
          if (localP <= 0.01) {
            fl.mesh.visible = false;
          } else {
            fl.mesh.visible = true;
            const spring =
              localP < 0.75 ? (localP / 0.75) * 1.12 : 1.12 - ((localP - 0.75) / 0.25) * 0.12;
            fl.mesh.scale.setScalar(Math.max(0.01, spring));
            fl.mesh.rotation.z =
              b.behavior === "moonbell_spores"
                ? Math.sin(t * 3.4 + fl.delay * 10) * 0.16 // bellflowers nod gently
                : (1 - localP) * fl.seedRot * 2.0;
          }
        }

        // Hopping red-breasted pixel robin on "robin_leaves" bushes
        if (b.robinMesh && b.robinMat) {
          if (b.bloomLevel <= 0.05) {
            b.robinMesh.visible = false;
          } else {
            b.robinMesh.visible = true;
            b.robinMat.map = tex.robinFrames[b.hoverHold > 0.35 ? wingFrame : 0];
            const hop = Math.abs(Math.sin(t * 7.5 + b.phase)) * 0.08 * b.bloomLevel;
            b.robinMesh.position.y = (0.20 + b.bloomLevel * 0.22) * b.sc + hop;
            b.robinMesh.scale.setScalar(0.4 + 0.6 * b.bloomLevel);
          }
        }

        // Gentle staggered ambient particles specific to this bush's personality
        if (b.hoverHold > 0.25) {
          const rate = b.behavior === "butterflies" ? 1.8 : 3.2;
          b.fxAccumulator += dt * rate;
          while (b.fxAccumulator >= 1.0) {
            b.fxAccumulator -= 1.0;
            const pKind =
              b.behavior === "rose_petals"
                ? "petal"
                : b.behavior === "butterflies"
                ? "butterfly"
                : b.behavior === "robin_leaves"
                ? "leaf"
                : "spore";
            spawnFxParticle(pKind, b.bx, b.by, b.bz);
          }
        }
      }

      // Update Shared Micro-Effect Particles (Petals, Flapping Butterflies, Spores, Leaves, Music Notes, Chimney Smoke)
      for (const p of fxParticles) {
        if (p.age <= 0) continue;
        p.age += dt;
        if (p.age >= p.maxAge) {
          p.age = 0;
          p.mesh.visible = false;
          continue;
        }
        const u = p.age / p.maxAge;
        p.baseX += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.x = p.baseX + Math.sin(p.age * p.swayFreq + p.phase) * p.swayAmp;

        if (p.kind === "butterfly") {
          const bfFrame = Math.floor(p.age * 16.0) % 2;
          p.mesh.material.map = tex.butterflyFrames[bfFrame];
          p.mesh.rotation.z = Math.cos(p.age * p.swayFreq + p.phase) * -0.25;
        } else if (p.kind === "smoke") {
          p.mesh.scale.setScalar(p.baseScale * (0.65 + u * 1.15));
          p.mesh.rotation.z += p.rotSpeed * dt;
        } else if (p.rotSpeed !== 0) {
          p.mesh.rotation.z += p.rotSpeed * dt;
        }

        const fade = p.kind === "smoke" ? (1 - u) * Math.min(1, u * 4.5) : Math.sin(u * Math.PI);
        p.mesh.material.opacity = fade * p.peakOpacity;
      }

      // Interactive Cottage Windows & Doors: Subtle Gleam + 12 Distinct Story Reactions
      cottageLightBoost[0] = 0;
      cottageLightBoost[1] = 0;
      cottageLightBoost[2] = 0;
      const villagerWaveFrame = Math.floor(t * 3.8) % 2;
      const catTailFrame = Math.floor(t * 2.6) % 2;

      for (const op of interactiveOpenings) {
        op.hoverHold = Math.max(0, op.hoverHold - dt);
        const wantActive = op.hoverHold > 0 ? 1.0 : 0.0;
        op.glowLevel += (wantActive - op.glowLevel) * Math.min(1, dt * (wantActive ? 5.5 : 2.2));
        op.openLevel += (wantActive - op.openLevel) * Math.min(1, dt * (wantActive ? 4.8 : 2.1));
        const ease = 1 - Math.pow(1 - op.openLevel, 2);

        // Subtle, warm, varied gleam per opening type (never washes out to white!)
        let pulse = 1.0;
        if (op.behavior === "hearth_chimney") {
          pulse = 0.78 + Math.sin(t * 14.0 + op.cottageIdx) * 0.22;
        } else if (op.behavior === "candle_breathe") {
          pulse = 0.82 + Math.sin(t * 7.5) * 0.18;
        } else if (op.behavior === "shutter_close") {
          // Dim window glow as the shy resident pulls the shutters closed!
          pulse = 1.0 - ease * 0.75;
        }

        const maxGlow =
          op.behavior === "villager_door" || op.behavior === "shutter_villager" || op.behavior === "shy_crack"
            ? 0.08
            : op.behavior === "porch_glint"
            ? 0.11
            : 0.17;
        op.glowMat.opacity = op.glowLevel * maxGlow * pulse;
        op.haloMat.opacity = op.glowLevel * 0.11 * pulse;
        cottageLightBoost[op.cottageIdx] = Math.max(cottageLightBoost[op.cottageIdx], op.glowLevel * 0.28);

        if (op.behavior === "villager_door") {
          if (op.doorPivot) op.doorPivot.rotation.y = -ease * 0.96;
          if (op.interiorMat) op.interiorMat.opacity = 0.65 + ease * 0.3;
          if (op.actorMesh && op.actorMat) {
            const vAlpha = Math.max(0, (ease - 0.15) / 0.85);
            op.actorMat.opacity = vAlpha;
            op.actorMat.map = tex.villagerPeek[villagerWaveFrame];
            op.actorMesh.visible = vAlpha > 0.02;
            op.actorMesh.position.y = op.baseLy - op.oh * 0.06 + Math.sin(t * 5.0) * 0.012 * vAlpha;
          }
        } else if (op.behavior === "shy_crack") {
          // Door only cracks ajar slightly while two curious eyes blink through the gap!
          if (op.doorPivot) op.doorPivot.rotation.y = -ease * 0.38;
          if (op.actorMesh && op.actorMat) {
            const blink = Math.sin(t * 4.7) > 0.92 ? 0.15 : 1.0;
            const vAlpha = Math.max(0, (ease - 0.2) / 0.8) * blink;
            op.actorMat.opacity = vAlpha;
            op.actorMesh.visible = vAlpha > 0.02;
          }
        } else if (op.behavior === "shutter_villager") {
          if (op.shutterPivotL && op.shutterPivotR) {
            op.shutterPivotL.rotation.y = -ease * 1.24;
            op.shutterPivotR.rotation.y = ease * 1.24;
          }
          if (op.interiorMat) op.interiorMat.opacity = ease * 0.92;
          if (op.actorMesh && op.actorMat) {
            const vAlpha = Math.max(0, (ease - 0.18) / 0.82);
            op.actorMat.opacity = vAlpha;
            op.actorMat.map = tex.villagerBlue[villagerWaveFrame];
            op.actorMesh.visible = vAlpha > 0.02;
            op.actorMesh.position.y = op.baseLy - op.oh * (0.13 - 0.06 * vAlpha);
          }
        } else if (op.behavior === "shutter_close") {
          // Reverse playful reaction: open shutters swing outward (+Z) and fold across the window!
          if (op.shutterPivotL && op.shutterPivotR) {
            op.shutterPivotL.rotation.y = -ease * 3.02;
            op.shutterPivotR.rotation.y = ease * 3.02;
          }
        } else if (op.behavior === "window_cat") {
          if (op.actorMesh && op.actorMat) {
            op.actorMat.opacity = ease * 0.92;
            op.actorMat.map = tex.catFrames[catTailFrame];
            op.actorMesh.visible = ease > 0.03;
            op.actorMesh.position.y = op.baseLy - op.oh * (0.28 - 0.18 * ease);
          }
        } else if (op.behavior === "reader_silhouette") {
          if (op.actorMesh && op.actorMat) {
            op.actorMat.opacity = ease * 0.78;
            op.actorMesh.visible = ease > 0.03;
            op.actorMesh.position.x = op.baseLx + Math.sin(t * 1.8) * 0.025 * ease;
          }
        } else if (op.behavior === "music_notes" && op.hoverHold > 0.2) {
          op.fxTimer += dt * 1.65;
          if (op.fxTimer >= 1.0) {
            op.fxTimer -= 1.0;
            spawnFxParticle("music", op.worldX, op.worldY + 0.05, op.worldZ);
          }
        } else if (op.behavior === "hearth_chimney" && op.hoverHold > 0.2) {
          op.fxTimer += dt * 2.1;
          if (op.fxTimer >= 1.0) {
            op.fxTimer -= 1.0;
            const cTop = cottageChimneyTops[op.cottageIdx];
            if (cTop) spawnFxParticle("smoke", cTop.x, cTop.y, cTop.z);
          }
        }
      }

      // Interactive River Surface Shader Hover Wave, Expanding Ripples, Splash Drops & Leaping Fish
      if (waterHoverHold > 0) {
        waterHoverHold = Math.max(0, waterHoverHold - dt);
        waterUniforms.uCursorWater.value.z += (1.0 - waterUniforms.uCursorWater.value.z) * Math.min(1, dt * 8.0);
        // Gentle idle ripple when holding the cursor steady over the stream
        if (now - lastWaterRippleAt > 620) {
          spawnWaterRipple(waterUniforms.uCursorWater.value.x, waterUniforms.uCursorWater.value.y, 0.72);
          lastWaterRippleAt = now;
        }
      } else {
        waterUniforms.uCursorWater.value.z *= Math.max(0, 1 - dt * 3.2);
      }

      for (const r of waterRipples) {
        if (r.age <= 0) continue;
        r.age += dt;
        if (r.age >= r.maxAge) {
          r.age = 0;
          r.mesh.visible = false;
          continue;
        }
        const u = r.age / r.maxAge;
        const sc = 0.22 + (1 - Math.pow(1 - u, 2)) * r.maxScale;
        r.mesh.scale.setScalar(sc);
        r.mat.opacity = (1 - u) * (1 - u) * 0.68;
      }

      for (const sd of splashDrops) {
        if (sd.age <= 0) continue;
        sd.age += dt;
        if (sd.age >= sd.maxAge || sd.mesh.position.y < -0.05) {
          sd.age = 0;
          sd.mesh.visible = false;
          continue;
        }
        sd.mesh.position.x += sd.vx * dt;
        sd.mesh.position.y += sd.vy * dt;
        sd.mesh.position.z += sd.vz * dt;
        sd.vy -= 8.8 * dt;
      }

      for (const f of jumpingFish) {
        if (!f.active) continue;
        f.age += dt;
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        f.vy -= 9.2 * dt;

        // Orient fish nose along its parabolic trajectory + lively tail wiggle
        const pitch = Math.atan2(f.vy, Math.abs(f.vx) + 0.001);
        f.mesh.rotation.z = pitch * f.dir * 0.85;
        f.mesh.rotation.y = Math.sin(f.age * 28.0) * 0.28;

        // Re-entry splash when diving back below stream surface
        if (f.age > 0.18 && f.vy < 0 && f.mesh.position.y <= -0.02) {
          if (!f.splashedOut) {
            f.splashedOut = true;
            spawnWaterRipple(f.mesh.position.x, f.mesh.position.z, 1.25);
            spawnSplash(f.mesh.position.x, f.mesh.position.z, 8, 0.9);
          }
          f.active = false;
          f.mesh.visible = false;
        }
      }

      // Subtle Breathing Cursor Firefly Swarm orbiting & trailing the pointer
      const breathe = 0.42 + Math.sin(t * 2.4) * 0.10;
      const targetFlyAlpha = pointer.active ? breathe : 0.0;
      cursorFlyMat.opacity += (targetFlyAlpha - cursorFlyMat.opacity) * Math.min(1, dt * 4.0);
      const targetCursorLight = pointer.active ? 0.24 : 0.0;
      cursorLight.intensity += (targetCursorLight - cursorLight.intensity) * Math.min(1, dt * 4.5);
      cursorLight.position.lerp(
        planeHitTmp.set(cursorWorld.x, cursorWorld.y, cursorWorld.z + 0.35),
        Math.min(1, dt * 8.0)
      );

      if (cursorFlyMat.opacity > 0.01) {
        const cfArr = cursorFlyGeo.attributes.position.array;
        for (let i = 0; i < CURSOR_FLY_COUNT; i++) {
          const cf = cursorFlies[i];
          const ang = t * cf.speed * cf.dir + cf.phase;
          const wobble = 0.72 + Math.sin(t * 2.3 + cf.phase) * 0.28;
          const tx = cursorWorld.x + Math.cos(ang) * cf.radius * wobble;
          const ty =
            cursorWorld.y +
            cf.yOff +
            Math.sin(ang * 1.4 + cf.phase) * cf.radius * 0.55 +
            Math.sin(t * 3.1 + cf.phase) * 0.08;
          const tz = cursorWorld.z + Math.sin(ang) * 0.28;

          const followAlpha = Math.min(1, dt * cf.follow);
          cf.x += (tx - cf.x) * followAlpha;
          cf.y += (ty - cf.y) * followAlpha;
          cf.z += (tz - cf.z) * followAlpha;

          cfArr[i * 3] = cf.x;
          cfArr[i * 3 + 1] = cf.y;
          cfArr[i * 3 + 2] = cf.z;
        }
        cursorFlyGeo.attributes.position.needsUpdate = true;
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
