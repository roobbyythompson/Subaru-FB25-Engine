import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createEngine } from "./engine.js";
import { CYLINDERS, ENGINE, PARTS, SERVICE, SYSTEMS, VALVE_TIMING } from "./specs.js";
import "./style.css";

const canvas = document.querySelector("#viewport");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x121412);
scene.fog = new THREE.Fog(0x121412, 110, 210);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
camera.position.set(64, 28, 70);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.target.set(0, 1, 0);
controls.maxDistance = 180;
controls.minDistance = 24;

scene.add(new THREE.HemisphereLight(0xf4f0e6, 0x2c312c, 0.42));
const key = new THREE.DirectionalLight(0xfff1dc, 1.55);
key.position.set(28, 42, 22);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 4;
key.shadow.camera.far = 140;
key.shadow.camera.left = -40;
key.shadow.camera.right = 40;
key.shadow.camera.top = 40;
key.shadow.camera.bottom = -40;
key.shadow.bias = -0.0004;
scene.add(key);
const fill = new THREE.DirectionalLight(0xb7c4d2, 0.42);
fill.position.set(-26, 14, -16);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffe2c4, 0.28);
rim.position.set(8, 10, -36);
scene.add(rim);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(70, 64),
  new THREE.MeshStandardMaterial({ color: 0x1a1d1a, roughness: 0.92, metalness: 0.04 }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -16.2;
floor.receiveShadow = true;
scene.add(floor);

const engine = createEngine();
scene.add(engine.root);

const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 28);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

const state = {
  running: true,
  rpm: 675,
  crank: 0,
  explode: 0,
  xray: false,
  selected: null,
  hover: null,
};

const presets = {
  iso: [64, 28, 70],
  front: [0, 10, 98],
  rear: [0, 8, -78],
  left: [82, 10, 0],
  right: [-82, 10, 0],
  top: [0, 88, 0.1],
  bottom: [0, -78, 8],
  intake: [-54, 26, 48],
  joint: [26, 17, 34],
  shield: [-68, 8, 46],
  throat: [0, 13.4, 24],
};

function resize() {
  const stage = canvas.parentElement;
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
}

function setCamera(name) {
  const [x, y, z] = presets[name];
  camera.position.set(x, y, z);
  controls.target.set(0, 1, 0);
  controls.update();
}

const requestedView = new URLSearchParams(location.search).get("view");
if (requestedView && presets[requestedView]) {
  setCamera(requestedView);
  if (requestedView === "joint" || requestedView === "throat") controls.target.set(0, 11.4, 12.2);
  if (requestedView === "shield") controls.target.set(-38.6, 8.2, 17.4);
  if (requestedView === "intake") controls.target.set(-16, 12, 14);
  controls.update();
}
const requestedIntake = new URLSearchParams(location.search).get("intake");
if (requestedIntake) engine.setIntake(requestedIntake);

function fillTopStats() {
  document.querySelector("#top-stats").innerHTML = [
    ["Power", `${ENGINE.powerHp} hp`],
    ["Torque", `${ENGINE.torqueLbFt} lb-ft`],
    ["Displacement", "2.5 L"],
    ["Layout", "Boxer-4"],
  ]
    .map(([label, value]) => `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`)
    .join("");
}

function fillControls() {
  const modes = [
    ["assembled", "Assembled"],
    ["exploded", "Exploded"],
    ["xray", "X-ray"],
    ["internals", "Internals"],
  ];
  document.querySelector("#view-modes").innerHTML = modes
    .map(([id, label], index) => `<button type="button" data-mode="${id}" class="${index === 0 ? "active" : ""}">${label}</button>`)
    .join("");

  document.querySelector("#camera-presets").innerHTML = Object.keys(presets)
    .map((name) => `<button type="button" data-camera="${name}">${name}</button>`)
    .join("");

  const layers = [
    ["covers", "Valve covers and coils"],
    ["heads", "Cylinder heads"],
    ["block", "Block, pan, mounts"],
    ["internals", "Crank, pistons, cams, valves"],
    ["intake", "Intake and fuel"],
    ["exhaust", "Exhaust and EGR"],
    ["accessories", "Belt drive and cooling"],
    ["timing", "Timing cover and chain"],
  ];
  document.querySelector("#layers").innerHTML = layers
    .map(([id, label]) => `<label><input type="checkbox" data-layer="${id}" checked /> ${label}</label>`)
    .join("");

  document.querySelector("#firing").innerHTML = CYLINDERS.map((cyl) => `<li data-cyl="${cyl.id}">${cyl.id}</li>`).join("");
}

