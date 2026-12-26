import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CYLINDERS, MODEL_NOTES } from "./specs.js";
import { beltRibbon, camLobe, casting, damper, helix, lathe, pulley } from "./geometry.js";

const MM = 0.1;
const BORE = 94 * MM;
const STROKE = 90 * MM;
const CRANK_R = STROKE / 2;
const ROD = MODEL_NOTES.rodLengthMm * MM;
const FRONT_Z = 7.4;
const REAR_Z = -7.4;

const CYL_LAYOUT = {
  1: { bank: -1, z: FRONT_Z, phase: 0 },
  2: { bank: 1, z: FRONT_Z, phase: 0 },
  3: { bank: -1, z: REAR_Z, phase: Math.PI },
  4: { bank: 1, z: REAR_Z, phase: Math.PI },
};

function canvasTexture(draw, repeat = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  draw(canvas.getContext("2d"), canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function castMap() {
  return canvasTexture((ctx) => {
    ctx.fillStyle = "#b4b0a6";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i += 1) {
      const shade = 120 + Math.random() * 90;
      ctx.fillStyle = `rgba(${shade}, ${shade - 3}, ${shade - 8}, ${0.08 + Math.random() * 0.16})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.4, 1 + Math.random() * 2.2);
    }
    ctx.strokeStyle = "rgba(70, 68, 62, 0.18)";
    for (let i = 0; i < 18; i += 1) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * 256, Math.random() * 256);
      ctx.lineTo(Math.random() * 256, Math.random() * 256);
      ctx.stroke();
    }
  }, 2.4);
}

function plasticMap() {
  return canvasTexture((ctx) => {
    ctx.fillStyle = "#2a2d2a";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.08)";
      ctx.fillRect(0, y, 256, 1);
    }
  }, 3);
}

function filterMap() {
  return canvasTexture((ctx) => {
    ctx.fillStyle = "#b4332c";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(80, 16, 14, 0.55)";
    ctx.lineWidth = 2;
    for (let x = 0; x < 256; x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 10, 256);
      ctx.stroke();
    }
    for (let y = 0; y < 256; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }, 2);
}

function mat(color, extras = {}) {
  const material = new THREE.MeshStandardMaterial({
    color,
    map: extras.map ?? null,
    metalness: extras.metalness ?? 0.35,
    roughness: extras.roughness ?? 0.45,
    transparent: extras.transparent ?? false,
    opacity: extras.opacity ?? 1,
    emissive: extras.emissive ?? 0x000000,
    emissiveIntensity: extras.emissiveIntensity ?? 0,
    side: extras.side ?? THREE.DoubleSide,
    clipShadows: true,
    envMapIntensity: extras.envMapIntensity ?? 1,
  });
  material.userData.xray = Boolean(extras.xray);
  return material;
}

function pistonDistance(theta) {
  const sin = Math.sin(theta);
  return CRANK_R * Math.cos(theta) + Math.sqrt(ROD * ROD - CRANK_R * CRANK_R * sin * sin);
}

function lift(phase, open, close) {
  const span = (close - open + 720) % 720 || 720;
  const t = (phase - open + 720) % 720;
  if (t > span) return 0;
  return Math.sin((Math.PI * t) / span);
}

function cyclePhase(crankDeg, fireDeg) {
  return (crankDeg - fireDeg + 7200) % 720;
}

function strokeName(phase) {
  if (phase < 180) return "Power";
  if (phase < 360) return "Exhaust";
  if (phase < 540) return "Intake";
  return "Compression";
}

export function createEngine() {
  const root = new THREE.Group();
  const materials = [];
  const parts = new Map();
  const movers = [];
  const layers = {
    covers: new THREE.Group(),
    heads: new THREE.Group(),
    block: new THREE.Group(),
    internals: new THREE.Group(),
    intake: new THREE.Group(),
    exhaust: new THREE.Group(),
    accessories: new THREE.Group(),
    timing: new THREE.Group(),
  };

  Object.values(layers).forEach((group) => root.add(group));

  const cast = castMap();
  const plasticGrain = plasticMap();
  const filterWeave = filterMap();

  const palette = {
    aluminum: track(mat(0x9ea3a1, { map: cast, metalness: 0.78, roughness: 0.34, xray: true })),
    aluminumDark: track(mat(0x6e736f, { map: cast, metalness: 0.7, roughness: 0.4, xray: true })),
    machined: track(mat(0xc5cac6, { metalness: 0.9, roughness: 0.18 })),
    iron: track(mat(0x5a534c, { metalness: 0.48, roughness: 0.52 })),
    steel: track(mat(0xc9cdc8, { metalness: 0.88, roughness: 0.2 })),
    darkSteel: track(mat(0x3c403e, { metalness: 0.72, roughness: 0.34 })),
    cover: track(mat(0x101210, { map: plasticGrain, metalness: 0.02, roughness: 0.86, envMapIntensity: 0.22, xray: true })),
    plastic: track(mat(0x1a1c1a, { map: plasticGrain, metalness: 0.04, roughness: 0.72, envMapIntensity: 0.3, xray: true })),
    resin: track(mat(0x1c1f1c, { map: plasticGrain, metalness: 0.05, roughness: 0.62, envMapIntensity: 0.3, xray: true })),
    rubber: track(mat(0x171717, { metalness: 0.02, roughness: 0.86 })),
    copper: track(mat(0xb87333, { metalness: 0.82, roughness: 0.28 })),
    brass: track(mat(0xb08d57, { metalness: 0.78, roughness: 0.32 })),
    red: track(mat(0x8e332c, { metalness: 0.18, roughness: 0.42 })),
    filter: track(mat(0xc4473c, { map: filterWeave, metalness: 0.04, roughness: 0.72 })),
    glass: track(mat(0x9eb7c4, { metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.35 })),
    coolant: track(mat(0x2f6d74, { metalness: 0.25, roughness: 0.38 })),
    hose: track(mat(0x1c1c1c, { metalness: 0.04, roughness: 0.78 })),
    gunmetal: track(mat(0x747a7e, { metalness: 0.34, roughness: 0.46, envMapIntensity: 0.55 })),
    shield: track(mat(0x1a1c1b, { metalness: 0.22, roughness: 0.52 })),
    silicone: track(mat(0x6d716e, { metalness: 0.04, roughness: 0.7 })),
  };

  function track(material) {
    materials.push(material);
    return material;
  }

  function mesh(geometry, material, partId) {
    const cloned = material.clone();
    cloned.userData.xray = Boolean(material.userData.xray);
    materials.push(cloned);
    const item = new THREE.Mesh(geometry, cloned);
    item.castShadow = true;
    item.receiveShadow = true;
    if (partId) item.userData.partId = partId;
    return item;
  }

  function remember(object, partId, layer, explode) {
    object.userData.partId = partId;
    object.userData.home = object.position.clone();
    object.userData.explode = explode ? explode.clone() : new THREE.Vector3();
    layers[layer].add(object);
    if (!parts.has(partId)) parts.set(partId, []);
    parts.get(partId).push(object);
    movers.push(object);
    return object;
  }

  function addLabeled(object, partId) {
    object.traverse((child) => {
      if (child.isMesh && !child.userData.partId) child.userData.partId = partId;
    });
    return object;
  }

  function tube(points, radius, material, partId, segments = 28) {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    return mesh(new THREE.TubeGeometry(curve, segments, radius, 10, false), material, partId);
  }

  function hollowPipe(points, radius, material, partId, wall = 0.16, segments = 140) {
    const curve = new THREE.CatmullRomCurve3(
      points.map((point) => new THREE.Vector3(...point)),
      false,
      "centripetal",
    );
    const group = new THREE.Group();
    group.userData.curve = curve;
    group.add(mesh(new THREE.TubeGeometry(curve, segments, radius, 32, false), material, partId));
    const inner = mesh(new THREE.TubeGeometry(curve, segments, radius - wall, 28, false), material, partId);
    inner.material.side = THREE.BackSide;
    inner.material.color = new THREE.Color(0x2a2d2f);
    inner.material.roughness = 0.7;
    group.add(inner);
    [0, 1].forEach((end) => {
      const ring = mesh(new THREE.RingGeometry(radius - wall, radius, 40), material, partId);
      ring.material.side = THREE.DoubleSide;
      const tangent = curve.getTangentAt(end).normalize();
      ring.position.copy(curve.getPointAt(end));
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), end === 0 ? tangent : tangent.clone().negate());
      group.add(ring);
    });
    return group;
  }

  function pleatedFilter(radiusFlange, radiusCap, height, pleats, material, partId) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const rings = 28;
    const stride = pleats * 2;
    for (let ring = 0; ring <= rings; ring += 1) {
      const v = ring / rings;
      const y = (0.5 - v) * height;
      const radius = radiusFlange + (radiusCap - radiusFlange) * v;
      for (let i = 0; i <= stride; i += 1) {
        const angle = (i / stride) * Math.PI * 2;
        const ridge = i % 2 === 0 ? 0.34 : -0.16;
        positions.push(Math.cos(angle) * (radius + ridge), y, Math.sin(angle) * (radius + ridge));
        uvs.push(i / stride, 1 - v);
      }
    }
    const columns = stride + 1;
    for (let ring = 0; ring < rings; ring += 1) {
      for (let i = 0; i < stride; i += 1) {
        const a = ring * columns + i;
        const b = ring * columns + i + 1;
        const c = (ring + 1) * columns + i;
        const d = (ring + 1) * columns + i + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const item = mesh(geometry, material, partId);
    item.material.side = THREE.DoubleSide;
    return item;
  }

  function bolt(material, length = 0.55) {
    const group = new THREE.Group();
    const shank = mesh(new THREE.CylinderGeometry(0.13, 0.13, length, 12), material);
    const washer = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16), material);
    washer.position.y = length * 0.42;
    const head = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 6), material);
    head.position.y = length * 0.54;
    group.add(shank, washer, head);
    return group;
  }

  function boss(parent, material, radius, depth, position, axis = "z") {
    const item = mesh(new THREE.CylinderGeometry(radius, radius * 1.08, depth, 18), material);
    if (axis === "x") item.rotation.z = Math.PI / 2;
    if (axis === "z") item.rotation.x = Math.PI / 2;
    item.position.set(...position);
    parent.add(item);
    return item;
  }

  function addBoltRing(parent, material, count, radius, position, axis = "x") {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const fastener = bolt(material, 0.42);
      if (axis === "x") {
        fastener.rotation.z = Math.PI / 2;
        fastener.position.set(position[0], position[1] + Math.cos(angle) * radius, position[2] + Math.sin(angle) * radius);
      } else if (axis === "z") {
        fastener.rotation.x = Math.PI / 2;
        fastener.position.set(position[0] + Math.cos(angle) * radius, position[1] + Math.sin(angle) * radius, position[2]);
      } else {
        fastener.position.set(position[0] + Math.cos(angle) * radius, position[1], position[2] + Math.sin(angle) * radius);
      }
      parent.add(fastener);
    }
  }

  // Block, barrels, and open decks
  const block = new THREE.Group();
  const crankcase = mesh(new THREE.CylinderGeometry(7.6, 7.9, 31.6, 48), palette.aluminum, "block");
  crankcase.rotation.x = Math.PI / 2;
  crankcase.position.y = -0.15;
  block.add(crankcase);
  const caseWeb = mesh(casting(30.4, 12.4, 14.8, 1.4), palette.aluminum, "block");
  caseWeb.rotation.y = Math.PI / 2;
  caseWeb.position.y = 0.1;
  block.add(caseWeb);
  const belly = mesh(casting(11.6, 27.8, 3.4, 0.8), palette.aluminumDark, "block");
  belly.rotation.x = Math.PI / 2;
  belly.position.y = -7.15;
  block.add(belly);
  const railTop = mesh(casting(14.6, 31.6, 0.85, 0.3), palette.aluminumDark, "block");
  railTop.rotation.x = Math.PI / 2;
  railTop.position.y = 6.35;
  block.add(railTop);
  const seam = mesh(new THREE.BoxGeometry(15.1, 0.12, 31.8), palette.machined, "block");
  seam.position.y = 0.05;
  block.add(seam);

  [-1, 1].forEach((bank) => {
    const skirt = mesh(casting(29.4, 10.8, 4.8, 0.9), palette.aluminum, "block");
    skirt.rotation.y = Math.PI / 2;
    skirt.position.set(bank * 8.4, 0.15, 0);
    block.add(skirt);
    [FRONT_Z, REAR_Z].forEach((z) => {
      const barrel = mesh(new THREE.CylinderGeometry(BORE / 2 + 1.15, BORE / 2 + 1.45, 12.8, 48), palette.aluminum, "block");
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(bank * 13.1, 0.35, z);
      block.add(barrel);
      const jacket = mesh(new THREE.TorusGeometry(BORE / 2 + 1.55, 0.28, 10, 36), palette.aluminumDark, "block");
      jacket.rotation.y = Math.PI / 2;
      jacket.position.set(bank * 18.4, 0.35, z);
      block.add(jacket);
      const deck = mesh(new THREE.CylinderGeometry(BORE / 2 + 1.85, BORE / 2 + 1.85, 0.42, 48), palette.machined, "block");
      deck.rotation.z = Math.PI / 2;
      deck.position.set(bank * 19.55, 0.35, z);
      block.add(deck);
      const liner = mesh(new THREE.CylinderGeometry(BORE / 2, BORE / 2, 12.6, 48, 1, true), palette.iron, "liner");
      liner.rotation.z = Math.PI / 2;
      liner.position.set(bank * 13.4, 0.35, z);
      block.add(liner);
      addBoltRing(block, palette.darkSteel, 6, BORE / 2 + 1.55, [bank * 19.85, 0.35, z], "x");
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2 + 0.2;
        boss(block, palette.aluminumDark, 0.42, 0.7, [bank * 19.35, 0.35 + Math.cos(angle) * (BORE / 2 + 1.55), z + Math.sin(angle) * (BORE / 2 + 1.55)], "x");
      }
    });
    for (let i = 0; i < 6; i += 1) {
      const rib = mesh(casting(1.15, 7.6, 0.38, 0.12), palette.aluminumDark, "block");
      rib.position.set(bank * 7.55, -0.2, -12.5 + i * 5);
      block.add(rib);
    }
  });

  [14.2, 7.4, 0, -7.4, -14.2].forEach((z) => {
    const cap = mesh(casting(7.6, 2.3, 2.5, 0.35), palette.aluminumDark, "block");
    cap.position.set(0, -6.15, z);
    block.add(cap);
    [-2.45, 2.45].forEach((x) => {
      boss(block, palette.aluminum, 0.48, 0.55, [x, -7.05, z], "y");
      const fastener = bolt(palette.darkSteel, 0.62);
      fastener.position.set(x, -7.35, z);
      block.add(fastener);
    });
  });

  const bell = mesh(new THREE.CylinderGeometry(9.4, 9.8, 1.5, 48), palette.aluminum, "block");
  bell.rotation.x = Math.PI / 2;
  bell.position.z = -16.6;
  block.add(bell);
  const bellFace = mesh(new THREE.CylinderGeometry(8.6, 8.6, 0.28, 48), palette.machined, "block");
  bellFace.rotation.x = Math.PI / 2;
  bellFace.position.z = -17.4;
  block.add(bellFace);
  addBoltRing(block, palette.darkSteel, 10, 8.7, [0, 0, -17.55], "z");
  remember(addLabeled(block, "block"), "block", "block", new THREE.Vector3(0, -2, 0));

  // Oil pan, drain, and filter
  const pan = new THREE.Group();
  const panFlange = mesh(casting(14.8, 27.2, 0.38, 0.4), palette.darkSteel, "oilPan");
  panFlange.rotation.x = Math.PI / 2;
  pan.add(panFlange);
  const panBody = mesh(casting(13.2, 24.6, 2.5, 0.7), palette.darkSteel, "oilPan");
  panBody.rotation.x = Math.PI / 2;
  panBody.position.y = -1.3;
  pan.add(panBody);
  const sump = mesh(casting(8.6, 11.4, 2.5, 0.8), palette.darkSteel, "oilPan");
  sump.rotation.x = Math.PI / 2;
  sump.position.set(0, -3.25, -2.4);
  pan.add(sump);
  const drain = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.7, 10), palette.brass, "oilPan");
  drain.position.set(0, -4.5, -2.4);
  pan.add(drain);
  for (let i = 0; i < 8; i += 1) {
    const fastener = bolt(palette.steel, 0.35);
    fastener.rotation.x = Math.PI;
    fastener.position.set(i % 2 === 0 ? -6.6 : 6.6, -0.15, -10.5 + Math.floor(i / 2) * 7);
    pan.add(fastener);
  }
  pan.position.set(0, -9.4, 0);
  remember(addLabeled(pan, "oilPan"), "oilPan", "block", new THREE.Vector3(0, -10, 0));

  const filter = new THREE.Group();
  const filterCan = mesh(new THREE.CylinderGeometry(2.05, 2.15, 4.5, 32), palette.darkSteel, "oilFilter");
  filter.add(filterCan);
  const filterBand = mesh(new THREE.TorusGeometry(2.12, 0.08, 8, 28), palette.steel, "oilFilter");
  filterBand.rotation.x = Math.PI / 2;
  filterBand.position.y = 1.4;
  filter.add(filterBand);
  const filterHex = mesh(new THREE.CylinderGeometry(1.55, 1.7, 0.5, 6), palette.steel, "oilFilter");
  filterHex.position.y = -2.4;
  filter.add(filterHex);
  filter.rotation.z = Math.PI / 2;
  filter.position.set(8.2, -6.8, 12.4);
  remember(addLabeled(filter, "oilFilter"), "oilFilter", "accessories", new THREE.Vector3(6, -4, 5));

  // Crankshaft
  const crank = new THREE.Group();
  const crankGroup = new THREE.Group();
  const mainZs = [14.2, 7.4, 0, -7.4, -14.2];
  mainZs.forEach((z) => {
    const journal = mesh(new THREE.CylinderGeometry(3.15, 3.15, 2.3, 28), palette.steel, "crankshaft");
    journal.rotation.x = Math.PI / 2;
    journal.position.z = z;
    crankGroup.add(journal);
  });
  const webs = [
    { z: FRONT_Z, phase: 0 },
    { z: REAR_Z, phase: Math.PI },
  ];
  webs.forEach(({ z, phase }) => {
    [-1, 1].forEach((bank) => {
      const pin = mesh(new THREE.CylinderGeometry(2.25, 2.25, 3.1, 24), palette.machined, "crankshaft");
      pin.rotation.x = Math.PI / 2;
      pin.position.set(bank * Math.cos(phase) * CRANK_R, Math.sin(phase) * CRANK_R, z + bank * 1.7);
      crankGroup.add(pin);
      const web = mesh(new THREE.BoxGeometry(2.4, 8.8, 1.35), palette.aluminumDark, "crankshaft");
      web.position.set(bank * Math.cos(phase) * CRANK_R * 0.42, Math.sin(phase) * CRANK_R * 0.42, z + bank * 1.7);
      crankGroup.add(web);
      const counter = mesh(new THREE.CylinderGeometry(3.6, 3.6, 1.15, 20, 1, false, 0, Math.PI), palette.aluminumDark, "crankshaft");
      counter.rotation.z = phase + (bank < 0 ? Math.PI : 0);
      counter.rotation.x = Math.PI / 2;
      counter.position.set(bank * -Math.cos(phase) * 1.1, -Math.sin(phase) * 1.1, z + bank * 1.7);
      crankGroup.add(counter);
    });
  });
  const nose = mesh(new THREE.CylinderGeometry(1.45, 1.55, 6.2, 20), palette.steel, "crankshaft");
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 22.0;
  crankGroup.add(nose);
  crank.add(crankGroup);
  remember(addLabeled(crank, "crankshaft"), "crankshaft", "internals", new THREE.Vector3(0, 0, 0));

  // Pistons and rods
  const reciprocating = [];
  Object.entries(CYL_LAYOUT).forEach(([id, layout]) => {
    const piston = new THREE.Group();
    const crown = mesh(new THREE.CylinderGeometry(BORE / 2 - 0.08, BORE / 2 - 0.1, 2.2, 36), palette.aluminum, "piston");
    crown.rotation.z = Math.PI / 2;
    crown.position.x = 0.7;
    piston.add(crown);
    const dish = mesh(new THREE.CylinderGeometry(BORE / 2 - 1.5, BORE / 2 - 1.2, 0.35, 28), palette.aluminumDark, "piston");
    dish.rotation.z = Math.PI / 2;
    dish.position.x = 1.7;
    piston.add(dish);
    [-0.55, -0.15, 0.28].forEach((offset, index) => {
      const ring = mesh(
        new THREE.TorusGeometry(BORE / 2 - 0.12, 0.07, 8, 36),
        index === 2 ? palette.copper : palette.darkSteel,
        "piston",
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.x = offset + 0.55;
      piston.add(ring);
    });
    const skirt = mesh(new THREE.CylinderGeometry(BORE / 2 - 0.18, BORE / 2 - 0.28, 3.1, 32), palette.aluminumDark, "piston");
    skirt.rotation.z = Math.PI / 2;
    skirt.position.x = -1.7;
    piston.add(skirt);
    const pinBoss = mesh(new THREE.CylinderGeometry(0.85, 0.85, 5.4, 14), palette.steel, "piston");
    pinBoss.rotation.x = Math.PI / 2;
    pinBoss.position.x = -1.5;
    piston.add(pinBoss);
    piston.userData.cyl = Number(id);
    piston.userData.dynamic = true;
    remember(addLabeled(piston, "piston"), "piston", "internals", new THREE.Vector3(layout.bank * 8, 0, 0));

    const rod = new THREE.Group();
    const beam = mesh(casting(ROD - 3.6, 1.15, 0.42, 0.12), palette.steel, "rod");
    rod.add(beam);
    const beamWeb = mesh(casting(ROD - 4.4, 0.38, 0.95, 0.08), palette.machined, "rod");
    rod.add(beamWeb);
    [-1, 1].forEach((side) => {
      const rodBolt = bolt(palette.darkSteel, 0.7);
      rodBolt.rotation.z = Math.PI / 2;
      rodBolt.position.set(-ROD / 2 + 0.55, side * 1.55, 0);
      rod.add(rodBolt);
    });
    const big = mesh(new THREE.TorusGeometry(2.55, 0.42, 10, 24), palette.aluminumDark, "rod");
    big.position.x = -ROD / 2 + 0.55;
    rod.add(big);
    const bigCap = mesh(new THREE.CylinderGeometry(2.7, 2.7, 1.5, 20, 1, false, Math.PI, Math.PI), palette.aluminumDark, "rod");
    bigCap.rotation.z = Math.PI / 2;
    bigCap.position.x = -ROD / 2 + 0.55;
    rod.add(bigCap);
    const small = mesh(new THREE.TorusGeometry(1.15, 0.3, 10, 20), palette.aluminumDark, "rod");
    small.position.x = ROD / 2 - 0.45;
    rod.add(small);
    rod.userData.cyl = Number(id);
    rod.userData.dynamic = true;
    remember(addLabeled(rod, "rod"), "rod", "internals", new THREE.Vector3(layout.bank * 4, -3, 0));

    reciprocating.push({ id: Number(id), layout, piston, rod });
  });

  // Heads, cams, valves, covers
  [-1, 1].forEach((bank) => {
    const headId = bank < 0 ? "headRight" : "headLeft";
    const head = new THREE.Group();
    const headCasting = mesh(casting(26.4, 12.6, 6.6, 0.85), palette.aluminum, headId);
    headCasting.rotation.y = Math.PI / 2;
    head.add(headCasting);
    const deckFace = mesh(new THREE.BoxGeometry(0.28, 12.0, 25.6), palette.machined, headId);
    deckFace.position.x = bank * -3.28;
    head.add(deckFace);
    const intakeDeck = mesh(casting(4.8, 21.2, 1.15, 0.28), palette.machined, headId);
    intakeDeck.rotation.x = Math.PI / 2;
    intakeDeck.position.set(bank * -0.2, 5.85, 0);
    head.add(intakeDeck);
    const exhaustDeck = mesh(casting(4.4, 20.8, 1.05, 0.28), palette.machined, headId);
    exhaustDeck.rotation.x = Math.PI / 2;
    exhaustDeck.position.set(bank * -0.15, -5.7, 0);
    head.add(exhaustDeck);
    ["intake", "exhaust"].forEach((kind) => {
      const tunnel = mesh(new THREE.CylinderGeometry(1.55, 1.55, 24.2, 28), palette.aluminumDark, headId);
      tunnel.rotation.x = Math.PI / 2;
      tunnel.position.set(bank * 1.7, kind === "intake" ? 3.35 : -3.15, 0);
      head.add(tunnel);
    });
    [FRONT_Z, REAR_Z].forEach((z) => {
      const chamber = mesh(new THREE.CylinderGeometry(4.3, 4.5, 0.7, 28), palette.machined, headId);
      chamber.rotation.z = Math.PI / 2;
      chamber.position.set(bank * -3.35, 0.15, z);
      head.add(chamber);
      const portIn = mesh(new THREE.CylinderGeometry(1.35, 1.55, 3.4, 14), palette.aluminumDark, headId);
      portIn.position.set(bank * -0.6, 4.2, z);
      head.add(portIn);
      const portOut = mesh(new THREE.CylinderGeometry(1.2, 1.4, 3.2, 14), palette.iron, headId);
      portOut.position.set(bank * -0.4, -4.1, z);
      head.add(portOut);
    });
    head.position.set(bank * 23.2, 0.55, 0);
    remember(addLabeled(head, headId), headId, "heads", new THREE.Vector3(bank * 12, 2, 0));

    const cover = new THREE.Group();
    const coverBody = mesh(casting(24.2, 11.8, 2.35, 0.7), palette.cover, "valveCover");
    coverBody.rotation.y = Math.PI / 2;
    cover.add(coverBody);
    const coverLip = mesh(casting(25.2, 12.6, 0.42, 0.35), palette.plastic, "valveCover");
    coverLip.rotation.y = Math.PI / 2;
    coverLip.position.x = bank * -1.15;
    cover.add(coverLip);
    const coverCap = mesh(new THREE.BoxGeometry(7.1, 0.75, 24.4), palette.cover, "valveCover");
    coverCap.position.set(bank * -4.4, 6.35, 0);
    cover.add(coverCap);
    for (let i = 0; i < 7; i += 1) {
      const rib = mesh(casting(0.28, 10.6, 0.32, 0.08), palette.plastic, "valveCover");
      rib.position.set(bank * 1.2, 0.05, -10.5 + i * 3.5);
      cover.add(rib);
    }
    [-5.6, 5.6].forEach((y) => {
      [-10.4, -5.2, 0, 5.2, 10.4].forEach((z) => {
        boss(cover, palette.plastic, 0.38, 0.42, [bank * 1.25, y, z], "x");
        const fastener = bolt(palette.steel, 0.36);
        fastener.rotation.z = bank * -Math.PI / 2;
        fastener.position.set(bank * 1.55, y, z);
        cover.add(fastener);
      });
    });
    if (bank > 0) {
      const filler = mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.7, 18), palette.plastic, "valveCover");
      filler.rotation.z = Math.PI / 2;
      filler.position.set(1.6, 3.6, -8.5);
      cover.add(filler);
      const fillerCap = mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.35, 18), palette.darkSteel, "valveCover");
      fillerCap.rotation.z = Math.PI / 2;
      fillerCap.position.set(2.05, 3.6, -8.5);
      cover.add(fillerCap);
    }
    cover.position.set(bank * 28.3, 0.7, 0);
    remember(addLabeled(cover, "valveCover"), "valveCover", "covers", new THREE.Vector3(bank * 16, 4, 0));

    ["intake", "exhaust"].forEach((kind) => {
      const cam = new THREE.Group();
      const shaft = mesh(new THREE.CylinderGeometry(1.05, 1.05, 23.2, 20), palette.steel, kind === "intake" ? "camIntake" : "camExhaust");
      shaft.rotation.x = Math.PI / 2;
      cam.add(shaft);
      [FRONT_Z, REAR_Z].forEach((z) => {
        [-1.45, 1.45].forEach((dz) => {
          const lobe = mesh(camLobe(), palette.darkSteel, kind === "intake" ? "camIntake" : "camExhaust");
          lobe.position.set(0, 0, z + dz);
          cam.add(lobe);
        });
        const journal = mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.3, 16), palette.machined, kind === "intake" ? "camIntake" : "camExhaust");
        journal.rotation.x = Math.PI / 2;
        journal.position.z = z;
        cam.add(journal);
      });
      if (kind === "intake") {
        const phaser = mesh(new THREE.CylinderGeometry(2.35, 2.35, 1.5, 24), palette.darkSteel, "avcs");
        phaser.rotation.x = Math.PI / 2;
        phaser.position.z = 12.4;
        cam.add(phaser);
        const phaserFace = mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.35, 20), palette.steel, "avcs");
        phaserFace.rotation.x = Math.PI / 2;
        phaserFace.position.z = 13.25;
        cam.add(phaserFace);
      }
      cam.position.set(bank * 26.4, kind === "intake" ? 3.5 : -3.3, 0);
      cam.userData.bank = bank;
      cam.userData.kind = kind;
      remember(addLabeled(cam, kind === "intake" ? "camIntake" : "camExhaust"), kind === "intake" ? "camIntake" : "camExhaust", "internals", new THREE.Vector3(bank * 10, kind === "intake" ? 6 : -6, 0));
      cam.userData.spin = cam;
    });

    [FRONT_Z, REAR_Z].forEach((z) => {
      [-1.45, 1.45].forEach((dz) => {
        ["intake", "exhaust"].forEach((kind) => {
          const valve = new THREE.Group();
          const stem = mesh(new THREE.CylinderGeometry(0.2, 0.2, 6.6, 10), palette.steel, kind === "intake" ? "valveIntake" : "valveExhaust");
          stem.rotation.z = Math.PI / 2;
          valve.add(stem);
          const headValve = mesh(new THREE.CylinderGeometry(kind === "intake" ? 1.55 : 1.32, 0.28, 0.42, 20), palette.steel, kind === "intake" ? "valveIntake" : "valveExhaust");
          headValve.rotation.z = Math.PI / 2;
          headValve.position.x = bank * -3.1;
          valve.add(headValve);
          const spring = mesh(helix(0.58, 2.4, 7, 0.07), palette.copper, kind === "intake" ? "valveIntake" : "valveExhaust");
          spring.rotation.z = Math.PI / 2;
          spring.position.x = bank * 1.4;
          valve.add(spring);
          const retainer = mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.22, 12), palette.darkSteel, kind === "intake" ? "valveIntake" : "valveExhaust");
          retainer.rotation.z = Math.PI / 2;
          retainer.position.x = bank * 2.6;
          valve.add(retainer);
          valve.position.set(bank * 21.2, kind === "intake" ? 2.3 : -2.1, z + dz);
          valve.userData.bank = bank;
          valve.userData.kind = kind;
          valve.userData.z = z;
          valve.userData.dynamic = true;
          remember(addLabeled(valve, kind === "intake" ? "valveIntake" : "valveExhaust"), kind === "intake" ? "valveIntake" : "valveExhaust", "internals", new THREE.Vector3(bank * 6, kind === "intake" ? 3 : -3, 0));

          const rocker = mesh(new THREE.BoxGeometry(2.6, 0.38, 0.62), palette.aluminumDark, "rocker");
          rocker.position.set(bank * 25.1, kind === "intake" ? 3.1 : -2.9, z + dz);
          remember(rocker, "rocker", "internals", new THREE.Vector3(bank * 8, kind === "intake" ? 4 : -4, 0));
        });
      });

      const plug = new THREE.Group();
      const plugBody = mesh(new THREE.CylinderGeometry(0.42, 0.5, 2.5, 12), palette.steel, "sparkPlug");
      plugBody.rotation.z = Math.PI / 2;
      plug.add(plugBody);
      const plugHex = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.4, 6), palette.darkSteel, "sparkPlug");
      plugHex.rotation.z = Math.PI / 2;
      plugHex.position.x = bank * 1.1;
      plug.add(plugHex);
      plug.position.set(bank * 20.2, 0.3, z);
      remember(addLabeled(plug, "sparkPlug"), "sparkPlug", "internals", new THREE.Vector3(bank * 5, 0, 0));

      const coil = new THREE.Group();
      const coilBody = mesh(new THREE.BoxGeometry(2.1, 3.6, 2.3), palette.plastic, "coil");
      coil.add(coilBody);
      const boot = mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.5, 12), palette.rubber, "coil");
      boot.position.y = -2.3;
      coil.add(boot);
      const connector = mesh(new THREE.BoxGeometry(1.1, 0.8, 1.4), palette.plastic, "coil");
      connector.position.set(0, 1.9, 0);
      coil.add(connector);
      coil.position.set(bank * 27.4, 7.6, z);
      remember(addLabeled(coil, "coil"), "coil", "covers", new THREE.Vector3(bank * 8, 8, 0));
    });
  });

  // Timing cover and chains
  const timing = new THREE.Group();
  const coverShape = new THREE.Shape();
  coverShape.moveTo(-14.2, -8.6);
  coverShape.lineTo(14.2, -8.6);
  coverShape.quadraticCurveTo(16.2, -8.4, 16.4, -5.6);
  coverShape.lineTo(16.6, 4.8);
  coverShape.quadraticCurveTo(16.2, 8.4, 12.6, 9.4);
  coverShape.lineTo(-12.6, 9.4);
  coverShape.quadraticCurveTo(-16.2, 8.4, -16.6, 4.8);
  coverShape.lineTo(-16.4, -5.6);
  coverShape.quadraticCurveTo(-16.2, -8.4, -14.2, -8.6);
  const coverPlate = mesh(
    new THREE.ExtrudeGeometry(coverShape, { depth: 1.55, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.2, bevelSegments: 3, curveSegments: 12 }),
    palette.aluminum,
    "timingCover",
  );
  coverPlate.position.z = -0.85;
  timing.add(coverPlate);
  const coverBoss = mesh(new THREE.CylinderGeometry(4.05, 4.35, 1.25, 48), palette.aluminumDark, "timingCover");
  coverBoss.rotation.x = Math.PI / 2;
  coverBoss.position.z = 1.2;
  timing.add(coverBoss);
  const seal = mesh(new THREE.TorusGeometry(2.15, 0.18, 10, 32), palette.rubber, "timingCover");
  seal.position.z = 1.85;
  timing.add(seal);
  [-1, 1].forEach((bank) => {
    const camBoss = mesh(new THREE.CylinderGeometry(2.85, 3.05, 0.95, 32), palette.aluminumDark, "timingCover");
    camBoss.rotation.x = Math.PI / 2;
    camBoss.position.set(bank * 10.8, 3.55, 1.15);
    timing.add(camBoss);
    const rib = mesh(casting(0.42, 8.4, 0.32, 0.1), palette.aluminumDark, "timingCover");
    rib.position.set(bank * 6.6, 0.2, 0.95);
    timing.add(rib);
    const rib2 = mesh(casting(7.4, 0.38, 0.28, 0.08), palette.aluminumDark, "timingCover");
    rib2.position.set(bank * 8.2, -2.4, 0.92);
    timing.add(rib2);
  });
  [
    [-13.2, -7.1],
    [13.2, -7.1],
    [-15.1, -2.2],
    [15.1, -2.2],
    [-15.2, 3.4],
    [15.2, 3.4],
    [-12.4, 8.0],
    [12.4, 8.0],
    [-5.4, -7.4],
    [5.4, -7.4],
    [-6.2, 8.2],
    [6.2, 8.2],
    [0, -7.6],
    [0, 8.4],
  ].forEach(([x, y]) => {
    boss(timing, palette.aluminumDark, 0.48, 0.42, [x, y, 0.85], "z");
    const fastener = bolt(palette.steel, 0.34);
    fastener.rotation.x = Math.PI / 2;
    fastener.position.set(x, y, 1.15);
    timing.add(fastener);
  });
  timing.position.set(0, 0.3, 21.0);
  remember(addLabeled(timing, "timingCover"), "timingCover", "timing", new THREE.Vector3(0, 0, 10));

  [-1, 1].forEach((bank) => {
    const chain = mesh(new THREE.TorusGeometry(6.6, 0.22, 8, 36, Math.PI * 1.2), palette.darkSteel, "chain");
    chain.position.set(bank * 8.6, 1.3, 19.4);
    remember(chain, "chain", "timing", new THREE.Vector3(bank * 4, 2, 8));
    const sprocket = mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.45, 22), palette.steel, "chain");
    sprocket.rotation.x = Math.PI / 2;
    sprocket.position.set(bank * 11.1, 3.6, 19.7);
    remember(sprocket, "chain", "timing", new THREE.Vector3(bank * 4, 3, 8));
  });

  const balancer = new THREE.Group();
  const damperMesh = mesh(damper(), palette.darkSteel, "balancer");
  damperMesh.rotation.x = Math.PI / 2;
  balancer.add(damperMesh);
  const hubBolt = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.35, 6), palette.steel, "balancer");
  hubBolt.rotation.x = Math.PI / 2;
  hubBolt.position.z = 1.05;
  balancer.add(hubBolt);
  balancer.position.set(0, 0, 24.0);
  remember(addLabeled(balancer, "balancer"), "balancer", "accessories", new THREE.Vector3(0, 0, 12));

  const idler = mesh(pulley(1.85, 0.95, 5), palette.steel, "balancer");
  idler.rotation.x = Math.PI / 2;
  idler.position.set(-6.2, 2.6, 25.1);
  remember(idler, "balancer", "accessories", new THREE.Vector3(-3, 2, 8));
  const tensioner = mesh(pulley(1.7, 0.95, 5), palette.darkSteel, "balancer");
  tensioner.rotation.x = Math.PI / 2;
  tensioner.position.set(-10.4, 4.5, 25.1);
  remember(tensioner, "balancer", "accessories", new THREE.Vector3(-4, 3, 8));

  const belt = new THREE.Group();
  const beltCurve = new THREE.CatmullRomCurve3(
    [
      [0.0, 5.45, 25.25],
      [-2.1, 5.05, 25.25],
      [-3.7, 3.85, 25.25],
      [-7.4, 6.4, 25.25],
      [-12.2, 8.8, 25.25],
      [-14.2, 9.35, 25.25],
      [-16.55, 7.0, 25.25],
      [-14.2, 4.65, 25.25],
      [-12.3, 5.9, 25.25],
      [-10.4, 6.35, 25.25],
      [-8.55, 4.7, 25.25],
      [-6.2, 4.6, 25.25],
      [-4.15, 2.6, 25.25],
      [-6.2, 0.6, 25.25],
      [-8.3, -0.9, 25.25],
      [-10.6, -3.6, 25.25],
      [-8.0, -6.2, 25.25],
      [-4.6, -5.5, 25.25],
      [-3.55, -3.7, 25.25],
      [0.0, -5.15, 25.25],
      [3.55, -3.7, 25.25],
      [8.2, -6.6, 25.25],
      [12.3, -6.9, 25.25],
      [14.4, -6.85, 25.25],
      [17.25, -4.0, 25.25],
      [14.4, -1.15, 25.25],
      [9.2, -0.2, 25.25],
      [5.15, 0.4, 25.25],
      [3.7, 3.85, 25.25],
      [2.1, 5.05, 25.25],
    ].map((point) => new THREE.Vector3(...point)),
    true,
    "centripetal",
  );
  belt.add(mesh(beltRibbon(beltCurve, 0.72, 0.16), palette.rubber, "balancer"));
  remember(addLabeled(belt, "balancer"), "balancer", "accessories", new THREE.Vector3(0, 0, 8));

  // Intake manifold, throttle, and both air cleaners
  const intake = new THREE.Group();
  const plenum = mesh(casting(13.2, 15.6, 4.6, 1.8), palette.resin, "intakeManifold");
  plenum.rotation.x = Math.PI / 2;
  plenum.position.y = 1.7;
  intake.add(plenum);
  const plenumCap = mesh(casting(10.4, 12.6, 1.35, 0.7), palette.plastic, "intakeManifold");
  plenumCap.rotation.x = Math.PI / 2;
  plenumCap.position.y = 4.15;
  intake.add(plenumCap);
  const plenumNose = mesh(new THREE.CylinderGeometry(2.7, 3.1, 3.4, 28), palette.resin, "intakeManifold");
  plenumNose.rotation.x = Math.PI / 2;
  plenumNose.position.set(0, 1.5, 8.4);
  intake.add(plenumNose);
  for (let i = 0; i < 5; i += 1) {
    const rib = mesh(casting(12.4, 0.22, 0.28, 0.06), palette.plastic, "intakeManifold");
    rib.position.set(0, 4.45, -5.2 + i * 2.6);
    intake.add(rib);
  }
  [-1, 1].forEach((bank) => {
    [FRONT_Z, REAR_Z].forEach((z) => {
      intake.add(
        tube(
          [
            [bank * 4.8, 2.8, z * 0.28],
            [bank * 8.2, 4.6, z * 0.62],
            [bank * 12.4, 3.4, z],
            [bank * 16.2, 1.4, z],
          ],
          1.55,
          palette.resin,
          "intakeManifold",
          22,
        ),
      );
      const runnerFlange = mesh(casting(0.35, 3.4, 3.6, 0.3), palette.plastic, "intakeManifold");
      runnerFlange.position.set(bank * 16.1, 1.1, z);
      intake.add(runnerFlange);
      const tgv = mesh(new THREE.CylinderGeometry(1.75, 1.75, 1.15, 16), palette.darkSteel, "tgv");
      tgv.rotation.z = Math.PI / 2;
      tgv.position.set(bank * 15.4, 3.1, z);
      intake.add(tgv);
      const injector = mesh(new THREE.CylinderGeometry(0.42, 0.5, 2.4, 12), palette.plastic, "injector");
      injector.position.set(bank * 14.2, 5.4, z);
      intake.add(injector);
    });
    const rail = mesh(new THREE.CylinderGeometry(0.55, 0.55, 18.4, 12), palette.aluminum, "fuelRail");
    rail.rotation.x = Math.PI / 2;
    rail.position.set(bank * 14.6, 6.6, 0);
    intake.add(rail);
  });
  intake.position.set(0, 8.8, -0.6);
  remember(addLabeled(intake, "intakeManifold"), "intakeManifold", "intake", new THREE.Vector3(0, 12, 0));

  const throttle = new THREE.Group();
  const throttleBody = mesh(new THREE.CylinderGeometry(3.38, 3.48, 4.1, 40), palette.aluminum, "throttle");
  throttleBody.rotation.x = Math.PI / 2;
  throttle.add(throttleBody);
  const throttleBore = mesh(new THREE.CylinderGeometry(2.82, 2.82, 4.25, 36, 1, true), palette.machined, "throttle");
  throttleBore.rotation.x = Math.PI / 2;
  throttle.add(throttleBore);
  const throttleFlange = mesh(new THREE.CylinderGeometry(4.05, 4.05, 0.32, 36), palette.machined, "throttle");
  throttleFlange.rotation.x = Math.PI / 2;
  throttleFlange.position.z = -2.15;
  throttle.add(throttleFlange);
  const throttleMotor = mesh(casting(2.3, 2.5, 2.4, 0.3), palette.plastic, "throttle");
  throttleMotor.position.set(5.45, 0.15, 0.2);
  throttle.add(throttleMotor);
  const throttleConnector = mesh(casting(1.1, 0.8, 1.3, 0.12), palette.plastic, "throttle");
  throttleConnector.position.set(5.45, 1.6, 0.2);
  throttle.add(throttleConnector);
  const throttleSnout = mesh(new THREE.CylinderGeometry(3.28, 3.36, 1.7, 36), palette.aluminum, "throttle");
  throttleSnout.rotation.x = Math.PI / 2;
  throttleSnout.position.z = 2.55;
  throttle.add(throttleSnout);
  const snoutBead = mesh(new THREE.TorusGeometry(3.4, 0.08, 8, 28), palette.machined, "throttle");
  snoutBead.position.z = 3.15;
  throttle.add(snoutBead);
  throttle.position.set(0, 11.4, 9.6);
  remember(addLabeled(throttle, "throttle"), "throttle", "intake", new THREE.Vector3(0, 6, 8));

  const stock = new THREE.Group();
  const box = mesh(new THREE.BoxGeometry(12.2, 7.6, 13.6), palette.plastic, "stockAirbox");
  stock.add(box);
  const lid = mesh(new THREE.BoxGeometry(12.6, 0.7, 14), palette.cover, "stockAirbox");
  lid.position.y = 4.05;
  stock.add(lid);
  const snorkel = tube(
    [
      [0, 0.2, 6.4],
      [0.4, -0.4, 10.2],
      [-1.2, -1.2, 13.4],
    ],
    3.28,
    palette.rubber,
    "stockAirbox",
    22,
  );
  stock.add(snorkel);
  stock.position.set(-10.2, 12.6, 17.6);
  remember(addLabeled(stock, "stockAirbox"), "stockAirbox", "intake", new THREE.Vector3(-8, 8, 10));

  const aem = new THREE.Group();
  const inch = 2.54;
  const tubeRadius = (2.75 * inch) / 2;
  const tubeWall = 0.16;
  const shieldX = -38.6;
  const shieldZ = 17.4;
  const shieldY = 12.4;
  const throttleY = 11.4;
  const filterBaseR = (6.25 * inch) / 2;
  const filterTopR = (5.25 * inch) / 2;
  const filterH = 7 * inch;
  const flangeLen = 1.25 * inch;

  const shieldTop = new THREE.Shape();
  shieldTop.moveTo(-12.6, -8.8);
  shieldTop.lineTo(7.4, -10.4);
  shieldTop.lineTo(12.8, -6.2);
  shieldTop.lineTo(13.2, 6.6);
  shieldTop.lineTo(8.6, 10.6);
  shieldTop.lineTo(-8.8, 10.2);
  shieldTop.lineTo(-13.0, 5.8);
  shieldTop.closePath();
  const shieldHole = new THREE.Path();
  shieldHole.absarc(0, 0, 3.82, 0, Math.PI * 2, true);
  shieldTop.holes.push(shieldHole);
  const shieldDeck = mesh(
    new THREE.ExtrudeGeometry(shieldTop, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
      curveSegments: 28,
    }),
    palette.shield,
    "aemIntake",
  );
  shieldDeck.rotation.x = -Math.PI / 2;
  shieldDeck.position.set(shieldX, shieldY, shieldZ);
  aem.add(shieldDeck);

  const skirtH = 5.15;
  const skirtOuter = new THREE.Shape();
  skirtOuter.moveTo(-12.45, -8.65);
  skirtOuter.lineTo(7.25, -10.22);
  skirtOuter.lineTo(12.62, -6.05);
  skirtOuter.lineTo(13.02, 6.45);
  skirtOuter.lineTo(8.45, 10.42);
  skirtOuter.lineTo(-8.65, 10.02);
  skirtOuter.lineTo(-12.82, 5.65);
  skirtOuter.closePath();
  const skirtInner = new THREE.Path();
  skirtInner.moveTo(-12.22, -8.48);
  skirtInner.lineTo(-12.58, 5.5);
  skirtInner.lineTo(-8.5, 9.8);
  skirtInner.lineTo(8.28, 10.18);
  skirtInner.lineTo(12.78, 6.3);
  skirtInner.lineTo(12.4, -5.9);
  skirtInner.lineTo(7.1, -9.98);
  skirtInner.closePath();
  skirtOuter.holes.push(skirtInner);
  const skirt = mesh(
    new THREE.ExtrudeGeometry(skirtOuter, { depth: skirtH, bevelEnabled: false, curveSegments: 8 }),
    palette.shield,
    "aemIntake",
  );
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.set(shieldX, shieldY - skirtH, shieldZ);
  aem.add(skirt);
  const hemShape = new THREE.Shape();
  hemShape.moveTo(-12.62, -8.82);
  hemShape.lineTo(7.4, -10.4);
  hemShape.lineTo(12.82, -6.2);
  hemShape.lineTo(13.22, 6.6);
  hemShape.lineTo(8.6, 10.58);
  hemShape.lineTo(-8.8, 10.18);
  hemShape.lineTo(-13.0, 5.78);
  hemShape.closePath();
  const hemHole = new THREE.Path();
  hemHole.moveTo(-12.28, -8.5);
  hemHole.lineTo(-12.64, 5.48);
  hemHole.lineTo(-8.52, 9.82);
  hemHole.lineTo(8.3, 10.2);
  hemHole.lineTo(12.84, 6.28);
  hemHole.lineTo(12.46, -5.92);
  hemHole.lineTo(7.12, -10.02);
  hemHole.closePath();
  hemShape.holes.push(hemHole);
  const hem = mesh(
    new THREE.ExtrudeGeometry(hemShape, { depth: 0.22, bevelEnabled: false }),
    palette.shield,
    "aemIntake",
  );
  hem.rotation.x = -Math.PI / 2;
  hem.position.set(shieldX, shieldY - skirtH - 0.16, shieldZ);
  aem.add(hem);
  [
    [-7.4, -2.2, 0.4],
    [4.8, 3.6, -0.2],
  ].forEach(([dx, dz, yaw]) => {
    const rib = mesh(new THREE.BoxGeometry(11.5, 0.08, 0.34), palette.shield, "aemIntake");
    rib.position.set(shieldX + dx, shieldY + 0.2, shieldZ + dz);
    rib.rotation.y = yaw;
    aem.add(rib);
  });

  [
    [shieldX - 14.4, shieldY - 0.02, shieldZ - 4.6, 0.2],
    [shieldX - 14.1, shieldY - 0.02, shieldZ + 5.6, -0.15],
    [shieldX + 8.4, shieldY - 0.04, shieldZ + 11.5, 0.35],
    [shieldX + 13.6, shieldY - 0.04, shieldZ - 7.4, -0.4],
  ].forEach(([x, y, z, yaw]) => {
    const foot = mesh(casting(2.4, 0.14, 1.55, 0.12), palette.shield, "aemIntake");
    foot.position.set(x, y, z);
    foot.rotation.y = yaw;
    aem.add(foot);
    const eye = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), palette.darkSteel, "aemIntake");
    eye.position.set(x, y + 0.08, z);
    aem.add(eye);
    const boltHead = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 6), palette.steel, "aemIntake");
    boltHead.position.set(x, y + 0.18, z);
    aem.add(boltHead);
  });

  const edgeTrim = mesh(new THREE.TorusGeometry(3.78, 0.28, 14, 48), palette.rubber, "aemIntake");
  edgeTrim.rotation.x = Math.PI / 2;
  edgeTrim.position.set(shieldX, shieldY + 0.18, shieldZ);
  aem.add(edgeTrim);
  const trimLip = mesh(new THREE.TorusGeometry(3.52, 0.08, 10, 40), palette.rubber, "aemIntake");
  trimLip.rotation.x = Math.PI / 2;
  trimLip.position.set(shieldX, shieldY + 0.4, shieldZ);
  aem.add(trimLip);

  const filterY = shieldY - flangeLen - filterH / 2 - 0.15;
  const dryflow = pleatedFilter(filterBaseR, filterTopR, filterH, 64, palette.filter, "aemIntake");
  dryflow.position.set(shieldX, filterY, shieldZ);
  aem.add(dryflow);
  const filterFlange = mesh(new THREE.CylinderGeometry(3.58, 3.82, flangeLen, 40, 1, true), palette.rubber, "aemIntake");
  filterFlange.position.set(shieldX, shieldY - flangeLen / 2 - 0.08, shieldZ);
  aem.add(filterFlange);
  const flangeLip = mesh(new THREE.TorusGeometry(3.78, 0.16, 10, 36), palette.rubber, "aemIntake");
  flangeLip.rotation.x = Math.PI / 2;
  flangeLip.position.set(shieldX, shieldY - flangeLen - 0.02, shieldZ);
  aem.add(flangeLip);
  const filterCap = mesh(new THREE.CylinderGeometry(filterTopR + 0.12, filterTopR + 0.34, 0.72, 48), palette.rubber, "aemIntake");
  filterCap.position.set(shieldX, filterY - filterH / 2 - 0.08, shieldZ);
  aem.add(filterCap);
  const capBoss = mesh(new THREE.CylinderGeometry(2.05, 2.2, 0.18, 32), palette.rubber, "aemIntake");
  capBoss.position.set(shieldX, filterY - filterH / 2 + 0.28, shieldZ);
  aem.add(capBoss);

  const bendR = 6.4;
  const joinZ = 13.25;
  const intakeCurve = [
    [shieldX, shieldY - flangeLen - 1.1, shieldZ],
    [shieldX, shieldY + 1.8, shieldZ],
    [shieldX, shieldY + 5.6, shieldZ],
    [shieldX, shieldY + 8.4, shieldZ],
    [shieldX + 0.35, shieldY + 10.5, shieldZ + 0.12],
    [shieldX + 1.55, shieldY + 12.15, shieldZ + 0.35],
    [shieldX + 3.45, shieldY + 13.15, shieldZ + 0.7],
    [shieldX + 5.85, shieldY + 13.55, shieldZ + 1.15],
    [shieldX + 8.6, shieldY + 13.45, shieldZ + 1.55],
    [-22.4, 25.6, 19.2],
    [-15.2, 25.2, 18.4],
    [-8.6, 24.4, 17.6],
    [-3.6, 23.2, 18.2],
    [0, 21.6, joinZ + bendR],
    [0, throttleY + bendR + 1.5, joinZ + bendR],
  ];
  for (let i = 0; i <= 8; i += 1) {
    const t = (Math.PI / 2) * (1 - i / 8);
    intakeCurve.push([
      0,
      throttleY + bendR * Math.sin(t),
      joinZ + bendR * (1 - Math.cos(t)),
    ]);
  }
  intakeCurve.push([0, throttleY, joinZ - 1.05]);
  aem.add(hollowPipe(intakeCurve, tubeRadius, palette.gunmetal, "aemIntake", tubeWall));

  const inletBead = mesh(new THREE.TorusGeometry(tubeRadius + 0.05, 0.08, 10, 36), palette.gunmetal, "aemIntake");
  inletBead.position.set(0, throttleY, 13.55);
  aem.add(inletBead);
  const filterBead = mesh(new THREE.TorusGeometry(tubeRadius + 0.05, 0.08, 10, 36), palette.gunmetal, "aemIntake");
  filterBead.rotation.x = Math.PI / 2;
  filterBead.position.set(shieldX, shieldY - flangeLen + 0.15, shieldZ);
  aem.add(filterBead);

  const couplerLen = 2.5 * inch;
  const coupler = mesh(
    lathe(
      [
        [3.58, -couplerLen / 2],
        [3.58, -couplerLen / 2 + 0.35],
        [3.92, -couplerLen / 2 + 0.85],
        [3.7, -0.7],
        [4.18, -0.28],
        [4.18, 0.28],
        [3.7, 0.7],
        [3.92, couplerLen / 2 - 0.85],
        [3.58, couplerLen / 2 - 0.35],
        [3.58, couplerLen / 2],
        [3.86, couplerLen / 2],
        [3.86, couplerLen / 2 - 0.35],
        [4.16, couplerLen / 2 - 0.85],
        [3.98, 0.7],
        [4.46, 0.28],
        [4.46, -0.28],
        [3.98, -0.7],
        [4.16, -couplerLen / 2 + 0.85],
        [3.86, -couplerLen / 2 + 0.35],
        [3.86, -couplerLen / 2],
        [3.58, -couplerLen / 2],
      ],
      56,
    ),
    palette.silicone,
    "aemIntake",
  );
  coupler.rotation.x = Math.PI / 2;
  coupler.position.set(0, throttleY, 13.35);
  aem.add(coupler);

  function wormClamp(radius, position, axis) {
    const group = new THREE.Group();
    const band = mesh(new THREE.TorusGeometry(radius, 0.11, 10, 42), palette.steel, "aemIntake");
    const housing = mesh(casting(1.05, 0.52, 0.72, 0.08), palette.steel, "aemIntake");
    housing.position.set(radius + 0.28, 0.06, 0);
    const screw = mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.15, 12), palette.steel, "aemIntake");
    screw.rotation.z = Math.PI / 2;
    screw.position.set(radius + 0.28, 0.3, 0);
    const screwHead = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 6), palette.steel, "aemIntake");
    screwHead.rotation.z = Math.PI / 2;
    screwHead.position.set(radius + 0.28, 0.3, 0.58);
    const slot = mesh(new THREE.BoxGeometry(0.04, 0.2, 0.05), palette.darkSteel, "aemIntake");
    slot.position.set(radius + 0.28, 0.3, 0.68);
    group.add(band, housing, screw, screwHead, slot);
    if (axis === "x") group.rotation.y = Math.PI / 2;
    if (axis === "y") group.rotation.x = Math.PI / 2;
    group.position.set(...position);
    aem.add(group);
  }
  wormClamp(3.92, [shieldX, shieldY - flangeLen + 0.55, shieldZ], "y");
  wormClamp(4.18, [0, throttleY, 11.25], "z");
  wormClamp(4.18, [0, throttleY, 15.45], "z");

  const mountStud = mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.2, 18), palette.rubber, "aemIntake");
  mountStud.position.set(shieldX + 4.1, shieldY + 0.7, shieldZ - 3.6);
  aem.add(mountStud);
  const mountWasher = mesh(new THREE.CylinderGeometry(1.27, 1.27, 0.08, 22), palette.steel, "aemIntake");
  mountWasher.position.set(shieldX + 4.1, shieldY + 0.16, shieldZ - 3.6);
  aem.add(mountWasher);
  const mountBracket = mesh(casting(2.8, 0.12, 1.15, 0.08), palette.gunmetal, "aemIntake");
  mountBracket.position.set(shieldX + 2.35, shieldY + 2.15, shieldZ - 2.15);
  mountBracket.rotation.z = -0.62;
  mountBracket.rotation.y = 0.42;
  aem.add(mountBracket);
  const mountBolt = bolt(palette.steel, 0.42);
  mountBolt.position.set(shieldX + 4.1, shieldY + 1.38, shieldZ - 3.6);
  aem.add(mountBolt);
  const mountNut = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 6), palette.steel, "aemIntake");
  mountNut.position.set(shieldX + 4.1, shieldY + 1.64, shieldZ - 3.6);
  aem.add(mountNut);

  const mafY = shieldY + 5.35;
  const mafZ = shieldZ + tubeRadius;
  const mafPad = mesh(casting(2.7, 2.35, 0.22, 0.08), palette.gunmetal, "maf");
  mafPad.position.set(shieldX, mafY, mafZ + 0.02);
  aem.add(mafPad);
  const mafBody = mesh(casting(2.35, 2.05, 1.55, 0.1), palette.plastic, "maf");
  mafBody.position.set(shieldX, mafY, mafZ + 1.05);
  aem.add(mafBody);
  const mafFace = mesh(casting(1.85, 1.55, 0.16, 0.04), palette.darkSteel, "maf");
  mafFace.position.set(shieldX, mafY, mafZ + 1.85);
  aem.add(mafFace);
  const mafProbe = mesh(new THREE.CylinderGeometry(0.34, 0.42, 1.85, 16), palette.plastic, "maf");
  mafProbe.rotation.x = Math.PI / 2;
  mafProbe.position.set(shieldX, mafY, mafZ - 0.35);
  aem.add(mafProbe);
  [-0.92, 0.92].forEach((offset) => {
    const ear = mesh(casting(0.55, 0.12, 0.7, 0.04), palette.plastic, "maf");
    ear.position.set(shieldX + offset, mafY, mafZ + 0.55);
    aem.add(ear);
    const screw = bolt(palette.steel, 0.28);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(shieldX + offset, mafY, mafZ + 0.42);
    aem.add(screw);
  });
  const mafPlug = mesh(casting(1.05, 1.35, 1.15, 0.08), palette.plastic, "maf");
  mafPlug.position.set(shieldX, mafY + 1.75, mafZ + 1.05);
  aem.add(mafPlug);
  const mafLatch = mesh(casting(0.78, 0.48, 0.32, 0.04), palette.plastic, "maf");
  mafLatch.position.set(shieldX, mafY + 2.45, mafZ + 1.05);
  aem.add(mafLatch);
  aem.add(
    tube(
      [
        [shieldX, mafY + 2.65, mafZ + 1.05],
        [shieldX + 1.1, mafY + 3.5, mafZ + 2.2],
        [shieldX + 3.2, shieldY + 9.4, shieldZ + 3.4],
        [shieldX + 5.4, shieldY + 8.4, shieldZ + 1.6],
      ],
      0.16,
      palette.rubber,
      "maf",
      28,
    ),
  );

  const breatherAt = [-15.2, 25.1, 18.2];
  const breatherBoss = mesh(new THREE.CylinderGeometry(0.46, 0.54, 1.05, 18), palette.gunmetal, "aemIntake");
  breatherBoss.position.set(breatherAt[0], breatherAt[1] + tubeRadius + 0.15, breatherAt[2]);
  aem.add(breatherBoss);
  const breatherUnion = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.7, 14), palette.plastic, "aemIntake");
  breatherUnion.position.set(breatherAt[0], breatherAt[1] + tubeRadius + 0.85, breatherAt[2]);
  aem.add(breatherUnion);
  const springClamp = mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 18), palette.steel, "aemIntake");
  springClamp.rotation.x = Math.PI / 2;
  springClamp.position.set(breatherAt[0], breatherAt[1] + tubeRadius + 0.62, breatherAt[2]);
  aem.add(springClamp);
  aem.add(
    tube(
      [
        [breatherAt[0], breatherAt[1] + tubeRadius + 1.15, breatherAt[2]],
        [breatherAt[0] + 2.4, breatherAt[1] + 2.2, breatherAt[2] - 2.2],
        [-10.6, 18.4, 10.6],
        [-6.2, 14.6, 6.4],
        [-1.8, 12.6, 3.2],
        [2.4, 11.4, 1.2],
      ],
      0.64,
      palette.hose,
      "aemIntake",
      40,
    ),
  );

  remember(addLabeled(aem, "aemIntake"), "aemIntake", "intake", new THREE.Vector3(-8, 8, 10));

  const stockMaf = mesh(new THREE.BoxGeometry(2.2, 1.5, 1.6), palette.plastic, "maf");
  stockMaf.position.set(-6.2, 12.3, 14.2);
  remember(stockMaf, "maf", "intake", new THREE.Vector3(-4, 6, 6));

  // Exhaust headers and catalysts
  [-1, 1].forEach((bank) => {
    const manifold = new THREE.Group();
    [FRONT_Z, REAR_Z].forEach((z) => {
      manifold.add(
        tube(
          [
            [bank * 1.2, 0.4, z],
            [bank * 4.6, -1.6, z],
            [bank * 7.2, -4.4, z * 0.55],
            [bank * 8.1, -5.6, 0],
          ],
          1.25,
          palette.iron,
          "exhaustManifold",
          20,
        ),
      );
    });
    const collector = mesh(new THREE.CylinderGeometry(2.15, 2.35, 4.2, 16), palette.iron, "exhaustManifold");
    collector.rotation.x = Math.PI / 2;
    collector.position.set(bank * 8.2, -6.2, -1.2);
    manifold.add(collector);
    manifold.position.set(bank * 20.2, -3.2, 0);
    remember(addLabeled(manifold, "exhaustManifold"), "exhaustManifold", "exhaust", new THREE.Vector3(bank * 8, -8, 0));

    const cat = new THREE.Group();
    const catBody = mesh(new THREE.CylinderGeometry(3.15, 3.15, 8.2, 20), palette.aluminumDark, "catalyst");
    catBody.rotation.x = Math.PI / 2;
    cat.add(catBody);
    const catIn = mesh(new THREE.CylinderGeometry(1.7, 2.3, 1.6, 16), palette.iron, "catalyst");
    catIn.rotation.x = Math.PI / 2;
    catIn.position.z = 4.7;
    cat.add(catIn);
    cat.position.set(bank * 16.4, -12.2, -8.2);
    remember(addLabeled(cat, "catalyst"), "catalyst", "exhaust", new THREE.Vector3(bank * 6, -8, -6));
  });

  const egr = new THREE.Group();
  const cooler = mesh(new THREE.CylinderGeometry(1.5, 1.5, 8.4, 16), palette.coolant, "egr");
  cooler.rotation.x = Math.PI / 2;
  egr.add(cooler);
  egr.add(
    tube(
      [
        [0, 1.6, 3.4],
        [-2.2, 2.4, 1],
        [-4.5, 1.2, -2],
      ],
      0.62,
      palette.steel,
      "egr",
      14,
    ),
  );
  egr.position.set(17.6, 6.2, -4.2);
  remember(addLabeled(egr, "egr"), "egr", "exhaust", new THREE.Vector3(10, 6, -4));

  // Cooling, hoses, and belt-driven accessories
  const pump = new THREE.Group();
  const pumpBody = mesh(new THREE.CylinderGeometry(3.15, 3.55, 2.4, 36), palette.aluminum, "waterPump");
  pumpBody.rotation.x = Math.PI / 2;
  pump.add(pumpBody);
  const pumpFlange = mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.32, 32), palette.aluminumDark, "waterPump");
  pumpFlange.rotation.x = Math.PI / 2;
  pumpFlange.position.z = -1.15;
  pump.add(pumpFlange);
  const pumpPulley = mesh(pulley(2.45, 1.05, 6), palette.darkSteel, "waterPump");
  pumpPulley.rotation.x = Math.PI / 2;
  pumpPulley.position.z = 1.65;
  pump.add(pumpPulley);
  pump.position.set(-8.0, -3.6, 23.1);
  remember(addLabeled(pump, "waterPump"), "waterPump", "accessories", new THREE.Vector3(-6, -2, 8));

  const thermostat = mesh(new THREE.BoxGeometry(4.4, 3.1, 4.1), palette.aluminumDark, "thermostat");
  thermostat.position.set(0.2, -11.4, 8.2);
  remember(thermostat, "thermostat", "accessories", new THREE.Vector3(0, -8, 4));

  const upperHose = tube(
    [
      [-4.2, -3.2, 19.6],
      [-8.5, 1.5, 14],
      [-10.2, 6.5, 8],
      [-8.4, 8.2, 2],
    ],
    1.15,
    palette.hose,
    "waterPump",
    18,
  );
  remember(upperHose, "waterPump", "accessories", new THREE.Vector3(-4, 2, 4));
  const lowerHose = tube(
    [
      [5.5, -10.6, 8],
      [9.5, -9.2, 4],
      [12.2, -6.4, -2],
    ],
    0.95,
    palette.hose,
    "thermostat",
    16,
  );
  remember(lowerHose, "thermostat", "accessories", new THREE.Vector3(4, -4, 0));

  const alternator = new THREE.Group();
  const altBody = mesh(new THREE.CylinderGeometry(3.35, 3.45, 5.8, 40), palette.aluminum, "alternator");
  altBody.rotation.x = Math.PI / 2;
  alternator.add(altBody);
  const altRear = mesh(new THREE.CylinderGeometry(2.7, 3.2, 1.3, 32), palette.aluminumDark, "alternator");
  altRear.rotation.x = Math.PI / 2;
  altRear.position.z = -3.2;
  alternator.add(altRear);
  for (let i = 0; i < 16; i += 1) {
    const fin = mesh(new THREE.BoxGeometry(0.16, 0.62, 4.6), palette.aluminumDark, "alternator");
    const angle = (i / 16) * Math.PI * 2;
    fin.position.set(Math.cos(angle) * 3.15, Math.sin(angle) * 3.15, 0);
    fin.rotation.z = angle;
    alternator.add(fin);
  }
  const altPulley = mesh(pulley(2.2, 1.15, 6), palette.darkSteel, "alternator");
  altPulley.rotation.x = Math.PI / 2;
  altPulley.position.z = 3.35;
  alternator.add(altPulley);
  const altPlug = mesh(casting(1.3, 0.9, 1.5, 0.12), palette.plastic, "alternator");
  altPlug.position.set(0, 3.5, -2.4);
  alternator.add(altPlug);
  alternator.position.set(-14.2, 7.0, 21.6);
  remember(addLabeled(alternator, "alternator"), "alternator", "accessories", new THREE.Vector3(-10, 6, 6));

  const compressor = new THREE.Group();
  const compBody = mesh(new THREE.CylinderGeometry(3.45, 3.65, 6.6, 40), palette.aluminum, "compressor");
  compBody.rotation.x = Math.PI / 2;
  compressor.add(compBody);
  const compRear = mesh(casting(4.2, 3.4, 1.6, 0.4), palette.aluminumDark, "compressor");
  compRear.position.z = -3.6;
  compressor.add(compRear);
  const clutch = mesh(pulley(2.7, 1.2, 6), palette.darkSteel, "compressor");
  clutch.rotation.x = Math.PI / 2;
  clutch.position.z = 3.7;
  compressor.add(clutch);
  const clutchFace = mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.28, 28), palette.steel, "compressor");
  clutchFace.rotation.x = Math.PI / 2;
  clutchFace.position.z = 4.4;
  compressor.add(clutchFace);
  compressor.position.set(14.4, -4.0, 21.3);
  remember(addLabeled(compressor, "compressor"), "compressor", "accessories", new THREE.Vector3(10, -4, 6));

  const pcv = tube(
    [
      [8.5, 7.2, -6],
      [3, 9.4, -8.5],
      [-4, 9.1, -7.2],
      [-9, 7.4, -4],
    ],
    0.42,
    palette.rubber,
    "pcv",
    18,
  );
  remember(pcv, "pcv", "covers", new THREE.Vector3(0, 6, -4));

  [-1, 1].forEach((bank) => {
    const mount = new THREE.Group();
    const bracket = mesh(new THREE.BoxGeometry(3.4, 1.3, 4.4), palette.aluminumDark, "mount");
    mount.add(bracket);
    const bushing = mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.2, 14), palette.rubber, "mount");
    bushing.position.y = -1.3;
    mount.add(bushing);
    mount.position.set(bank * 12.2, -8.6, 1.5);
    remember(addLabeled(mount, "mount"), "mount", "block", new THREE.Vector3(bank * 6, -4, 0));
  });

  // Cylinder markers
  const markers = [];
  CYLINDERS.forEach((cyl) => {
    const layout = CYL_LAYOUT[cyl.id];
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#d7c39a";
    ctx.font = "700 78px IBM Plex Sans, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(cyl.id), 64, 70);
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
    sprite.scale.set(2.6, 2.6, 1);
    sprite.position.set(layout.bank * 31.4, 9.4, layout.z);
    sprite.userData.cyl = cyl.id;
    sprite.userData.bank = layout.bank;
    root.add(sprite);
    markers.push(sprite);
  });

  const sparks = CYLINDERS.map((cyl) => {
    const layout = CYL_LAYOUT[cyl.id];
    const light = new THREE.PointLight(0xffb15a, 0, 10);
    light.position.set(layout.bank * 17.5, 0.4, layout.z);
    root.add(light);
    return { id: cyl.id, light, fireDeg: cyl.fireDeg };
  });

  let intakeMode = "aem";
  let explode = 0;
  let crankAngle = 0;

  function setIntake(mode) {
    intakeMode = mode;
    stock.visible = mode === "stock";
    aem.visible = mode === "aem";
    stockMaf.visible = mode === "stock";
  }

  function setLayerVisible(name, visible) {
    if (layers[name]) layers[name].visible = visible;
  }

  function setExplode(amount) {
    explode = amount;
    markers.forEach((sprite) => {
      sprite.position.x = sprite.userData.bank * (31.4 + amount * 12);
    });
    movers.forEach((object) => {
      const home = object.userData.home;
      const offset = object.userData.explode;
      if (!home || !offset || object.userData.dynamic) return;
      object.position.copy(home).addScaledVector(offset, amount);
    });
  }

  function setXray(enabled) {
    materials.forEach((material) => {
      if (!material.userData.xray) return;
      material.transparent = enabled;
      material.opacity = enabled ? 0.22 : 1;
      material.depthWrite = !enabled;
      material.needsUpdate = true;
    });
  }

  function setClip(amount, plane) {
    markers.forEach((sprite) => {
      sprite.visible = amount < 0.42 || sprite.userData.bank < 0;
    });
    const enabled = amount > 0.01;
    materials.forEach((material) => {
      material.clippingPlanes = enabled ? [plane] : [];
      material.clipIntersection = false;
      material.needsUpdate = true;
    });
    if (enabled) plane.constant = THREE.MathUtils.lerp(28, -28, amount);
  }

  function update(angleRad) {
    crankAngle = angleRad;
    const crankDeg = ((THREE.MathUtils.radToDeg(angleRad) % 720) + 720) % 720;
    crankGroup.rotation.z = angleRad;
    balancer.rotation.z = angleRad;

    const camSpin = angleRad / 2;
    layers.internals.children.forEach((child) => {
      if (child.userData.kind === "intake" || child.userData.kind === "exhaust") {
        if (child.userData.spin) child.rotation.z = camSpin * (child.userData.bank < 0 ? 1 : -1);
      }
    });

    reciprocating.forEach(({ layout, piston, rod }) => {
      const theta = angleRad + layout.phase;
      const distance = pistonDistance(theta);
      const pinX = layout.bank * distance;
      piston.position.set(pinX + layout.bank * explode * 8, 0.4, layout.z);
      piston.rotation.z = layout.bank < 0 ? Math.PI : 0;

      const crankPin = new THREE.Vector3(
        layout.bank * Math.cos(theta) * CRANK_R,
        Math.sin(theta) * CRANK_R,
        layout.z,
      );
      const pistonPin = new THREE.Vector3(pinX, 0.4, layout.z);
      const mid = crankPin.clone().add(pistonPin).multiplyScalar(0.5);
      rod.position.copy(mid);
      rod.position.x += layout.bank * explode * 4;
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), pistonPin.clone().sub(crankPin).normalize());
    });

    layers.internals.children.forEach((child) => {
      if (!child.userData.kind || child.userData.spin) return;
      const cyl = cylinderAt(child.userData.bank, child.userData.z);
      const phase = cyclePhase(crankDeg, CYLINDERS.find((item) => item.id === cyl).fireDeg);
      const open = child.userData.kind === "intake" ? lift(phase, 340, 600) : lift(phase, 145, 375);
      child.position.x = child.userData.home.x + child.userData.bank * open * 0.85 + child.userData.bank * explode * 6;
    });

    sparks.forEach((spark) => {
      const phase = cyclePhase(crankDeg, spark.fireDeg);
      spark.light.intensity = phase < 18 ? 2.4 : 0;
    });

    return cylinderStates(crankDeg);
  }

  function cylinderAt(bank, z) {
    if (bank < 0 && z > 0) return 1;
    if (bank > 0 && z > 0) return 2;
    if (bank < 0 && z < 0) return 3;
    return 4;
  }

  function cylinderStates(crankDeg) {
    return CYLINDERS.map((cyl) => {
      const phase = cyclePhase(crankDeg, cyl.fireDeg);
      return { ...cyl, phase, stroke: strokeName(phase), firing: phase < 24 };
    });
  }

  root.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    if (child.userData.partId === "aemIntake" || child.userData.partId === "maf") return;
    child.geometry.computeBoundingSphere();
    if (!child.geometry.boundingSphere || child.geometry.boundingSphere.radius < 0.7) return;
    const edges = new THREE.EdgesGeometry(child.geometry, 32);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x141614, transparent: true, opacity: 0.42 }),
    );
    line.userData.partId = child.userData.partId;
    materials.push(line.material);
    child.add(line);
  });

  setIntake("aem");
  update(0);

  return {
    root,
    parts,
    materials,
    setIntake,
    setLayerVisible,
    setExplode,
    setXray,
    setClip,
    update,
    getIntakeMode: () => intakeMode,
    getCrankAngle: () => crankAngle,
  };
}
