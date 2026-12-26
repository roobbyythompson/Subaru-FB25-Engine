export const ENGINE = {
  vehicle: "2017 Subaru Legacy 2.5i",
  code: "FB25",
  emissions: "PZEV · LEV III / SULEV 30",
  configuration: "Horizontally opposed flat-four, liquid cooled",
  displacementCc: 2498,
  displacementCi: 152.4,
  boreMm: 94.0,
  strokeMm: 90.0,
  compression: "10.3:1",
  valvetrain: "DOHC, 16 valves, timing chain",
  avcs: "Intake AVCS only",
  fuel: "Sequential multi-port injection, regular 87 AKI",
  powerHp: 175,
  powerRpm: 5800,
  torqueLbFt: 174,
  torqueRpm: 4000,
  redlineRpm: 6000,
  idleRpm: 675,
  idleNote: "CVT, P or N, no load, ±100 rpm",
  firingOrder: "1-3-2-4",
  ignitionTiming: "16° ± 10° BTDC at idle",
  oil: "0W-20 synthetic, ILSAC GF-5",
  oilWithFilterQt: 5.1,
  oilWithoutFilterQt: 4.9,
  oilOverhaulQt: 6.0,
  coolant: "Subaru Super Coolant",
  coolantCvtQt: 8.2,
  sparkPlug: "NGK SILZKAR7B11",
  sparkGapMm: "1.0–1.1",
  sparkTorqueNm: 18,
  compressionKpa: "1,050–1,400",
  transmission: "Lineartronic CVT",
  drivetrain: "Symmetrical all-wheel drive",
  epa: "25 city / 34 highway / 29 combined",
  curbWeightLb: 3470,
  zeroToSixty: "9.1–9.4 s instrumented",
  aemGainHp: 5.8,
  aemGainHpRpm: 5800,
  aemGainTq: 5.4,
  aemGainTqRpm: 4100,
  aemPart: "AEM 21-856C",
};

export const CYLINDERS = [
  { id: 1, bank: "Right / passenger", position: "Front", fireDeg: 0, misfire: "P0301" },
  { id: 2, bank: "Left / driver", position: "Front", fireDeg: 360, misfire: "P0302" },
  { id: 3, bank: "Right / passenger", position: "Rear", fireDeg: 180, misfire: "P0303" },
  { id: 4, bank: "Left / driver", position: "Rear", fireDeg: 540, misfire: "P0304" },
];

export const VALVE_TIMING = [
  ["Intake opens, max retard", "ATDC 16°"],
  ["Intake opens, min advance", "BTDC 39°"],
  ["Intake closes, max retard", "ABDC 80°"],
  ["Intake closes, min advance", "ABDC 25°"],
  ["Exhaust opens", "BBDC 35°"],
  ["Exhaust closes", "ATDC 13°"],
  ["Intake cam clearance", "0.13 mm"],
  ["Exhaust cam clearance", "0.22 mm"],
];

export const MODEL_NOTES = {
  rodLengthMm: 130.5,
  rodNote:
    "Connecting-rod length is a model dimension used for piston motion. It is not a published 2017 Legacy service figure.",
};