function fillPartTree(filter = "") {
  const query = filter.trim().toLowerCase();
  const entries = Object.entries(PARTS).filter(([, part]) => {
    const hay = `${part.name} ${part.group} ${part.summary}`.toLowerCase();
    return hay.includes(query);
  });
  document.querySelector("#part-tree").innerHTML = entries
    .map(([id, part]) => `<button type="button" data-part="${id}" class="${state.selected === id ? "active" : ""}">${part.name}</button>`)
    .join("");
}

function showPart(id) {
  const part = PARTS[id];
  state.selected = id;
  if (!part) return;
  document.querySelector("#part-detail").innerHTML = `
    <h3>${part.name}</h3>
    <p class="muted">${part.group}</p>
    <p>${part.summary}</p>
    <table class="kv">${part.details.map(([key, value]) => `<tr><th>${key}</th><td>${value}</td></tr>`).join("")}</table>
  `;
  fillPartTree(document.querySelector("#part-search").value);
  highlight(id);
}

function highlight(id) {
  engine.root.traverse((child) => {
    if (!child.isMesh || !child.material || !child.material.emissive) return;
    const active = child.userData.partId === id;
    child.material.emissive.setHex(active ? 0x5a4318 : 0x000000);
    child.material.emissiveIntensity = active ? 0.7 : 0;
  });
}

