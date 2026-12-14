// 3D Voxel Block Convergence Intro Animation (Three.js WebGL).
// 100% original procedural 16x16 pixel-art textures — zero external assets or brand names.
//
// Choreography (~2.55s):
//   1. Drop & Impact (0.00s - 0.65s): A 3D pixel-art Grass Block drops from above, lands at
//      center with an elastic squash-and-bounce, and bursts impact sparks.
//   2. Rapid Spin & 360-Degree Convergence (0.65s - 1.98s): The Grass Block accelerates into
//      a rapid 3D spin while 40 diverse 3D blocks (stone, timber, bookshelf, glowing lantern,
//      sky crystal, clay brick, foliage) rush in from all 8 octants / 360° directions and fuse
//      into the spinning core.
//   3. Radiant Burst & Reveal (1.98s - 2.55s): The energized core compresses and bursts open
//      with golden sparks as the overlay fades away to unveil the HD-2D Village Portfolio,
//      then disposes its WebGL context cleanly (0 idle GPU/RAM overhead).

import * as THREE from "./vendor/three.module.js";

function pHash(x, y, seed = 1) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeTex16(drawFn) {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createVoxelMaterials() {
  const textures = [];
  const track = (t) => {
    textures.push(t);
    return t;
  };

  // 1. Central Grass Block (Top, Grass-Overhang Side, Soil Bottom)
  const grassTop = track(
    makeTex16((ctx) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = pHash(x, y, 11);
          ctx.fillStyle = r > 0.74 ? "#6ab839" : r > 0.38 ? "#559e2e" : "#438223";
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Subtle border shading
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 0, 1, 16);
    })
  );

  const grassSide = track(
    makeTex16((ctx) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = pHash(x, y, 17);
          const fringe = 2 + Math.floor(pHash(x, 0, 23) * 3); // jagged 2..4px grass overhang
          if (y < fringe) {
            ctx.fillStyle = r > 0.62 ? "#65b035" : r > 0.28 ? "#50962a" : "#3e7820";
          } else if (y === fringe) {
            ctx.fillStyle = "#3b2514"; // crisp dark shadow under overhang
          } else {
            ctx.fillStyle = r > 0.82 ? "#686259" : r > 0.52 ? "#7a5030" : r > 0.22 ? "#633f24" : "#4f311b";
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
    })
  );

  const dirtBottom = track(
    makeTex16((ctx) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = pHash(x, y, 29);
          ctx.fillStyle = r > 0.68 ? "#7a5030" : r > 0.32 ? "#633f24" : "#4d301a";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    })
  );

  // 2. Surrounding Block Types (Mossy Stone, Timber, Bookshelf, Lantern, Crystal, Brick, Leaf)
  const mossyStone = track(
    makeTex16((ctx) => {
      ctx.fillStyle = "#33312e";
      ctx.fillRect(0, 0, 16, 16);
      for (let row = 0; row < 4; row++) {
        const off = (row % 2) * 4;
        for (let col = 0; col < 4; col++) {
          const r = pHash(col, row, 37);
          ctx.fillStyle = r > 0.6 ? "#6e6a63" : r > 0.25 ? "#57534d" : "#47433e";
          ctx.fillRect(((col * 4 + off) % 16) + 1, row * 4 + 1, 3, 3);
          if (r > 0.72) {
            ctx.fillStyle = "#4d7c0f";
            ctx.fillRect(((col * 4 + off) % 16) + 1, row * 4 + 1, 2, 1);
          }
        }
      }
    })
  );

  const oakTimber = track(
    makeTex16((ctx) => {
      for (let y = 0; y < 16; y++) {
        const plankRow = Math.floor(y / 4);
        for (let x = 0; x < 16; x++) {
          const r = pHash(x, y, 43);
          const seam = y % 4 === 3 || (x === (plankRow * 7 + 5) % 16);
          ctx.fillStyle = seam ? "#54341d" : r > 0.6 ? "#a47143" : r > 0.25 ? "#8f5f35" : "#7c502b";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    })
  );

  const bookshelf = track(
    makeTex16((ctx) => {
      ctx.fillStyle = "#8f5f35";
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#54341d";
      ctx.fillRect(0, 3, 16, 1);
      ctx.fillRect(0, 7, 16, 2);
      ctx.fillRect(0, 14, 16, 2);
      const colors = ["#dc2626", "#2563eb", "#16a34a", "#d97706", "#9333ea", "#0891b2"];
      for (const sy of [4, 9]) {
        for (let x = 1; x < 15; x += 2) {
          ctx.fillStyle = colors[(x + sy) % colors.length];
          ctx.fillRect(x, sy, 2, 4);
          ctx.fillStyle = "rgba(255,255,255,0.25)";
          ctx.fillRect(x, sy + 1, 1, 1);
        }
      }
    })
  );

  const lanternBlock = track(
    makeTex16((ctx) => {
      ctx.fillStyle = "#2b1d14";
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(2, 2, 12, 12);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(4, 4, 8, 8);
      ctx.fillStyle = "#fffbeb";
      ctx.fillRect(6, 6, 4, 4);
      // Iron cross lattice
      ctx.fillStyle = "#2b1d14";
      ctx.fillRect(7, 2, 2, 12);
      ctx.fillRect(2, 7, 12, 2);
    })
  );

  const crystalBlock = track(
    makeTex16((ctx) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const border = x === 0 || x === 15 || y === 0 || y === 15;
          const core = x >= 4 && x <= 11 && y >= 4 && y <= 11;
          const r = pHash(x, y, 59);
          ctx.fillStyle = border ? "#0369a1" : core ? (r > 0.4 ? "#bae6fd" : "#7dd3fc") : r > 0.5 ? "#38bdf8" : "#0284c7";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    })
  );

  const clayBrick = track(
    makeTex16((ctx) => {
      ctx.fillStyle = "#cbbba8";
      ctx.fillRect(0, 0, 16, 16);
      for (let row = 0; row < 4; row++) {
        const off = (row % 2) * 4;
        for (let col = 0; col < 2; col++) {
          const r = pHash(col, row, 67);
          ctx.fillStyle = r > 0.5 ? "#9e4231" : "#853526";
          ctx.fillRect(((col * 8 + off) % 16), row * 4, 7, 3);
        }
      }
    })
  );

  const leafBlock = track(
    makeTex16((ctx) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = pHash(x, y, 73);
          ctx.fillStyle = r > 0.7 ? "#4d8c2a" : r > 0.32 ? "#35681c" : "#224611";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    })
  );

  const matSide = new THREE.MeshStandardMaterial({ map: grassSide, roughness: 0.78 });
  const matTop = new THREE.MeshStandardMaterial({ map: grassTop, roughness: 0.75 });
  const matBot = new THREE.MeshStandardMaterial({ map: dirtBottom, roughness: 0.88 });
  const grassCubeMats = [matSide, matSide, matTop, matBot, matSide, matSide];

  const satelliteMats = [
    new THREE.MeshStandardMaterial({ map: mossyStone, roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ map: oakTimber, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ map: bookshelf, roughness: 0.76 }),
    new THREE.MeshStandardMaterial({
      map: lanternBlock,
      emissive: new THREE.Color("#ff9e2c"),
      emissiveIntensity: 0.85,
      roughness: 0.45,
    }),
    new THREE.MeshStandardMaterial({
      map: crystalBlock,
      emissive: new THREE.Color("#38bdf8"),
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.2,
    }),
    new THREE.MeshStandardMaterial({ map: clayBrick, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ map: leafBlock, roughness: 0.85 }),
    grassCubeMats,
  ];

  return {
    grassCubeMats,
    satelliteMats,
    dispose() {
      for (const t of textures) t.dispose();
      matSide.dispose();
      matTop.dispose();
      matBot.dispose();
      for (const m of satelliteMats) {
        if (!Array.isArray(m)) m.dispose();
      }
    },
  };
}

