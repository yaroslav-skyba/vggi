const minus = (a, b) => a.map((value, n) => value - b[n]);
const plus = (a, b) => a.map((value, n) => value + b[n]);
const times = (a, scalar) => a.map(value => value * scalar);
const scalar = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const vector = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const magnitude = v => Math.hypot(...v);
const unit = (v, fallback = [0, 0, 1]) => {
  const len = magnitude(v);
  return len > 1e-9 ? times(v, 1 / len) : fallback.slice();
};
const cornerAngle = (a, b) => {
  const l = magnitude(a) * magnitude(b);
  return l < 1e-12 ? 0 : Math.acos(Math.max(-1, Math.min(1, scalar(a, b) / l)));
};

export function createConePatchMesh({ along = 32, across = 48, textureAngle = 0 } = {}) {
  const points = [];
  const mapping = [];
  const faces = [];
  const radians = textureAngle * Math.PI / 180;
  const cosAngle = Math.cos(radians);
  const sinAngle = Math.sin(radians);
  const uvAt = (u, v) => {
    const a = u - 0.5;
    const b = v - 0.5;
    return [0.5 + cosAngle * a - sinAngle * b, 0.5 + sinAngle * a + cosAngle * b];
  };

  const end = [4, 0, 2 / Math.sqrt(3)];
  const onSurface = (u, v, sign) => {
    const foliumY = sign * 2.5426 * 0.5 * v * Math.sqrt((1 - v) / (v + 1 / 3));
    const root = [0, foliumY, 2 * v];
    return plus(times(root, 1 - u), times(end, u));
  };
  const append = (position, tex) => {
    const id = points.length;
    points.push(position);
    mapping.push(tex);
    return id;
  };
  for (const sign of [1, -1]) {
    const start = points.length;
    const cell = (i, j) => start + i * (across + 1) + j;
    for (let i = 0; i < along; i++) {
      const u = i / along;
      for (let j = 0; j <= across; j++) {
        const relativeV = j / across;
        append(onSurface(u, -0.3 + 1.3 * relativeV, sign), uvAt(u, relativeV));
      }
    }
    for (let i = 0; i < along - 1; i++) {
      for (let j = 0; j < across; j++) {
        const a = cell(i, j);
        const b = cell(i + 1, j);
        const c = cell(i + 1, j + 1);
        const d = cell(i, j + 1);
        if (sign > 0) faces.push(a, c, b, a, d, c);
        else faces.push(a, b, c, a, c, d);
      }
    }

    for (let j = 0; j < across; j++) {
      const tip = append(end, uvAt(1, (j + 0.5) / across));
      const left = cell(along - 1, j);
      const right = cell(along - 1, j + 1);
      if (sign > 0) faces.push(left, right, tip);
      else faces.push(left, tip, right);
    }
  }

  const count = points.length;
  const normalSum = Array.from({ length: count }, () => [0, 0, 0]);
  const tangentSum = Array.from({ length: count }, () => [0, 0, 0]);
  const bitangentSum = Array.from({ length: count }, () => [0, 0, 0]);
  let discardedFaces = 0;

  for (let i = 0; i < faces.length; i += 3) {
    const ids = faces.slice(i, i + 3);
    const [p0, p1, p2] = ids.map(id => points[id]);
    const [w0, w1, w2] = ids.map(id => mapping[id]);
    const edge1 = minus(p1, p0);
    const edge2 = minus(p2, p0);
    const facet = vector(edge1, edge2);
    if (magnitude(facet) < 1e-10) { discardedFaces++; continue; }

    const delta1 = minus(w1, w0);
    const delta2 = minus(w2, w0);
    const det = delta1[0] * delta2[1] - delta1[1] * delta2[0];
    const inverse = Math.abs(det) > 1e-12 ? 1 / det : 0;
    const tangent = inverse ? times(minus(times(edge1, delta2[1]), times(edge2, delta1[1])), inverse) : [0, 0, 0];
    const bitangent = inverse ? times(minus(times(edge2, delta1[0]), times(edge1, delta2[0])), inverse) : [0, 0, 0];
    const weights = [
      cornerAngle(edge1, edge2),
      cornerAngle(minus(p0, p1), minus(p2, p1)),
      cornerAngle(minus(p0, p2), minus(p1, p2))
    ];
    ids.forEach((id, corner) => {
      normalSum[id] = plus(normalSum[id], times(unit(facet), weights[corner]));
      tangentSum[id] = plus(tangentSum[id], times(tangent, weights[corner]));
      bitangentSum[id] = plus(bitangentSum[id], times(bitangent, weights[corner]));
    });
  }

  const vertexStride = 12;
  const packed = new Float32Array(count * vertexStride);
  for (let i = 0; i < count; i++) {
    const normal = unit(normalSum[i]);
    let tangent = tangentSum[i];
    if (magnitude(tangent) < 1e-9) {
      tangent = vector([0, 0, 1], normal);
      if (magnitude(tangent) < 1e-9) tangent = vector([0, 1, 0], normal);
    }
    tangent = unit(tangent, [1, 0, 0]);
    const perpendicular = unit(minus(normal, times(tangent, scalar(normal, tangent))), [0, 0, 1]);
    const handedness = scalar(vector(perpendicular, tangent), bitangentSum[i]) < 0 ? -1 : 1;
    packed.set([...points[i], ...normal, ...tangent, handedness, ...mapping[i]], i * vertexStride);
  }
  if (count > 65535) throw new Error('Mesh is too dense for 16-bit indices');
  return {
    vertices: packed,
    triangles: new Uint16Array(faces),
    vertexStride,
    summary: { vertexCount: count, triangleCount: faces.length / 3, discardedFaces }
  };
}

export function pointOnCone(u, normalizedV, side = 1) {
  const v = -0.3 + 1.3 * normalizedV;
  const y = side * 2.5426 * 0.5 * v * Math.sqrt((1 - v) / (v + 1 / 3));
  const base = [0, y, 2 * v];
  const apex = [4, 0, 2 / Math.sqrt(3)];
  return base.map((coordinate, index) =>
    (1 - u) * coordinate + u * apex[index]
  );
}