function fillTabs() {
  document.querySelector("#tab-panels").innerHTML = `
    <div class="tab-panel active" data-panel="specs">
      <div class="spec-grid">
        <article><h3>Identity</h3><p>${ENGINE.vehicle}. Engine ${ENGINE.code}, ${ENGINE.emissions}. ${ENGINE.configuration}.</p></article>
        <article><h3>Output</h3><p>${ENGINE.powerHp} hp at ${ENGINE.powerRpm} rpm and ${ENGINE.torqueLbFt} lb-ft at ${ENGINE.torqueRpm} rpm. Redline shown at ${ENGINE.redlineRpm} rpm.</p></article>
        <article><h3>Dimensions</h3><p>Bore ${ENGINE.boreMm.toFixed(1)} mm, stroke ${ENGINE.strokeMm.toFixed(1)} mm, ${ENGINE.displacementCc} cc (${ENGINE.displacementCi} cu in). Compression ${ENGINE.compression}.</p></article>
        <article><h3>Air and fuel</h3><p>${ENGINE.valvetrain}. ${ENGINE.avcs}. ${ENGINE.fuel}.</p></article>
      </div>
    </div>
    <div class="tab-panel" data-panel="layout">
      <div class="layout-card">
        <p>Viewed as installed in a left-hand-drive Legacy: cylinder 1 is the front cylinder on the passenger side. The crankshaft runs front to back.</p>
      </div>
      <table class="data">
        <thead><tr><th>Cylinder</th><th>Bank</th><th>Position</th><th>Fires</th><th>Code</th></tr></thead>
        <tbody>
          ${CYLINDERS.map((cyl, index) => `<tr><td>${cyl.id}</td><td>${cyl.bank}</td><td>${cyl.position}</td><td>${index + 1} in 1-3-2-4</td><td>${cyl.misfire}</td></tr>`).join("")}
        </tbody>
      </table>
      <table class="data">
        <thead><tr><th>Valve event</th><th>Published range or value</th></tr></thead>
        <tbody>${VALVE_TIMING.map(([key, value]) => `<tr><td>${key}</td><td>${value}</td></tr>`).join("")}</tbody>
      </table>
    </div>
    <div class="tab-panel" data-panel="systems">
      <div class="system-grid">${SYSTEMS.map((item) => `<article><h3>${item.title}</h3><p>${item.body}</p></article>`).join("")}</div>
    </div>
    <div class="tab-panel" data-panel="service">
      <table class="data">
        <thead><tr><th>Item</th><th>2017 Legacy 2.5i figure</th></tr></thead>
        <tbody>${SERVICE.map(([key, value]) => `<tr><td>${key}</td><td>${value}</td></tr>`).join("")}</tbody>
      </table>
    </div>
    <div class="tab-panel" data-panel="car">
      <div class="spec-grid">
        <article><h3>This engine</h3><p>4-cylinder PZEV FB25, factory rated at ${ENGINE.powerHp} hp and ${ENGINE.torqueLbFt} lb-ft. PZEV changes emissions hardware, and the published power stays the same.</p></article>
        <article><h3>Intake</h3><p>${ENGINE.aemPart} is shown by default. AEM’s chassis dyno on a 2017 Legacy 2.5L reported +${ENGINE.aemGainHp} hp at ${ENGINE.aemGainHpRpm} rpm and +${ENGINE.aemGainTq} lb-ft at ${ENGINE.aemGainTqRpm} rpm. Wheel gains vary by car.</p></article>
        <article><h3>Vehicle</h3><p>${ENGINE.transmission}, ${ENGINE.drivetrain}. EPA ${ENGINE.epa}. Base curb weight about ${ENGINE.curbWeightLb} lb. Instrumented 0–60 mph about ${ENGINE.zeroToSixty}.</p></article>
        <article><h3>Model limits</h3><p>Piston motion uses bore, stroke, and a 130.5 mm model rod length. The castings, fasteners, pulleys, intake runners, and valvetrain are drawn as manufactured parts from the published dimensions. This is still a teaching model, and it is not Subaru factory CAD.</p></article>
      </div>
    </div>
  `;
}

function applyMode(mode) {
  document.querySelectorAll("#view-modes button").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });
  const explode = document.querySelector("#explode");
  if (mode === "assembled") {
    state.xray = false;
    explode.value = "0";
  } else if (mode === "exploded") {
    state.xray = false;
    explode.value = "72";
  } else if (mode === "xray") {
    state.xray = true;
    explode.value = "0";
  } else if (mode === "internals") {
    state.xray = true;
    explode.value = "18";
    ["covers", "heads", "intake", "exhaust", "accessories", "timing"].forEach((layer) => {
      const box = document.querySelector(`[data-layer="${layer}"]`);
      if (box) box.checked = false;
      engine.setLayerVisible(layer, false);
    });
    ["block", "internals"].forEach((layer) => {
      const box = document.querySelector(`[data-layer="${layer}"]`);
      if (box) box.checked = true;
      engine.setLayerVisible(layer, true);
    });
  }
  if (mode !== "internals") {
    document.querySelectorAll("[data-layer]").forEach((box) => {
      box.checked = true;
      engine.setLayerVisible(box.dataset.layer, true);
    });
  }
  state.explode = Number(explode.value) / 100;
  document.querySelector("#explode-value").textContent = `${explode.value}%`;
  engine.setXray(state.xray);
  engine.setExplode(state.explode);
}