export const PARTS = {
  block: {
    name: "Cylinder block",
    group: "Short block",
    summary: "Aluminum open-deck block with cast-iron liners. The two banks sit opposite each other around a central crankshaft.",
    details: [
      ["Material", "Aluminum alloy, cast-iron liners"],
      ["Deck", "Open deck"],
      ["Bore", "94.0 mm"],
      ["Block height", "205.0 mm standard"],
      ["Deck warpage limit", "0.025 mm"],
    ],
  },
  liner: {
    name: "Cylinder liner",
    group: "Short block",
    summary: "Cast-iron sleeve that forms the 94 mm bore. Piston-to-liner clearance is tightly controlled.",
    details: [
      ["Bore, mark A", "94.005–94.015 mm"],
      ["Bore, mark B", "93.995–94.005 mm"],
      ["Piston clearance", "0.015–0.035 mm"],
    ],
  },
  crankshaft: {
    name: "Crankshaft",
    group: "Short block",
    summary: "Five-main-bearing crank. Opposing pistons reach the outer end of the bore together, which is the boxer motion.",
    details: [
      ["Stroke", "90.0 mm"],
      ["Main journal", "67.985–68.009 mm"],
      ["Rod journal", "47.976–48.000 mm"],
      ["End play", "0.130–0.308 mm"],
      ["Reluctor", "Rear of the crankshaft"],
    ],
  },
  piston: {
    name: "Piston",
    group: "Short block",
    summary: "Hypereutectic-style piston with two compression rings and one oil ring. Crown shape sets the 10.3:1 compression ratio on this generation.",
    details: [
      ["Grade A diameter", "93.980–93.990 mm"],
      ["Rings", "2 compression, 1 oil"],
      ["Compression ratio", "10.3:1"],
    ],
  },
  rod: {
    name: "Connecting rod",
    group: "Short block",
    summary: "Links the piston pin to the crank pin. Rod side clearance and bearing oil clearance are service items at overhaul.",
    details: [
      ["Side clearance", "0.070–0.330 mm"],
      ["Bearing oil clearance", "0.017–0.047 mm"],
      ["Model rod length", "130.5 mm, illustrative"],
    ],
  },
  oilPan: {
    name: "Oil pan",
    group: "Lubrication",
    summary: "Shallow pan under the crankcase. The FB pan is smaller than the earlier EJ pan and holds a magnet for metallic debris.",
    details: [
      ["Oil", "0W-20"],
      ["Capacity with filter", "5.1 US qt / 4.8 L"],
      ["Capacity without filter", "4.9 US qt / 4.6 L"],
      ["Overhaul capacity", "6.0 US qt / 5.7 L"],
    ],
  },
  oilFilter: {
    name: "Oil filter",
    group: "Lubrication",
    summary: "Spin-on filter in the oil circuit. After the filter, oil feeds the crank and both banks, including the intake AVCS actuators.",
    details: [
      ["Oil spec", "0W-20 synthetic"],
      ["Change interval", "Follow the maintenance booklet; check level between changes"],
    ],
  },
  headRight: {
    name: "Right cylinder head",
    group: "Cylinder heads",
    summary: "Passenger-side head for cylinders 1 and 3. Intake ports face up toward the manifold; exhaust ports face down.",
    details: [
      ["Cylinders", "1 front, 3 rear"],
      ["Valves", "4 per cylinder"],
      ["Head height", "98.5 mm standard"],
      ["Warpage limit", "0.035 mm"],
    ],
  },
  headLeft: {
    name: "Left cylinder head",
    group: "Cylinder heads",
    summary: "Driver-side head for cylinders 2 and 4. The EGR pipe is mounted on this bank.",
    details: [
      ["Cylinders", "2 front, 4 rear"],
      ["Valves", "4 per cylinder"],
      ["EGR", "Pipe on the left bank"],
    ],
  },
  camIntake: {
    name: "Intake camshaft",
    group: "Valvetrain",
    summary: "Chain-driven intake cam with AVCS phaser. Intake AVCS advances or retards only the intake cam on this North American FB25.",
    details: [
      ["Drive", "Timing chain, half crank speed"],
      ["AVCS", "Intake only"],
      ["Lobe height", "40.77–40.87 mm"],
      ["Journal", "25.946–25.963 mm"],
    ],
  },
  camExhaust: {
    name: "Exhaust camshaft",
    group: "Valvetrain",
    summary: "Chain-driven exhaust cam. On the 2017 Legacy 2.5L this cam does not have AVCS.",
    details: [
      ["Drive", "Timing chain, half crank speed"],
      ["AVCS", "None on this engine"],
      ["Lobe height", "40.15–40.25 mm"],
    ],
  },
  valveIntake: {
    name: "Intake valve",
    group: "Valvetrain",
    summary: "Two intake valves per cylinder, opened by the intake cam through roller rockers.",
    details: [
      ["Overall length", "103.3 mm"],
      ["Stem diameter", "5.455–5.470 mm"],
      ["Seat angle", "45°"],
    ],
  },
  valveExhaust: {
    name: "Exhaust valve",
    group: "Valvetrain",
    summary: "Two exhaust valves per cylinder. Exhaust valves run hotter and use a slightly larger stem clearance.",
    details: [
      ["Overall length", "94.1 mm"],
      ["Stem diameter", "5.445–5.460 mm"],
      ["Seat angle", "45°"],
    ],
  },
  rocker: {
    name: "Roller rocker",
    group: "Valvetrain",
    summary: "FB engines use roller rocker arms rather than the bucket lifters of the earlier EJ25.",
    details: [["Actuation", "Cam lobe to roller rocker to valve"]],
  },
  valveCover: {
    name: "Valve cover",
    group: "Cylinder heads",
    summary: "Covers the cams and rockers. Crankcase ventilation connections sit at the top of the cover, with a crossover from the right bank.",
    details: [["PCV", "Connections at the top of the cover"]],
  },
  timingCover: {
    name: "Timing chain cover",
    group: "Timing",
    summary: "Front cover over the chain drive. The FB uses a chain instead of the EJ timing belt.",
    details: [
      ["Drive", "Maintenance-free timing chain"],
      ["Cam speed", "Half of crankshaft speed"],
    ],
  },
  chain: {
    name: "Timing chain",
    group: "Timing",
    summary: "Drives both intake and exhaust cams on each bank from the crank sprocket. Guides and a tensioner keep the chain located.",
    details: [["Replacement interval", "No published routine interval"]],
  },
  avcs: {
    name: "Intake AVCS actuator",
    group: "Valvetrain",
    summary: "Oil-controlled phaser on each intake cam. It changes intake timing for torque, economy, and emissions.",
    details: [
      ["Control", "Oil control valve"],
      ["Exhaust AVCS", "Not used on 2017 Legacy 2.5L"],
    ],
  },
  intakeManifold: {
    name: "Intake manifold",
    group: "Intake",
    summary: "Resin manifold on top of the engine. Tumble generator valves are integrated in the intake path.",
    details: [
      ["TGV", "Integrated with the intake assembly"],
      ["Fuel", "Port injection at the runners"],
    ],
  },
  tgv: {
    name: "Tumble generator valve",
    group: "Intake",
    summary: "Butterfly that changes intake flow at low load to strengthen tumble in the chamber, then opens for higher airflow.",
    details: [["Purpose", "Cold-start and light-load mixture motion"]],
  },
  throttle: {
    name: "Electronic throttle body",
    group: "Intake",
    summary: "Drive-by-wire throttle at the front of the intake manifold.",
    details: [["Control", "Electronic throttle control"]],
  },
  injector: {
    name: "Fuel injector",
    group: "Fuel",
    summary: "Port injector aimed at the intake port. This 2017 FB25 is multi-port injected, not direct injected.",
    details: [["System", "Sequential multi-port injection"]],
  },
  fuelRail: {
    name: "Fuel rail",
    group: "Fuel",
    summary: "Feeds the two injectors on each bank.",
    details: [["Banks", "One rail per side"]],
  },
  coil: {
    name: "Ignition coil",
    group: "Ignition",
    summary: "Coil-on-plug ignition, one coil per cylinder.",
    details: [
      ["Firing order", "1-3-2-4"],
      ["Idle timing", "16° ± 10° BTDC"],
    ],
  },
  sparkPlug: {
    name: "Spark plug",
    group: "Ignition",
    summary: "Long-reach iridium plug in the center of each chamber.",
    details: [
      ["Plug", "NGK SILZKAR7B11"],
      ["Gap", "1.0–1.1 mm"],
      ["Torque", "18 N·m"],
    ],
  },
  exhaustManifold: {
    name: "Exhaust manifold",
    group: "Exhaust",
    summary: "Collects exhaust from the underside of each head and feeds the catalytic converter.",
    details: [["Layout", "One manifold per bank"]],
  },
  catalyst: {
    name: "Catalytic converter",
    group: "Exhaust",
    summary: "PZEV converter with a higher precious-metal load than a federal-only converter. It is part of the emissions hardware, and the factory power rating stays 175 hp.",
    details: [
      ["Certification", "PZEV / SULEV 30"],
      ["Power effect", "Factory rating unchanged"],
    ],
  },
  egr: {
    name: "EGR cooler and pipe",
    group: "Emissions",
    summary: "Water-cooled exhaust-gas recirculation. The EGR pipe is mounted on the left bank.",
    details: [["Cooling", "Engine coolant"]],
  },
  waterPump: {
    name: "Water pump",
    group: "Cooling",
    summary: "Circulates coolant through the block, heads, and radiator.",
    details: [
      ["Coolant", "Subaru Super Coolant"],
      ["CVT capacity", "8.2 US qt / 7.8 L"],
    ],
  },
  thermostat: {
    name: "Thermostat housing",
    group: "Cooling",
    summary: "On the FB, the thermostat is housed in the oil-pan extension case, and the lower radiator hose connects there.",
    details: [["Cap pressure", "14–18 psi"]],
  },
  alternator: {
    name: "Alternator",
    group: "Accessories",
    summary: "Front accessory driven by the serpentine belt. The lower alternator bolt has to come out before the intake manifold can be removed.",
    details: [["Output", "110 A"]],
  },
  compressor: {
    name: "A/C compressor",
    group: "Accessories",
    summary: "Belt-driven compressor with a speed sensor. The ECM can switch the compressor off if its speed falls well behind engine speed.",
    details: [["Refrigerant", "HFO-1234yf, about 1.00 lb"]],
  },
  balancer: {
    name: "Crank pulley / harmonic balancer",
    group: "Accessories",
    summary: "Front pulley that drives the accessory belt. The crank bolt cover and O-ring seal this joint.",
    details: [["Belt", "Serpentine accessory belt"]],
  },
  stockAirbox: {
    name: "Stock air box",
    group: "Intake",
    summary: "Factory air cleaner housing and paper filter ahead of the throttle body.",
    details: [["Filter", "Replaceable paper element"]],
  },
  aemIntake: {
    name: "AEM cold air intake",
    group: "Intake",
    summary: "AEM 21-856C for the 2017–2019 Legacy 2.5L. The Dryflow 21-2027DK filter sits in the stock air-box space under the formed 20-8640 heat shield. The gunmetal mandrel-bent tube 2-1592-1C rises through the shield, runs above the engine, and seats in the hump coupler on the throttle body.",
    details: [
      ["Part", "AEM 21-856C"],
      ["Tube", "2-1592-1C, gunmetal powder-coated aluminum"],
      ["Heat shield", "20-8640, with edge trim and rubber mount"],
      ["Filter", "Dryflow 21-2027DK, 7 in tall, 6.25 in base, 5.25 in top, oil-free"],
      ["Coupler", "Hump hose 08185, 2.75 in × 2.5 in"],
      ["AEM dyno", "+5.8 hp at 5,800 rpm, +5.4 lb-ft at 4,100 rpm"],
      ["Test car", "2017 Legacy 2.5L, chassis dyno"],
      ["Emissions", "Not legal for sale or use in California"],
    ],
  },
  maf: {
    name: "Mass airflow sensor",
    group: "Intake",
    summary: "Measures intake air so the ECM can meter fuel. It mounts in the intake tube on both the stock box and the AEM kit.",
    details: [["Location", "Intake tube ahead of the throttle"]],
  },
  pcv: {
    name: "PCV / crankcase ventilation",
    group: "Emissions",
    summary: "Routes crankcase vapor back into the intake. Connections are on the valve covers, with a right-bank crossover.",
    details: [["Service", "Keep hoses sealed; a leak can set fuel-trim faults"]],
  },
  mount: {
    name: "Engine mount",
    group: "Mounting",
    summary: "Supports the engine in the subframe. The boxer sits low and longitudinal, with the crankshaft running front to back.",
    details: [["Orientation", "Longitudinal, crankshaft front to rear"]],
  },
};