let introActive = false;

export function playIntro({ overlayEl, canvasEl, skipBtnEl } = {}) {
  if (!overlayEl || !canvasEl || introActive) return Promise.resolve();

  // Skip immediately if user prefers reduced motion
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    overlayEl.hidden = true;
    return Promise.resolve();
  }

  introActive = true;
  overlayEl.hidden = false;
  overlayEl.classList.remove("intro-overlay--reveal");

  return new Promise((resolve) => {
    let finished = false;
    let rafId = 0;
    let renderer = null;
    let mats = null;
    const geometries = [];

    const trackGeo = (g) => {
      geometries.push(g);
      return g;
    };

    let revealStarted = false;
    let hideTimer = 0;

    const finalize = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(rafId);
      clearTimeout(safetyTimer);
      clearTimeout(hideTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeySkip);
      if (skipBtnEl) skipBtnEl.removeEventListener("click", triggerSkip);

      overlayEl.hidden = true;
      overlayEl.classList.remove("intro-overlay--reveal");
      introActive = false;
      try {
        if (mats) mats.dispose();
        for (const g of geometries) g.dispose();
        edgeLineMat.dispose();
        sparkMat.dispose();
        ringMat.dispose();
        if (renderer) renderer.dispose();
      } catch {
        /* ignore disposal errors */
      }
      resolve();
    };

    const startReveal = () => {
      if (revealStarted || finished) return;
      revealStarted = true;
      overlayEl.classList.add("intro-overlay--reveal");
      hideTimer = setTimeout(finalize, 520);
    };

    function triggerSkip() {
      startReveal();
    }

    function onKeySkip(e) {
      if (e.key === "Escape" || e.key === " ") {
        if (e.key === " ") e.preventDefault();
        triggerSkip();
      }
    }

    // Hard safety guard so the intro overlay can NEVER hang the portfolio
    const safetyTimer = setTimeout(finalize, 8000);

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch (err) {
      console.warn("Intro WebGL fallback:", err);
      overlayEl.hidden = true;
      introActive = false;
      clearTimeout(safetyTimer);
      resolve();
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.1, 60);
    camera.position.set(0, 0.55, 8.2);
    camera.lookAt(0, 0, 0);

    function onResize() {
      width = window.innerWidth;
      height = window.innerHeight;
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKeySkip);
    if (skipBtnEl) skipBtnEl.addEventListener("click", triggerSkip);

    // ----- Warm Studio & Rim Lighting -----
    const hemi = new THREE.HemisphereLight("#ffe4b5", "#1e1b2e", 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight("#fff3d6", 2.1);
    keyLight.position.set(4.5, 7.5, 6.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#38bdf8", 1.15);
    rimLight.position.set(-5.5, -2.5, -4.0);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight("#ffae34", 0.4, 14, 1.6);
    coreLight.position.set(0, 0, 1.2);
    scene.add(coreLight);

    mats = createVoxelMaterials();

    // ----- Central Hero 3D Grass Block -----
    const heroGroup = new THREE.Group();
    const heroGeo = trackGeo(new THREE.BoxGeometry(1.55, 1.55, 1.55));
    const heroMesh = new THREE.Mesh(heroGeo, mats.grassCubeMats);
    heroGroup.add(heroMesh);

    const edgeGeo = trackGeo(new THREE.EdgesGeometry(heroGeo));
    const edgeLineMat = new THREE.LineBasicMaterial({
      color: "#fde68a",
      transparent: true,
      opacity: 0.32,
    });
    heroGroup.add(new THREE.LineSegments(edgeGeo, edgeLineMat));
    heroGroup.position.set(0, 8.8, 0);
    scene.add(heroGroup);

    // ----- Shockwave Halo Ring on Landing & Final Burst -----
    const ringGeo = trackGeo(new THREE.RingGeometry(0.75, 0.96, 36));
    const ringMat = new THREE.MeshBasicMaterial({
      color: "#fbbf24",
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockRing = new THREE.Mesh(ringGeo, ringMat);
    shockRing.rotation.x = -Math.PI * 0.38;
    scene.add(shockRing);

    // ----- 40 Surrounding 3D Blocks Converging from All 8 Directions (360° Sphere) -----
    const SAT_COUNT = 40;
    const satGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.54, 0.54));
    const satellites = [];

    for (let i = 0; i < SAT_COUNT; i++) {
      // Fibonacci sphere distribution so blocks arrive evenly from all 360° / 8 octants
      const phi = Math.acos(1 - (2 * (i + 0.5)) / SAT_COUNT);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const dist = 8.8 + (i % 5) * 1.35;

      const startPos = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * dist * 1.25,
        Math.cos(phi) * dist * 0.85,
        Math.sin(phi) * Math.sin(theta) * dist * 0.72 - 1.0
      );

      const matChoice = mats.satelliteMats[i % mats.satelliteMats.length];
      const mesh = new THREE.Mesh(satGeo, matChoice);
      mesh.position.copy(startPos);
      mesh.visible = false;
      scene.add(mesh);

      satellites.push({
        mesh,
        startPos,
        swirlSign: i % 2 === 0 ? 1 : -1,
        swirlTilt: (pHash(i, 3, 91) - 0.5) * 1.8,
        launchAt: 0.68 + (i / SAT_COUNT) * 0.92, // staggered stream between 0.68s .. 1.60s
        duration: 0.66 + (i % 4) * 0.06,
        rotSpeed: new THREE.Vector3(
          (pHash(i, 1, 13) - 0.5) * 12,
          (pHash(i, 2, 19) - 0.5) * 12,
          (pHash(i, 3, 29) - 0.5) * 12
        ),
        absorbed: false,
      });
    }

    // ----- 3D Micro-Voxel Sparks (Landing Dust + Convergence Energy + Final Burst) -----
    const SPARK_COUNT = 56;
    const sparkGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.14));
    const sparkMat = new THREE.MeshBasicMaterial({ color: "#fde047" });
    const sparks = [];

    for (let i = 0; i < SPARK_COUNT; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
      m.visible = false;
      scene.add(m);
      sparks.push({
        mesh: m,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
      });
    }

    let sparkCursor = 0;
    function emitSparks(count, speedBase, yOffset = 0) {
      for (let i = 0; i < count; i++) {
        const sp = sparks[sparkCursor % SPARK_COUNT];
        sparkCursor++;
        const a = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.35) * 2.2;
        const spd = speedBase * (0.65 + Math.random() * 0.85);
        sp.mesh.position.set(0, yOffset, 0);
        sp.mesh.scale.setScalar(1);
        sp.mesh.visible = true;
        sp.vx = Math.cos(a) * spd;
        sp.vy = elev * spd * 0.65;
        sp.vz = Math.sin(a) * spd;
        sp.life = 0.001;
        sp.maxLife = 0.42 + Math.random() * 0.28;
      }
    }

    // ----- Timeline State (accumulates clamped dt so background shader compilation never skips frames) -----
    let prevNow = null;
    let elapsed = 0;
    let rotAngle = 0.4;
    let impactTriggered = false;
    let burstTriggered = false;
    let absorbPulse = 0;

    function animate(now) {
      if (finished) return;
      rafId = requestAnimationFrame(animate);

      if (prevNow === null) {
        prevNow = now;
      }

      const dt = Math.min(Math.max((now - prevNow) * 0.001, 0), 0.045);
      prevNow = now;
      elapsed += dt;

      // -------------------------------------------------------------------
      // STAGE 1 (0.00s - 0.72s): Grass Block Drops from Sky & Bounces
      // -------------------------------------------------------------------
      if (elapsed < 0.50) {
        const p = elapsed / 0.50;
        // Gravity drop curve (y: 8.8 -> 0)
        const fall = p * p;
        heroGroup.position.y = 8.8 * (1 - fall);
        rotAngle += dt * 4.5;
        heroGroup.rotation.set(0.28 * p, rotAngle, -0.14 * (1 - p));
        // Slight vertical stretch during fast fall
        const stretch = 1 + p * 0.14;
        heroGroup.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
      } else if (elapsed < 0.72) {
        if (!impactTriggered) {
          impactTriggered = true;
          emitSparks(18, 5.2, -0.55);
          ringMat.opacity = 0.85;
          shockRing.scale.setScalar(0.6);
          shockRing.rotation.x = -Math.PI * 0.42;
        }
        const bp = (elapsed - 0.50) / 0.22;
        // Snappy squash-and-rebound landing
        const squash = Math.sin(bp * Math.PI) * (1 - bp * 0.4) * 0.26;
        heroGroup.position.y = Math.sin(bp * Math.PI) * 0.22;
        heroGroup.scale.set(1 + squash, 1 - squash * 1.15, 1 + squash);
        rotAngle += dt * 8.5;
        heroGroup.rotation.set(0.28, rotAngle, 0);
      }
      // -------------------------------------------------------------------
      // STAGE 2 (0.72s - 2.38s): Rapid Spin + 8-Direction Block Convergence
      // -------------------------------------------------------------------
      else if (elapsed < 2.38) {
        const sp = (elapsed - 0.72) / 1.66; // 0 -> 1
        // Accelerate spin smoothly from 9 rad/s up to 30 rad/s!
        const spinSpeed = 9.0 + sp * sp * 21.0;
        rotAngle += dt * spinSpeed;
        heroGroup.position.y = Math.sin(elapsed * 9.0) * 0.06;
        heroGroup.rotation.set(
          0.26 + Math.sin(elapsed * 6.5) * 0.14,
          rotAngle,
          Math.cos(elapsed * 5.5) * 0.12
        );

        absorbPulse = Math.max(0, absorbPulse - dt * 6.5);
        const baseScale = 1.0 + sp * 0.20 + absorbPulse * 0.15;
        heroGroup.scale.setScalar(baseScale);

        coreLight.intensity = 0.8 + sp * 5.4 + absorbPulse * 2.2;
        edgeLineMat.opacity = 0.35 + sp * 0.55;
      }
      // -------------------------------------------------------------------
      // STAGE 3 (2.38s - 3.04s): Core Compression -> Radiant Burst & Reveal
      // -------------------------------------------------------------------
      else if (elapsed < 2.52) {
        // Brief dramatic implosion compression before opening the portfolio
        const cp = (elapsed - 2.38) / 0.14;
        rotAngle += dt * 32.0;
        heroGroup.rotation.y = rotAngle;
        const sc = 1.20 - cp * 0.48; // 1.20 -> 0.72
        heroGroup.scale.setScalar(sc);
        coreLight.intensity = 6.5 + cp * 4.2;
      } else {
        if (!burstTriggered) {
          burstTriggered = true;
          emitSparks(44, 12.0, 0);
          ringMat.opacity = 0.95;
          shockRing.scale.setScalar(0.8);
          shockRing.rotation.x = 0; // face camera for portal shockwave!
          // Start CSS zoom/fade reveal while sparks & shockwave keep animating!
          startReveal();
        }
        const ep = Math.min(1, (elapsed - 2.52) / 0.48);
        rotAngle += dt * 34.0;
        heroGroup.rotation.y = rotAngle;
        const burstScale = 0.72 + ep * 3.4;
        heroGroup.scale.setScalar(burstScale);
        edgeLineMat.opacity = Math.max(0, 1 - ep * 1.8);
        if (ep > 0.22) {
          heroMesh.visible = false;
        }
      }

      // Update Shockwave Ring
      if (ringMat.opacity > 0.01) {
        shockRing.scale.addScalar(dt * (burstTriggered ? 18.0 : 7.5));
        ringMat.opacity = Math.max(0, ringMat.opacity - dt * (burstTriggered ? 2.4 : 2.8));
      }

      // Update 40 Converging Satellite 3D Blocks ("4 phương 8 hướng")
      for (const s of satellites) {
        if (s.absorbed) continue;
        if (elapsed < s.launchAt) continue;

        const u = (elapsed - s.launchAt) / s.duration;
        if (u >= 1.0) {
          s.absorbed = true;
          s.mesh.visible = false;
          absorbPulse = 1.0;
          if (Math.random() < 0.45) emitSparks(2, 4.2, 0);
          continue;
        }

        s.mesh.visible = true;
        // Magnetic cubic acceleration inward + orbital swirl spiral
        const pull = u * u * u;
        const remain = 1 - pull;
        const swirlAngle = (1 - u) * 2.1 * s.swirlSign;
        const cosA = Math.cos(swirlAngle);
        const sinA = Math.sin(swirlAngle);

        const rx = s.startPos.x * remain;
        const ry = s.startPos.y * remain + Math.sin(u * Math.PI) * s.swirlTilt;
        const rz = s.startPos.z * remain;

        s.mesh.position.set(rx * cosA - rz * sinA, ry, rx * sinA + rz * cosA);
        s.mesh.rotation.x += s.rotSpeed.x * dt;
        s.mesh.rotation.y += s.rotSpeed.y * dt;
        s.mesh.rotation.z += s.rotSpeed.z * dt;

        // Grow in quickly when spawning, shrink slightly right as it fuses into the core
        const appear = Math.min(1, u * 4.5);
        const fuse = u > 0.82 ? 1 - ((u - 0.82) / 0.18) * 0.45 : 1;
        s.mesh.scale.setScalar(appear * fuse);
      }

      // Update Micro-Voxel Sparks
      for (const sp of sparks) {
        if (sp.life <= 0) continue;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sp.life = 0;
          sp.mesh.visible = false;
          continue;
        }
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.vy -= 4.5 * dt;
        sp.mesh.rotation.x += 8 * dt;
        sp.mesh.rotation.y += 9 * dt;
        const fade = 1 - sp.life / sp.maxLife;
        sp.mesh.scale.setScalar(Math.max(0.05, fade));
      }

      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(animate);
  });
}
