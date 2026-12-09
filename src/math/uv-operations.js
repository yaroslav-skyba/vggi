export function turnUV(uv, degrees) {
  const angle = degrees * Math.PI / 180;
  const x = uv[0] - 0.5;
  const y = uv[1] - 0.5;
  return [
    0.5 + x * Math.cos(angle) - y * Math.sin(angle),
    0.5 + x * Math.sin(angle) + y * Math.cos(angle)
  ];
}

export function scaleUV(uv, focus, factor) {
  return [
    focus[0] + factor * (uv[0] - focus[0]),
    focus[1] + factor * (uv[1] - focus[1])
  ];
}

export function limit(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