function bind() {
  document.querySelector("#view-modes").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) applyMode(button.dataset.mode);
  });
  document.querySelector("#camera-presets").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) setCamera(button.dataset.camera);
  });
  document.querySelector("#rpm").addEventListener("input", (event) => {
    state.rpm = Number(event.target.value);
    document.querySelector("#rpm-value").textContent = `${state.rpm} rpm`;
  });
  document.querySelector("#run-toggle").addEventListener("click", () => {
    state.running = !state.running;
    document.querySelector("#run-toggle").textContent = state.running ? "Pause" : "Run";
  });
  document.querySelector("#step-cycle").addEventListener("click", () => {
    state.running = false;
    document.querySelector("#run-toggle").textContent = "Run";
    state.crank += Math.PI / 2;
  });
  document.querySelector("#explode").addEventListener("input", (event) => {
    state.explode = Number(event.target.value) / 100;
    document.querySelector("#explode-value").textContent = `${event.target.value}%`;
    engine.setExplode(state.explode);
  });
  document.querySelector("#clip").addEventListener("input", (event) => {
    const amount = Number(event.target.value) / 100;
    document.querySelector("#clip-value").textContent = amount ? `${event.target.value}%` : "Off";
    engine.setClip(amount, clipPlane);
  });
  document.querySelectorAll("[data-intake]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-intake]").forEach((item) => item.classList.toggle("active", item === button));
      engine.setIntake(button.dataset.intake);
      engine.setExplode(state.explode);
    });
  });
  document.querySelector("#layers").addEventListener("change", (event) => {
    const box = event.target.closest("[data-layer]");
    if (box) engine.setLayerVisible(box.dataset.layer, box.checked);
  });
  document.querySelector("#part-tree").addEventListener("click", (event) => {
    const button = event.target.closest("[data-part]");
    if (button) showPart(button.dataset.part);
  });
  document.querySelector("#part-search").addEventListener("input", (event) => fillPartTree(event.target.value));
  document.querySelector(".tabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");
    if (!button) return;
    document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab === button));
    document.querySelectorAll(".tab-panel").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === button.dataset.tab));
  });

  let down = null;
  canvas.addEventListener("pointerdown", (event) => {
    down = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!down) return;
    const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
    down = null;
    if (moved > 4) return;
    const hit = pick(event);
    if (hit) showPart(hit);
  });
  canvas.addEventListener("pointermove", (event) => {
    const hit = pick(event);
    state.hover = hit;
    document.querySelector("#hover-readout").textContent = hit ? PARTS[hit].name : "Drag to orbit · scroll to zoom · click a part";
  });
  canvas.addEventListener("pointerleave", () => {
    state.hover = null;
    document.querySelector("#hover-readout").textContent = "Drag to orbit · scroll to zoom · click a part";
  });
  window.addEventListener("keydown", (event) => {
    if (event.code === "Space") {
      event.preventDefault();
      document.querySelector("#run-toggle").click();
    }
  });
  window.addEventListener("resize", resize);
}

function pick(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(engine.root, true);
  const hit = hits.find((item) => item.object.userData.partId && item.object.visible);
  return hit ? hit.object.userData.partId : null;
}

function updateHud(states) {
  const crankDeg = ((THREE.MathUtils.radToDeg(state.crank) % 720) + 720) % 720;
  const active = states.find((item) => item.firing);
  document.querySelector("#cycle-readout").textContent = active
    ? `Crank ${crankDeg.toFixed(0)}° · cylinder ${active.id} firing · ${active.stroke}`
    : `Crank ${crankDeg.toFixed(0)}° · ${states.map((item) => `${item.id}:${item.stroke[0]}`).join(" ")}`;
  document.querySelectorAll("#firing li").forEach((item) => {
    const cyl = states.find((entry) => String(entry.id) === item.dataset.cyl);
    item.classList.toggle("hot", Boolean(cyl?.firing));
    item.title = cyl ? `${cyl.stroke}` : "";
  });
}

const clock = new THREE.Clock();

function frame() {
  const dt = clock.getDelta();
  if (state.running) {
    state.crank += (state.rpm / 60) * Math.PI * 2 * dt;
  }
  const states = engine.update(state.crank);
  engine.setExplode(state.explode);
  updateHud(states);
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

fillTopStats();
fillControls();
fillPartTree();
fillTabs();
bind();
resize();
showPart("block");
frame();
