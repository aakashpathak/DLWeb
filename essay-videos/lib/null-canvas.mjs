// A canvas context that keeps track of the transform and paints nothing, so a scene can be read without being rendered.
export class NullContext {
  constructor() {
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack = [];
    this.globalAlpha = 1;
  }
  save() {
    this.stack.push([this.m, this.globalAlpha]);
  }
  restore() {
    const s = this.stack.pop();
    if (s) [this.m, this.globalAlpha] = s;
  }
  mul(a, b, c, d, e, f) {
    const [A, B, C, D, E, F] = this.m;
    this.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
  }
  translate(x, y) {
    this.mul(1, 0, 0, 1, x, y);
  }
  scale(x, y) {
    this.mul(x, 0, 0, y, 0, 0);
  }
  rotate(r) {
    const c = Math.cos(r),
      s = Math.sin(r);
    this.mul(c, s, -s, c, 0, 0);
  }
  transform(...a) {
    this.mul(...a);
  }
  setTransform(a, b, c, d, e, f) {
    this.m = [a, b, c, d, e, f];
  }
  resetTransform() {
    this.m = [1, 0, 0, 1, 0, 0];
  }
  getTransform() {
    const [a, b, c, d, e, f] = this.m;
    return { a, b, c, d, e, f };
  }
  createLinearGradient() {
    return { addColorStop() {} };
  }
  createRadialGradient() {
    return { addColorStop() {} };
  }
  createConicGradient() {
    return { addColorStop() {} };
  }
}
for (const n of [
  'beginPath',
  'closePath',
  'moveTo',
  'lineTo',
  'arc',
  'arcTo',
  'ellipse',
  'rect',
  'roundRect',
  'quadraticCurveTo',
  'bezierCurveTo',
  'fill',
  'stroke',
  'clip',
  'fillRect',
  'strokeRect',
  'clearRect',
  'drawImage',
  'setLineDash',
  'fillText',
  'strokeText',
])
  NullContext.prototype[n] = function () {};
