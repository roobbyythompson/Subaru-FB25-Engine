import * as THREE from "three";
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

function mat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: extras.metalness ?? 0.35,
    roughness: extras.roughness ?? 0.45,
    transparent: extras.transparent ?? false,
    opacity: extras.opacity ?? 1,
    emissive: extras.emissive ?? 0x000000,
    emissiveIntensity: extras.emissiveIntensity ?? 0,
    side: extras.side ?? THREE.FrontSide,
    clipShadows: true,
  });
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

  const palette = {
    aluminum: track(mat(0xb7b3a8, { metalness: 0.72, roughness: 0.32 })),
    aluminumDark: track(mat(0x8d8a82, { metalness: 0.65, roughness: 0.38 })),
    iron: track(mat(0x4a4d4a, { metalness: 0.55, roughness: 0.42 })),
    steel: track(mat(0xc5c8c4, { metalness: 0.85, roughness: 0.22 })),
    darkSteel: track(mat(0x3a3d3c, { metalness: 0.7, roughness: 0.35 })),
    cover: track(mat(0x1d211e, { metalness: 0.2, roughness: 0.55 })),
    plastic: track(mat(0x2a2e2b, { metalness: 0.05, roughness: 0.62 })),
    resin: track(mat(0x3c433c, { metalness: 0.08, roughness: 0.5 })),
    rubber: track(mat(0x1a1a1a, { metalness: 0.02, roughness: 0.8 })),
    copper: track(mat(0xb87333, { metalness: 0.8, roughness: 0.3 })),
    gold: track(mat(0xc6a15b, { metalness: 0.75, roughness: 0.28 })),
    red: track(mat(0xa33b32, { metalness: 0.15, roughness: 0.48 })),
    filter: track(mat(0xc4453a, { metalness: 0.05, roughness: 0.7 })),
    glass: track(mat(0x9eb7c4, { metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.35 })),
    coolant: track(mat(0x3f7f86, { metalness: 0.2, roughness: 0.35 })),
  };

  function track(material) {
    materials.push(material);
    return material;
  }

  function mesh(geometry, material, partId) {
    const cloned = material.clone();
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

  // Block and liners
  const block = new THREE.Group();
  const crankcase = mesh(new THREE.BoxGeometry(16.5, 15.5, 34), palette.aluminum, "block");
  block.add(crankcase);
  const seam = mesh(new THREE.BoxGeometry(16.7, 0.18, 34.2), palette.aluminumDark, "block");
  block.add(seam);

  [-1, 1].forEach((bank) => {
    [FRONT_Z, REAR_Z].forEach((z) => {
      const barrel = mesh(new THREE.CylinderGeometry(BORE / 2 + 0.55, BORE / 2 + 0.7, 14.6, 28), palette.aluminumDark, "block");
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(bank * 14.6, 0.4, z);
      block.add(barrel);
      const liner = mesh(new THREE.CylinderGeometry(BORE / 2, BORE / 2, 13.8, 28, 1, true), palette.iron, "liner");
      liner.rotation.z = Math.PI / 2;
      liner.position.set(bank * 14.8, 0.4, z);
      block.add(liner);
    });
  });
  remember(addLabeled(block, "block"), "block", "block", new THREE.Vector3(0, -2, 0));

  // Oil pan and filter
  const pan = new THREE.Group();
  const panBody = mesh(new THREE.BoxGeometry(14.2, 3.4, 22), palette.darkSteel, "oilPan");
  panBody.position.y = -1.2;
  pan.add(panBody);
  const sump = mesh(new THREE.BoxGeometry(8, 2.2, 10), palette.darkSteel, "oilPan");
  sump.position.set(0, -3.2, -2);
  pan.add(sump);
  pan.position.set(0, -9.2, 0);
  remember(addLabeled(pan, "oilPan"), "oilPan", "block", new THREE.Vector3(0, -10, 0));

  const filter = mesh(new THREE.CylinderGeometry(2.1, 2.1, 4.2, 20), palette.gold, "oilFilter");
  filter.position.set(6.4, 8.6, 10.5);
  remember(filter, "oilFilter", "accessories", new THREE.Vector3(4, 8, 4));

  // Crankshaft
  const crank = new THREE.Group();
  const crankGroup = new THREE.Group();
  const mainZs = [14.2, 7.4, 0, -7.4, -14.2];
  mainZs.forEach((z) => {
    const journal = mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.2, 20), palette.steel, "crankshaft");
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
      const pin = mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 18), palette.steel, "crankshaft");
      pin.rotation.x = Math.PI / 2;
      pin.position.set(bank * Math.cos(phase) * CRANK_R, Math.sin(phase) * CRANK_R, z + bank * 1.7);
      crankGroup.add(pin);
      const web = mesh(new THREE.BoxGeometry(2.2, 8.4, 1.4), palette.aluminumDark, "crankshaft");
      web.position.set(bank * Math.cos(phase) * CRANK_R * 0.45, Math.sin(phase) * CRANK_R * 0.45, z + bank * 1.7);
      crankGroup.add(web);
    });
  });
  const nose = mesh(new THREE.CylinderGeometry(1.5, 1.5, 6, 16), palette.steel, "crankshaft");
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 18.5;
  crankGroup.add(nose);
  crank.add(crankGroup);
  remember(addLabeled(crank, "crankshaft"), "crankshaft", "internals", new THREE.Vector3(0, 0, 0));

  // Pistons and rods
  const reciprocating = [];
  Object.entries(CYL_LAYOUT).forEach(([id, layout]) => {
    const piston = new THREE.Group();
    const crown = mesh(new THREE.CylinderGeometry(BORE / 2 - 0.08, BORE / 2 - 0.12, 3.4, 28), palette.aluminum, "piston");
    crown.rotation.z = Math.PI / 2;
    piston.add(crown);
    [-0.9, -0.35, 0.35].forEach((offset, index) => {
      const ring = mesh(
        new THREE.TorusGeometry(BORE / 2 - 0.05, 0.08, 8, 28),
        index === 2 ? palette.copper : palette.darkSteel,
        "piston",
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.x = offset;
      piston.add(ring);
    });
    const skirt = mesh(new THREE.CylinderGeometry(BORE / 2 - 0.15, BORE / 2 - 0.2, 2.4, 24), palette.aluminumDark, "piston");
    skirt.rotation.z = Math.PI / 2;
    skirt.position.x = -2.2;
    piston.add(skirt);
    piston.userData.cyl = Number(id);
    piston.userData.dynamic = true;
    remember(addLabeled(piston, "piston"), "piston", "internals", new THREE.Vector3(layout.bank * 8, 0, 0));

    const rod = new THREE.Group();
    const beam = mesh(new THREE.BoxGeometry(ROD - 2.2, 1.15, 0.7), palette.steel, "rod");
    rod.add(beam);
    const big = mesh(new THREE.TorusGeometry(2.7, 0.45, 8, 18), palette.aluminumDark, "rod");
    big.position.x = -ROD / 2 + 0.4;
    rod.add(big);
    const small = mesh(new THREE.TorusGeometry(1.3, 0.32, 8, 16), palette.aluminumDark, "rod");
    small.position.x = ROD / 2 - 0.3;
    rod.add(small);
    rod.userData.cyl = Number(id);
    rod.userData.dynamic = true;
    remember(addLabeled(rod, "rod"), "rod", "internals", new THREE.Vector3(layout.bank * 4, -3, 0));

    reciprocating.push({ id: Number(id), layout, piston, rod });
  });

  // Heads, cams, valves, covers
  const heads = {};
  [-1, 1].forEach((bank) => {
    const side = bank < 0 ? "Right" : "Left";
    const headId = bank < 0 ? "headRight" : "headLeft";
    const head = new THREE.Group();
    const casting = mesh(new THREE.BoxGeometry(7.2, 13.6, 24.5), palette.aluminum, headId);
    head.add(casting);
    const portTop = mesh(new THREE.BoxGeometry(3.2, 2.2, 18), palette.aluminumDark, headId);
    portTop.position.set(bank * -1.4, 5.1, 0);
    head.add(portTop);
    [FRONT_Z, REAR_Z].forEach((z) => {
      const cap = mesh(new THREE.CylinderGeometry(5.6, 5.6, 1.1, 24), palette.aluminumDark, headId);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(bank * 4.3, -0.2, z);
      head.add(cap);
    });
    head.position.set(bank * 23.4, 0.6, 0);
    remember(addLabeled(head, headId), headId, "heads", new THREE.Vector3(bank * 12, 2, 0));
    heads[bank] = head;

    const cover = mesh(new THREE.BoxGeometry(3.2, 13.6, 23.2), palette.cover, "valveCover");
    cover.position.set(bank * 28.1, 0.8, 0);
    remember(cover, "valveCover", "covers", new THREE.Vector3(bank * 16, 4, 0));

    ["intake", "exhaust"].forEach((kind) => {
      const cam = new THREE.Group();
      const shaft = mesh(new THREE.CylinderGeometry(1.15, 1.15, 22, 16), palette.steel, kind === "intake" ? "camIntake" : "camExhaust");
      shaft.rotation.x = Math.PI / 2;
      cam.add(shaft);
      [FRONT_Z, REAR_Z].forEach((z) => {
        [-1.5, 1.5].forEach((dz) => {
          const lobe = mesh(new THREE.SphereGeometry(1.55, 12, 10), palette.darkSteel, kind === "intake" ? "camIntake" : "camExhaust");
          lobe.scale.set(1, 1.25, 0.7);
          lobe.position.set(0, 0.35, z + dz);
          cam.add(lobe);
        });
      });
      if (kind === "intake") {
        const phaser = mesh(new THREE.CylinderGeometry(2.5, 2.5, 1.4, 20), palette.gold, "avcs");
        phaser.rotation.x = Math.PI / 2;
        phaser.position.z = 12.2;
        cam.add(phaser);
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
          const stem = mesh(new THREE.CylinderGeometry(0.22, 0.22, 6.4, 8), palette.steel, kind === "intake" ? "valveIntake" : "valveExhaust");
          stem.rotation.z = Math.PI / 2;
          valve.add(stem);
          const headValve = mesh(new THREE.CylinderGeometry(kind === "intake" ? 1.55 : 1.35, 0.3, 0.45, 16), palette.steel, kind === "intake" ? "valveIntake" : "valveExhaust");
          headValve.rotation.z = Math.PI / 2;
          headValve.position.x = bank * -3.1;
          valve.add(headValve);
          const spring = mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.4, 10), palette.copper, kind === "intake" ? "valveIntake" : "valveExhaust");
          spring.rotation.z = Math.PI / 2;
          spring.position.x = bank * 1.4;
          valve.add(spring);
          valve.position.set(bank * 21.2, kind === "intake" ? 2.3 : -2.1, z + dz);
          valve.userData.bank = bank;
          valve.userData.kind = kind;
          valve.userData.z = z;
          valve.userData.dynamic = true;
          remember(addLabeled(valve, kind === "intake" ? "valveIntake" : "valveExhaust"), kind === "intake" ? "valveIntake" : "valveExhaust", "internals", new THREE.Vector3(bank * 6, kind === "intake" ? 3 : -3, 0));

          const rocker = mesh(new THREE.BoxGeometry(2.4, 0.45, 0.7), palette.aluminumDark, "rocker");
          rocker.position.set(bank * 25.1, kind === "intake" ? 3.1 : -2.9, z + dz);
          remember(rocker, "rocker", "internals", new THREE.Vector3(bank * 8, kind === "intake" ? 4 : -4, 0));
        });
      });

      const plug = mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.4, 10), palette.steel, "sparkPlug");
      plug.rotation.z = Math.PI / 2;
      plug.position.set(bank * 20.2, 0.3, z);
      remember(plug, "sparkPlug", "internals", new THREE.Vector3(bank * 5, 0, 0));

      const coil = mesh(new THREE.BoxGeometry(2.2, 3.4, 2.2), palette.plastic, "coil");
      coil.position.set(bank * 26.2, 7.4, z);
      remember(coil, "coil", "covers", new THREE.Vector3(bank * 8, 8, 0));
    });
  });

  // Timing
  const timing = new THREE.Group();
  const cover = mesh(new THREE.BoxGeometry(28, 18, 2.2), palette.aluminumDark, "timingCover");
  timing.add(cover);
  timing.position.set(0, 0.4, 18.4);
  remember(addLabeled(timing, "timingCover"), "timingCover", "timing", new THREE.Vector3(0, 0, 10));

  [-1, 1].forEach((bank) => {
    const chain = mesh(new THREE.TorusGeometry(6.4, 0.28, 8, 28, Math.PI * 1.15), palette.darkSteel, "chain");
    chain.rotation.y = Math.PI / 2;
    chain.position.set(bank * 8.5, 1.2, 16.6);
    remember(chain, "chain", "timing", new THREE.Vector3(bank * 4, 2, 8));
  });

  const balancer = mesh(new THREE.CylinderGeometry(5.2, 5.2, 2.2, 28), palette.darkSteel, "balancer");
  balancer.rotation.x = Math.PI / 2;
  balancer.position.set(0, 0, 21.2);
  remember(balancer, "balancer", "accessories", new THREE.Vector3(0, 0, 12));

  // Intake
  const intake = new THREE.Group();
  const plenum = mesh(new THREE.BoxGeometry(16, 5.2, 16), palette.resin, "intakeManifold");
  plenum.position.y = 1.2;
  intake.add(plenum);
  [-1, 1].forEach((bank) => {
    [FRONT_Z, REAR_Z].forEach((z) => {
      const runner = mesh(new THREE.CylinderGeometry(1.5, 1.7, 8, 14), palette.resin, "intakeManifold");
      runner.rotation.z = Math.PI / 2;
      runner.position.set(bank * 10.5, 2.4, z);
      intake.add(runner);
      const tgv = mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.1, 14), palette.darkSteel, "tgv");
      tgv.rotation.z = Math.PI / 2;
      tgv.position.set(bank * 15.2, 3.2, z);
      intake.add(tgv);
      const injector = mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.2, 10), palette.plastic, "injector");
      injector.position.set(bank * 14.4, 5.2, z);
      intake.add(injector);
    });
    const rail = mesh(new THREE.BoxGeometry(1.1, 1.1, 18), palette.aluminum, "fuelRail");
    rail.position.set(bank * 14.8, 6.4, 0);
    intake.add(rail);
  });
  intake.position.set(0, 9.2, -1);
  remember(addLabeled(intake, "intakeManifold"), "intakeManifold", "intake", new THREE.Vector3(0, 12, 0));

  const throttle = mesh(new THREE.CylinderGeometry(2.3, 2.3, 3.2, 18), palette.aluminum, "throttle");
  throttle.rotation.x = Math.PI / 2;
  throttle.position.set(0, 11.2, 10.4);
  remember(throttle, "throttle", "intake", new THREE.Vector3(0, 6, 8));

  const stock = new THREE.Group();
  const box = mesh(new THREE.BoxGeometry(12, 8, 14), palette.plastic, "stockAirbox");
  stock.add(box);
  const lid = mesh(new THREE.BoxGeometry(12.4, 0.6, 14.4), palette.cover, "stockAirbox");
  lid.position.y = 4.2;
  stock.add(lid);
  const snorkel = mesh(new THREE.CylinderGeometry(2.2, 2.4, 8, 14), palette.rubber, "stockAirbox");
  snorkel.rotation.x = Math.PI / 2;
  snorkel.position.set(0, 0, 10);
  stock.add(snorkel);
  stock.position.set(-10, 12.5, 18);
  remember(addLabeled(stock, "stockAirbox"), "stockAirbox", "intake", new THREE.Vector3(-8, 8, 10));

  const aem = new THREE.Group();
  const shield = mesh(new THREE.BoxGeometry(11, 9, 1.1), palette.aluminumDark, "aemIntake");
  shield.position.set(0, 0, -6.2);
  aem.add(shield);
  const cone = mesh(new THREE.CylinderGeometry(3.4, 4.3, 7.2, 20), palette.filter, "aemIntake");
  cone.rotation.x = Math.PI / 2;
  cone.position.z = -1.5;
  aem.add(cone);
  const tube = mesh(new THREE.CylinderGeometry(2.15, 2.15, 12, 16), palette.aluminum, "aemIntake");
  tube.rotation.x = Math.PI / 2.4;
  tube.position.set(4.2, -1.2, 6.5);
  aem.add(tube);
  const maf = mesh(new THREE.BoxGeometry(2.4, 1.6, 1.8), palette.plastic, "maf");
  maf.position.set(3.2, -0.4, 3.4);
  aem.add(maf);
  aem.position.set(-9.5, 12.8, 18.5);
  remember(addLabeled(aem, "aemIntake"), "aemIntake", "intake", new THREE.Vector3(-8, 8, 10));

  const stockMaf = mesh(new THREE.BoxGeometry(2.2, 1.5, 1.6), palette.plastic, "maf");
  stockMaf.position.set(-6, 12.2, 14.5);
  remember(stockMaf, "maf", "intake", new THREE.Vector3(-4, 6, 6));

  // Exhaust, cats, EGR
  [-1, 1].forEach((bank) => {
    const manifold = new THREE.Group();
    [FRONT_Z, REAR_Z].forEach((z) => {
      const primary = mesh(new THREE.CylinderGeometry(1.3, 1.5, 7, 12), palette.iron, "exhaustManifold");
      primary.rotation.z = Math.PI / 2;
      primary.position.set(bank * 4, 0, z);
      manifold.add(primary);
    });
    const collector = mesh(new THREE.CylinderGeometry(2.1, 2.1, 10, 12), palette.iron, "exhaustManifold");
    collector.rotation.x = Math.PI / 2;
    collector.position.set(bank * 8, -1.5, 0);
    manifold.add(collector);
    manifold.position.set(bank * 20, -8.4, 0);
    remember(addLabeled(manifold, "exhaustManifold"), "exhaustManifold", "exhaust", new THREE.Vector3(bank * 8, -8, 0));

    const cat = mesh(new THREE.CylinderGeometry(3.1, 3.1, 8.5, 16), palette.aluminumDark, "catalyst");
    cat.rotation.x = Math.PI / 2;
    cat.position.set(bank * 16, -12.5, -8);
    remember(cat, "catalyst", "exhaust", new THREE.Vector3(bank * 6, -8, -6));
  });

  const egr = new THREE.Group();
  const cooler = mesh(new THREE.BoxGeometry(3.2, 3.2, 8), palette.coolant, "egr");
  egr.add(cooler);
  const pipe = mesh(new THREE.CylinderGeometry(0.7, 0.7, 12, 10), palette.steel, "egr");
  pipe.rotation.x = Math.PI / 2;
  pipe.position.set(0, 2.2, 2);
  egr.add(pipe);
  egr.position.set(18, 6.5, -4);
  remember(addLabeled(egr, "egr"), "egr", "exhaust", new THREE.Vector3(10, 6, -4));

  // Cooling and accessories
  const pump = mesh(new THREE.CylinderGeometry(3.2, 3.4, 2.4, 18), palette.aluminum, "waterPump");
  pump.rotation.x = Math.PI / 2;
  pump.position.set(-7.5, -2.2, 16.8);
  remember(pump, "waterPump", "accessories", new THREE.Vector3(-6, -2, 8));

  const thermostat = mesh(new THREE.BoxGeometry(4.2, 3.2, 4.2), palette.aluminumDark, "thermostat");
  thermostat.position.set(0, -11.6, 8);
  remember(thermostat, "thermostat", "accessories", new THREE.Vector3(0, -8, 4));

  const alternator = new THREE.Group();
  const altBody = mesh(new THREE.CylinderGeometry(3.3, 3.3, 5.2, 18), palette.aluminum, "alternator");
  altBody.rotation.z = Math.PI / 2;
  alternator.add(altBody);
  const pulley = mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.2, 16), palette.darkSteel, "alternator");
  pulley.rotation.z = Math.PI / 2;
  pulley.position.x = 3.2;
  alternator.add(pulley);
  alternator.position.set(-14, 6.5, 14);
  remember(addLabeled(alternator, "alternator"), "alternator", "accessories", new THREE.Vector3(-10, 6, 6));

  const compressor = mesh(new THREE.CylinderGeometry(3.4, 3.4, 6.2, 16), palette.aluminumDark, "compressor");
  compressor.rotation.z = Math.PI / 2;
  compressor.position.set(14.5, -3.5, 14);
  remember(compressor, "compressor", "accessories", new THREE.Vector3(10, -4, 6));

  const pcv = mesh(new THREE.CylinderGeometry(0.45, 0.45, 10, 8), palette.rubber, "pcv");
  pcv.rotation.z = Math.PI / 2;
  pcv.position.set(0, 8.8, -8);
  remember(pcv, "pcv", "covers", new THREE.Vector3(0, 6, -4));

  [-1, 1].forEach((bank) => {
    const mount = mesh(new THREE.BoxGeometry(3.2, 2.4, 4.2), palette.rubber, "mount");
    mount.position.set(bank * 12, -8.8, 2);
    remember(mount, "mount", "block", new THREE.Vector3(bank * 6, -4, 0));
  });

  // Cylinder markers
  const markers = [];
  CYLINDERS.forEach((cyl) => {
    const layout = CYL_LAYOUT[cyl.id];
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#c4a15a";
    ctx.font = "700 84px IBM Plex Sans, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(cyl.id), 64, 70);
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
    sprite.scale.set(3.2, 3.2, 1);
    sprite.position.set(layout.bank * 29.2, 8.8, layout.z);
    sprite.userData.cyl = cyl.id;
    sprite.userData.bank = layout.bank;
    sprite.userData.baseZ = layout.z;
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
  let clipAmount = 0;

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
      sprite.position.x = sprite.userData.bank * (29.2 + amount * 12);
    });
    movers.forEach((object) => {
      const home = object.userData.home;
      const offset = object.userData.explode;
      if (!home || !offset || object.userData.dynamic) return;
      object.position.copy(home).addScaledVector(offset, amount);
    });
  }

  function setXray(enabled) {
    const shell = new Set([0xb7b3a8, 0x8d8a82, 0x1d211e, 0x3c433c, 0x2a2e2b]);
    materials.forEach((material) => {
      if (!shell.has(material.color.getHex())) return;
      material.transparent = enabled;
      material.opacity = enabled ? 0.24 : 1;
      material.depthWrite = !enabled;
      material.needsUpdate = true;
    });
  }

  function setClip(amount, plane) {
    clipAmount = amount;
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
