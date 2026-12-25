// Камера всегда смотрит под одним углом, поэтому символы земли лежат ровными строками.
const YAW = 0.42, PITCH = 0.66;
const cy = Math.cos(YAW), sy = Math.sin(YAW), cp = Math.cos(PITCH), sp = Math.sin(PITCH);
export const CAM = { right: [cy, 0, -sy], fwd: [-sy, 0, -cy], up: [-sy * sp, cp, -cy * sp], dir: [-sy * cp, -sp, -cy * cp] };
export const MOON = [-0.62, 0.7, 0.35];