export const SYSTEMS = [
  {
    title: "Boxer layout",
    body: "The crankshaft runs front to back. Cylinders 1 and 3 are on the passenger bank; 2 and 4 are on the driver bank. Opposing pistons move outward together, which cancels much of the primary shake of an upright four.",
  },
  {
    title: "Four-stroke cycle",
    body: "Each cylinder fires once every two crank revolutions. Firing order is 1-3-2-4, 180 crank degrees apart. While one cylinder is on the power stroke, the opposite-phase pair is on exhaust or compression.",
  },
  {
    title: "Intake AVCS and TGV",
    body: "North American 2017 Legacy 2.5L engines use intake AVCS only. Tumble generator valves in the intake path close at light load to speed up mixture motion, then open when the engine needs more air.",
  },
  {
    title: "PZEV hardware",
    body: "PZEV was standard on the 2017 Legacy 2.5i. The difference is emissions hardware and calibration: converter, evaporative system, and ECM. Subaru rated the engine at 175 hp and 174 lb-ft either way.",
  },
  {
    title: "Lubrication",
    body: "The engine takes 0W-20. Capacity is 5.1 quarts with a filter. Check the level regularly; some FB25 engines use oil, and a low level is hard on the chain, cams, and bearings.",
  },
  {
    title: "AEM intake on this car",
    body: "AEM published a chassis-dyno gain of 5.8 hp and 5.4 lb-ft on a 2017 Legacy 2.5L with kit 21-856C. That is a small top-end change. The CVT and the car’s weight still dominate acceleration.",
  },
];

export const SERVICE = [
  ["Engine oil", "0W-20, 5.1 qt with filter"],
  ["Spark plugs", "NGK SILZKAR7B11, 60,000 mile interval, 18 N·m"],
  ["Coolant", "Subaru Super Coolant, 8.2 qt on CVT models"],
  ["Idle, CVT", "675 ± 100 rpm in P or N"],
  ["Compression", "1,050–1,400 kPa at 200–300 rpm"],
  ["Timing drive", "Chain, no routine replacement interval"],
  ["Fuel", "Regular unleaded, 87 AKI or higher"],
  ["Radiator cap", "14–18 psi"],
];
