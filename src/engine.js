import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CYLINDERS, MODEL_NOTES } from "./specs.js";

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
    cover: track(mat(0x1a1d1b, { map: plasticGrain, metalness: 0.12, roughness: 0.48, xray: true })),
    plastic: track(mat(0x242824, { map: plasticGrain, metalness: 0.06, roughness: 0.58, xray: true })),
    resin: track(mat(0x2c312c, { map: plasticGrain, metalness: 0.08, roughness: 0.46, xray: true })),
    rubber: track(mat(0x171717, { metalness: 0.02, roughness: 0.86 })),
    copper: track(mat(0xb87333, { metalness: 0.82, roughness: 0.28 })),
    brass: track(mat(0xb08d57, { metalness: 0.78, roughness: 0.32 })),
    red: track(mat(0x8e332c, { metalness: 0.18, roughness: 0.42 })),
    filter: track(mat(0xc4473c, { map: filterWeave, metalness: 0.04, roughness: 0.72 })),
    glass: track(mat(0x9eb7c4, { metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.35 })),
    coolant: track(mat(0x2f6d74, { metalness: 0.25, roughness: 0.38 })),
    hose: track(mat(0x1c1c1c, { metalness: 0.04, roughness: 0.78 })),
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

  function bolt(material, length = 0.55) {
    const group = new THREE.Group();
    const shank = mesh(new THREE.CylinderGeometry(0.16, 0.16, length, 8), material);
    const head = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 6), material);
    head.position.y = length * 0.5;
    group.add(shank, head);
    return group;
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
  const crankcase = mesh(new THREE.BoxGeometry(15.2, 13.8, 32.4), palette.aluminum, "block");
  crankcase.position.y = -0.2;
  block.add(crankcase);
  const belly = mesh(new THREE.BoxGeometry(12.4, 3.2, 28.6), palette.aluminumDark, "block");
  belly.position.y = -7.4;
  block.add(belly);
  const railTop = mesh(new THREE.BoxGeometry(15.6, 0.7, 32.8), palette.aluminumDark, "block");
  railTop.position.y = 6.6;
  block.add(railTop);
  const seam = mesh(new THREE.BoxGeometry(15.5, 0.16, 32.6), palette.machined, "block");
  seam.position.y = 0.15;
  block.add(seam);

  [-1, 1].forEach((bank) => {
    const web = mesh(new THREE.BoxGeometry(4.6, 11.6, 30.2), palette.aluminum, "block");
    web.position.set(bank * 8.6, 0.3, 0);
    block.add(web);
    [FRONT_Z, REAR_Z].forEach((z) => {
      const barrel = mesh(new THREE.CylinderGeometry(BORE / 2 + 0.85, BORE / 2 + 1.05, 13.6, 36), palette.aluminum, "block");
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(bank * 13.4, 0.4, z);
      block.add(barrel);
      const deck = mesh(new THREE.CylinderGeometry(BORE / 2 + 1.35, BORE / 2 + 1.35, 0.55, 36), palette.machined, "block");
      deck.rotation.z = Math.PI / 2;
      deck.position.set(bank * 19.7, 0.4, z);
      block.add(deck);
      const liner = mesh(new THREE.CylinderGeometry(BORE / 2, BORE / 2, 13.2, 36, 1, true), palette.iron, "liner");
      liner.rotation.z = Math.PI / 2;
      liner.position.set(bank * 13.6, 0.4, z);
      block.add(liner);
      addBoltRing(block, palette.darkSteel, 6, BORE / 2 + 1.7, [bank * 19.95, 0.4, z], "x");
    });
    for (let i = 0; i < 5; i += 1) {
      const rib = mesh(new THREE.BoxGeometry(1.1, 8.4, 0.45), palette.aluminumDark, "block");
      rib.position.set(bank * 7.4, -0.4, -12 + i * 6);
      block.add(rib);
    }
  });

  [14.2, 7.4, 0, -7.4, -14.2].forEach((z) => {
    const cap = mesh(new THREE.BoxGeometry(7.4, 2.1, 2.4), palette.aluminumDark, "block");
    cap.position.set(0, -6.3, z);
    block.add(cap);
    [-2.4, 2.4].forEach((x) => {
      const fastener = bolt(palette.darkSteel, 0.7);
      fastener.position.set(x, -7.3, z);
      block.add(fastener);
    });
  });
  remember(addLabeled(block, "block"), "block", "block", new THREE.Vector3(0, -2, 0));

  // Oil pan, drain, and filter
  const pan = new THREE.Group();
  const panFlange = mesh(new THREE.BoxGeometry(14.6, 0.35, 26.5), palette.darkSteel, "oilPan");
  pan.add(panFlange);
  const panBody = mesh(new THREE.BoxGeometry(13.4, 2.6, 24.2), palette.darkSteel, "oilPan");
  panBody.position.y = -1.35;
  pan.add(panBody);
  const sump = mesh(new THREE.BoxGeometry(8.4, 2.4, 11.2), palette.darkSteel, "oilPan");
  sump.position.set(0, -3.3, -2.4);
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
  const filterCan = mesh(new THREE.CylinderGeometry(2.05, 2.05, 4.4, 24), palette.darkSteel, "oilFilter");
  filter.add(filterCan);
  const filterHex = mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.45, 6), palette.steel, "oilFilter");
  filterHex.position.y = -2.35;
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
  nose.position.z = 18.6;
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
    const beam = mesh(new THREE.BoxGeometry(ROD - 3.4, 1.35, 0.55), palette.steel, "rod");
    rod.add(beam);
    const beamWeb = mesh(new THREE.BoxGeometry(ROD - 4.2, 0.45, 1.05), palette.aluminumDark, "rod");
    rod.add(beamWeb);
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
    const casting = mesh(new THREE.BoxGeometry(6.4, 12.8, 26.2), palette.aluminum, headId);
    head.add(casting);
    const deckFace = mesh(new THREE.BoxGeometry(0.4, 12.2, 25.4), palette.machined, headId);
    deckFace.position.x = bank * -3.15;
    head.add(deckFace);
    const intakeDeck = mesh(new THREE.BoxGeometry(4.6, 1.3, 20.5), palette.aluminumDark, headId);
    intakeDeck.position.set(bank * -0.4, 5.6, 0);
    head.add(intakeDeck);
    const exhaustDeck = mesh(new THREE.BoxGeometry(4.2, 1.2, 20.2), palette.aluminumDark, headId);
    exhaustDeck.position.set(bank * -0.2, -5.5, 0);
    head.add(exhaustDeck);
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
    const coverBody = mesh(new RoundedBoxGeometry(2.6, 12.4, 24.6, 4, 0.38), palette.cover, "valveCover");
    cover.add(coverBody);
    const coverLip = mesh(new RoundedBoxGeometry(2.9, 12.8, 25.1, 3, 0.28), palette.plastic, "valveCover");
    coverLip.position.x = bank * -0.15;
    cover.add(coverLip);
    for (let i = 0; i < 6; i += 1) {
      const rib = mesh(new THREE.BoxGeometry(0.35, 11.2, 0.38), palette.plastic, "valveCover");
      rib.position.set(bank * 1.35, 0.1, -10 + i * 4);
      cover.add(rib);
    }
    for (let i = 0; i < 8; i += 1) {
      const fastener = bolt(palette.steel, 0.4);
      fastener.rotation.z = bank * -Math.PI / 2;
      fastener.position.set(bank * 1.45, i < 4 ? 5.4 : -5.4, -9 + (i % 4) * 6);
      cover.add(fastener);
    }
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
          const lobe = mesh(new THREE.SphereGeometry(1.45, 16, 12), palette.darkSteel, kind === "intake" ? "camIntake" : "camExhaust");
          lobe.scale.set(1, 1.28, 0.62);
          lobe.position.set(0, 0.32, z + dz);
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
          const spring = mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.5, 12), palette.copper, kind === "intake" ? "valveIntake" : "valveExhaust");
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
  coverShape.moveTo(-13.6, -8.2);
  coverShape.lineTo(13.6, -8.2);
  coverShape.lineTo(15.2, -2.4);
  coverShape.lineTo(14.4, 6.8);
  coverShape.lineTo(8.2, 9.1);
  coverShape.lineTo(-8.2, 9.1);
  coverShape.lineTo(-14.4, 6.8);
  coverShape.lineTo(-15.2, -2.4);
  coverShape.closePath();
  const coverPlate = mesh(new THREE.ExtrudeGeometry(coverShape, { depth: 1.35, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.16, bevelSegments: 2 }), palette.aluminumDark, "timingCover");
  coverPlate.position.z = -0.7;
  timing.add(coverPlate);
  const coverBoss = mesh(new THREE.CylinderGeometry(5.6, 5.9, 1.15, 32), palette.aluminum, "timingCover");
  coverBoss.rotation.x = Math.PI / 2;
  coverBoss.position.z = 1.15;
  timing.add(coverBoss);
  [-1, 1].forEach((bank) => {
    const camBoss = mesh(new THREE.CylinderGeometry(2.7, 2.85, 0.85, 22), palette.aluminum, "timingCover");
    camBoss.rotation.x = Math.PI / 2;
    camBoss.position.set(bank * 10.6, 3.5, 1.05);
    timing.add(camBoss);
    const rib = mesh(new THREE.BoxGeometry(0.45, 7.2, 0.35), palette.aluminum, "timingCover");
    rib.position.set(bank * 6.4, 0.4, 0.85);
    timing.add(rib);
  });
  [
    [-12.4, -6.6],
    [12.4, -6.6],
    [-13.6, 1.2],
    [13.6, 1.2],
    [-11.2, 7.2],
    [11.2, 7.2],
    [-4.2, -7.2],
    [4.2, -7.2],
  ].forEach(([x, y]) => {
    const fastener = bolt(palette.steel, 0.38);
    fastener.rotation.x = Math.PI / 2;
    fastener.position.set(x, y, 0.95);
    timing.add(fastener);
  });
  timing.position.set(0, 0.3, 17.6);
  remember(addLabeled(timing, "timingCover"), "timingCover", "timing", new THREE.Vector3(0, 0, 10));

  [-1, 1].forEach((bank) => {
    const chain = mesh(new THREE.TorusGeometry(6.6, 0.22, 8, 36, Math.PI * 1.2), palette.darkSteel, "chain");
    chain.rotation.y = Math.PI / 2;
    chain.position.set(bank * 8.6, 1.3, 16.2);
    remember(chain, "chain", "timing", new THREE.Vector3(bank * 4, 2, 8));
    const sprocket = mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.45, 22), palette.steel, "chain");
    sprocket.rotation.x = Math.PI / 2;
    sprocket.position.set(bank * 11.1, 3.6, 16.3);
    remember(sprocket, "chain", "timing", new THREE.Vector3(bank * 4, 3, 8));
  });

  const balancer = new THREE.Group();
  const damper = mesh(new THREE.CylinderGeometry(4.15, 4.15, 1.5, 36), palette.darkSteel, "balancer");
  damper.rotation.x = Math.PI / 2;
  balancer.add(damper);
  const pulleyGroove = mesh(new THREE.CylinderGeometry(4.55, 4.55, 1.35, 36), palette.steel, "balancer");
  pulleyGroove.rotation.x = Math.PI / 2;
  pulleyGroove.position.z = 1.15;
  balancer.add(pulleyGroove);
  const groove = mesh(new THREE.TorusGeometry(4.55, 0.16, 8, 36), palette.darkSteel, "balancer");
  groove.position.z = 1.15;
  balancer.add(groove);
  balancer.position.set(0, 0, 20.4);
  remember(addLabeled(balancer, "balancer"), "balancer", "accessories", new THREE.Vector3(0, 0, 12));

  const idler = mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.9, 24), palette.steel, "balancer");
  idler.rotation.x = Math.PI / 2;
  idler.position.set(-6.2, 2.6, 21.5);
  remember(idler, "balancer", "accessories", new THREE.Vector3(-3, 2, 8));
  const tensioner = mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.9, 24), palette.darkSteel, "balancer");
  tensioner.rotation.x = Math.PI / 2;
  tensioner.position.set(-10.4, 4.5, 21.5);
  remember(tensioner, "balancer", "accessories", new THREE.Vector3(-4, 3, 8));

  const belt = new THREE.Group();
  const beltCurve = new THREE.CatmullRomCurve3(
    [
      [0.0, 4.95, 21.55],
      [3.5, 3.5, 21.55],
      [4.95, 0.0, 21.55],
      [6.8, -2.4, 21.55],
      [11.2, -3.2, 21.55],
      [14.4, -1.3, 21.55],
      [17.1, -4.0, 21.55],
      [14.4, -6.7, 21.55],
      [8.2, -6.3, 21.55],
      [3.4, -3.6, 21.55],
      [0.0, -4.95, 21.55],
      [-3.3, -4.3, 21.55],
      [-8.0, -6.15, 21.55],
      [-10.55, -3.6, 21.55],
      [-8.1, -1.05, 21.55],
      [-6.2, 0.75, 21.55],
      [-4.35, 2.6, 21.55],
      [-6.3, 4.45, 21.55],
      [-10.4, 6.2, 21.55],
      [-12.15, 4.5, 21.55],
      [-14.2, 4.7, 21.55],
      [-16.55, 7.0, 21.55],
      [-14.2, 9.35, 21.55],
      [-11.6, 8.3, 21.55],
      [-6.4, 7.2, 21.55],
      [-2.2, 6.1, 21.55],
    ].map((point) => new THREE.Vector3(...point)),
    true,
    "centripetal",
  );
  belt.add(mesh(new THREE.TubeGeometry(beltCurve, 160, 0.28, 8, true), palette.rubber, "balancer"));
  remember(addLabeled(belt, "balancer"), "balancer", "accessories", new THREE.Vector3(0, 0, 8));

  // Intake manifold, throttle, and both air cleaners
  const intake = new THREE.Group();
  const plenum = mesh(new RoundedBoxGeometry(15.4, 4.6, 15.2, 4, 0.7), palette.resin, "intakeManifold");
  plenum.position.y = 1.4;
  intake.add(plenum);
  const plenumCap = mesh(new RoundedBoxGeometry(13.6, 1.1, 13.4, 3, 0.28), palette.plastic, "intakeManifold");
  plenumCap.position.y = 4.1;
  intake.add(plenumCap);
  [-1, 1].forEach((bank) => {
    [FRONT_Z, REAR_Z].forEach((z) => {
      intake.add(
        tube(
          [
            [bank * 6.2, 1.6, z * 0.45],
            [bank * 10.2, 2.2, z * 0.8],
            [bank * 14.6, 2.6, z],
          ],
          1.45,
          palette.resin,
          "intakeManifold",
          18,
        ),
      );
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
  const throttleBody = mesh(new THREE.CylinderGeometry(2.35, 2.45, 3.4, 24), palette.aluminum, "throttle");
  throttleBody.rotation.x = Math.PI / 2;
  throttle.add(throttleBody);
  const throttleMotor = mesh(new THREE.BoxGeometry(2.2, 2.4, 2.6), palette.plastic, "throttle");
  throttleMotor.position.set(3.1, 0.2, 0);
  throttle.add(throttleMotor);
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
    2.15,
    palette.rubber,
    "stockAirbox",
    16,
  );
  stock.add(snorkel);
  stock.position.set(-10.2, 12.6, 17.6);
  remember(addLabeled(stock, "stockAirbox"), "stockAirbox", "intake", new THREE.Vector3(-8, 8, 10));

  const aem = new THREE.Group();
  const shield = mesh(new THREE.BoxGeometry(11.4, 9.2, 0.7), palette.aluminumDark, "aemIntake");
  shield.position.set(0.2, 0.1, -6.4);
  aem.add(shield);
  const cone = mesh(new THREE.CylinderGeometry(3.15, 4.15, 7.4, 28), palette.filter, "aemIntake");
  cone.rotation.x = Math.PI / 2;
  cone.position.set(0, 0, -1.6);
  aem.add(cone);
  const coneCap = mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.35, 24), palette.darkSteel, "aemIntake");
  coneCap.rotation.x = Math.PI / 2;
  coneCap.position.set(0, 0, -5.4);
  aem.add(coneCap);
  aem.add(
    tube(
      [
        [0.1, -0.15, 2.1],
        [1.6, -0.4, 0.2],
        [4.2, -0.8, -3.6],
        [7.4, -1.15, -6.8],
        [9.5, -1.25, -8.5],
      ],
      2.05,
      palette.machined,
      "aemIntake",
      28,
    ),
  );
  const maf = mesh(new THREE.BoxGeometry(2.5, 1.7, 1.9), palette.plastic, "maf");
  maf.position.set(3.4, -0.7, -2.2);
  aem.add(maf);
  aem.position.set(-9.6, 12.7, 18.2);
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
  const pumpBody = mesh(new THREE.CylinderGeometry(3.3, 3.5, 2.2, 22), palette.aluminum, "waterPump");
  pumpBody.rotation.x = Math.PI / 2;
  pump.add(pumpBody);
  const pumpPulley = mesh(new THREE.CylinderGeometry(2.4, 2.4, 1.1, 20), palette.darkSteel, "waterPump");
  pumpPulley.rotation.x = Math.PI / 2;
  pumpPulley.position.z = 1.5;
  pump.add(pumpPulley);
  pump.position.set(-8.0, -3.6, 19.7);
  remember(addLabeled(pump, "waterPump"), "waterPump", "accessories", new THREE.Vector3(-6, -2, 8));

  const thermostat = mesh(new THREE.BoxGeometry(4.4, 3.1, 4.1), palette.aluminumDark, "thermostat");
  thermostat.position.set(0.2, -11.4, 8.2);
  remember(thermostat, "thermostat", "accessories", new THREE.Vector3(0, -8, 4));

  const upperHose = tube(
    [
      [-4.2, -3.2, 16.2],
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
  const altBody = mesh(new THREE.CylinderGeometry(3.45, 3.45, 5.6, 28), palette.aluminum, "alternator");
  altBody.rotation.x = Math.PI / 2;
  alternator.add(altBody);
  for (let i = 0; i < 10; i += 1) {
    const fin = mesh(new THREE.BoxGeometry(0.22, 0.55, 4.4), palette.aluminumDark, "alternator");
    const angle = (i / 10) * Math.PI * 2;
    fin.position.set(Math.cos(angle) * 3.05, Math.sin(angle) * 3.05, 0);
    fin.rotation.z = angle;
    alternator.add(fin);
  }
  const altPulley = mesh(new THREE.CylinderGeometry(2.15, 2.15, 1.15, 22), palette.darkSteel, "alternator");
  altPulley.rotation.x = Math.PI / 2;
  altPulley.position.z = 3.15;
  alternator.add(altPulley);
  alternator.position.set(-14.2, 7.0, 18.2);
  remember(addLabeled(alternator, "alternator"), "alternator", "accessories", new THREE.Vector3(-10, 6, 6));

  const compressor = new THREE.Group();
  const compBody = mesh(new THREE.CylinderGeometry(3.55, 3.55, 6.4, 26), palette.aluminumDark, "compressor");
  compBody.rotation.x = Math.PI / 2;
  compressor.add(compBody);
  const clutch = mesh(new THREE.CylinderGeometry(2.55, 2.55, 1.15, 22), palette.darkSteel, "compressor");
  clutch.rotation.x = Math.PI / 2;
  clutch.position.z = 3.5;
  compressor.add(clutch);
  compressor.position.set(14.4, -4.0, 17.9);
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
