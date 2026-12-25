import * as THREE from "three";

export function roundedRect(width, height, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

export function extrude(shape, depth, bevel = 0.12) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

export function casting(width, height, depth, radius = 0.6) {
  return extrude(roundedRect(width, height, radius), depth, Math.min(0.16, radius * 0.25));
}

export function lathe(points, segments = 48) {
  return new THREE.LatheGeometry(
    points.map(([radius, y]) => new THREE.Vector2(radius, y)),
    segments,
  );
}

export function pulley(radius, width, grooves = 6) {
  const half = width / 2;
  const points = [[0.18, -half]];
  points.push([radius * 0.72, -half], [radius * 0.78, -half + 0.08]);
  for (let i = 0; i < grooves; i += 1) {
    const y = -half + 0.16 + (i * (width - 0.32)) / Math.max(grooves - 1, 1);
    points.push([radius, y], [radius - 0.16, y + 0.05]);
  }
  points.push([radius * 0.78, half - 0.08], [radius * 0.72, half], [0.18, half]);
  return lathe(points, 56);
}

export function damper() {
  return lathe(
    [
      [0.2, -0.85],
      [3.3, -0.85],
      [3.55, -0.62],
      [4.15, -0.5],
      [4.55, -0.38],
      [4.35, -0.22],
      [4.55, -0.08],
      [4.35, 0.06],
      [4.55, 0.2],
      [4.35, 0.34],
      [4.55, 0.48],
      [4.15, 0.62],
      [3.4, 0.78],
      [1.5, 0.9],
      [0.2, 0.9],
    ],
    64,
  );
}

export function beltRibbon(curve, width, thickness, segments = 220) {
  const positions = [];
  const indices = [];
  const halfW = width / 2;
  const halfT = thickness / 2;
  const widthDir = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segments; i += 1) {
    const point = curve.getPointAt(i / segments);
    const tangent = curve.getTangentAt(i / segments).normalize();
    const thickDir = new THREE.Vector3().crossVectors(tangent, widthDir).normalize();
    const corners = [
      [halfW, halfT],
      [-halfW, halfT],
      [-halfW, -halfT],
      [halfW, -halfT],
    ];
    corners.forEach(([w, t]) => {
      positions.push(
        point.x + widthDir.x * w + thickDir.x * t,
        point.y + widthDir.y * w + thickDir.y * t,
        point.z + widthDir.z * w + thickDir.z * t,
      );
    });
  }

  for (let i = 0; i < segments; i += 1) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let edge = 0; edge < 4; edge += 1) {
      const next = (edge + 1) % 4;
      indices.push(a + edge, b + edge, a + next, a + next, b + edge, b + next);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function helix(radius, height, turns, tube = 0.08) {
  const points = [];
  const steps = Math.max(24, Math.round(turns * 16));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, (t - 0.5) * height, Math.sin(angle) * radius));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, tube, 6, false);
}

export function camLobe() {
  const shape = new THREE.Shape();
  shape.moveTo(0.95, 0);
  shape.bezierCurveTo(0.95, 0.72, 0.42, 1.05, 0, 1.42);
  shape.bezierCurveTo(-0.42, 1.05, -0.95, 0.72, -0.95, 0);
  shape.bezierCurveTo(-0.95, -0.62, -0.48, -0.95, 0, -0.95);
  shape.bezierCurveTo(0.48, -0.95, 0.95, -0.62, 0.95, 0);
  return extrude(shape, 0.72, 0.04);
}
