export function product(a, b) {
  const out = new Float32Array(16);

  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;

      for (let n = 0; n < 4; n++) sum += a[n * 4 + row] * b[column * 4 + n];

      out[column * 4 + row] = sum;
    }
  }

  return out;
}

export function perspective(fov, ratio, near, far) {
  const scale = 1 / Math.tan(fov / 2);
  const depth = 1 / (near - far);
  
  return new Float32Array([
    scale / ratio, 0, 0, 0,
    0, scale, 0, 0,
    0, 0, (near + far) * depth, -1,
    0, 0, 2 * near * far * depth, 0
  ]);
}

export function camera(eye) {
  const length = Math.hypot(...eye);
  const forward = eye.map(v => v / length);
  const rightLength = Math.hypot(forward[0], forward[2]);
  const right = [forward[2] / rightLength, 0, -forward[0] / rightLength];
  const up = [
    forward[1] * right[2],
    forward[2] * right[0] - forward[0] * right[2],
    -forward[1] * right[0]
  ];

  return new Float32Array([
    right[0], up[0], forward[0], 0,
    right[1], up[1], forward[1], 0,
    right[2], up[2], forward[2], 0,
    -dot(right, eye), -dot(up, eye), -dot(forward, eye), 1
  ]);
}

function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

export function rotation(x, y) {
  const cx = Math.cos(x), sx = Math.sin(x);
  const cy = Math.cos(y), sy = Math.sin(y);
  const aroundX = new Float32Array([
    1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1
  ]);
  const aroundY = new Float32Array([
    cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1
  ]);

  return product(aroundY, aroundX);
}

export function translation(x, y, z) {
  return new Float32Array([
    1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1
  ]);
}

export function transformPoint(matrix, xyz) {
  const [x, y, z] = xyz;
  
  return [
    matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
    matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
    matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]
  ];
}
