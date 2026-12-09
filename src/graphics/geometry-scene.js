import { compileProgram, sendMeshToGpu, bindVertexFormat, loadImageMap } from './gpu-resources.js';
import { createConePatchMesh, pointOnCone } from '../geometry/cone-patches.js';
import { product, perspective, camera, rotation, translation, transformPoint } from '../math/matrices.js';
import { surfaceVertexShader, surfaceFragmentShader, pointVertexShader, pointFragmentShader } from './material-programs.js';
import { turnUV } from '../math/uv-operations.js';

function beaconMesh() {
  const positions = [];
  const triangles = [];
  const rows = 12;
  const columns = 20;
  for (let row = 0; row <= rows; row++) {
    const latitude = Math.PI * row / rows;
    for (let col = 0; col <= columns; col++) {
      const longitude = Math.PI * 2 * col / columns;
      positions.push(
        Math.sin(latitude) * Math.cos(longitude),
        Math.sin(latitude) * Math.sin(longitude),
        Math.cos(latitude)
      );
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col;
      const b = a + columns + 1;
      triangles.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { vertices: new Float32Array(positions), triangles: new Uint16Array(triangles) };
}

export class GeometryScene {
  constructor(canvas, setStatus) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { antialias: true });
    if (!this.gl) throw new Error('WebGL is unavailable in this browser');
    this.gl.enable(this.gl.DEPTH_TEST);
    this.subject = compileProgram(this.gl, surfaceVertexShader, surfaceFragmentShader);
    this.beacon = compileProgram(this.gl, pointVertexShader, pointFragmentShader);
    this.lightMesh = sendMeshToGpu(this.gl, beaconMesh());
    this.pivotShader = compileProgram(this.gl, pointVertexShader, pointFragmentShader);
    this.pivot = { u: 0.42, v: 0.48, side: 1 };
    this.mesh = null;
    this.options = {
      along: 32, across: 48, textureAngle: 0,
      showColor: true, showGloss: true, showBump: true,
      paused: false, samplingScale: 1
    };
    this.turnX = -0.55;
    this.turnY = -0.75;
    this.distance = 8.5;
    this.setStatus = setStatus;
    this.textureHandles = [];
    this.bindPointer();
    this.updateMesh();
  }

  async loadMaps() {
    const gl = this.gl;
    const files = ['color.png', 'shine.png', 'bump.png'];
    for (let i = 0; i < files.length; i++) {
      const texture = await loadImageMap(gl, `./assets/materials/${files[i]}`, i);
      this.textureHandles.push(texture);
      this.setStatus(`Loaded ${i + 1} of ${files.length} material maps`);
    }
    this.setStatus('All three material maps loaded');
  }

  movePivot(u, v) {
    this.pivot.u = u;
    this.pivot.v = v;
  }

  changeSide() {
    this.pivot.side *= -1;
  }

  resetPivot() {
    this.pivot = { u: 0.42, v: 0.48, side: 1 };
    this.options.samplingScale = 1;
  }

  updateMesh() {
    this.mesh?.destroy();
    const data = createConePatchMesh(this.options);
    this.mesh = sendMeshToGpu(this.gl, data);
    this.meshSummary = data.summary;
  }

  setOption(name, value) {
    this.options[name] = value;
    if (['along', 'across', 'textureAngle'].includes(name)) this.updateMesh();
  }

  bindPointer() {
    let start = null;
    this.canvas.addEventListener('pointerdown', e => {
      start = [e.clientX, e.clientY];
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', e => {
      if (!start) return;
      this.turnY += (e.clientX - start[0]) * 0.009;
      this.turnX += (e.clientY - start[1]) * 0.009;
      start = [e.clientX, e.clientY];
    });
    for (const action of ['pointerup', 'pointercancel']) {
      this.canvas.addEventListener(action, () => { start = null; });
    }
    this.canvas.addEventListener('wheel', e => {
      e.preventDefault();
      this.distance = Math.min(14, Math.max(5.5, this.distance + e.deltaY * 0.012));
    }, { passive: false });
  }

  draw(time) {
    const gl = this.gl;
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * (window.devicePixelRatio || 1)));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * (window.devicePixelRatio || 1)));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0.94, 0.94, 0.90, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const projection = perspective(Math.PI / 4, w / h, 0.1, 100);
    const modelView = product(camera([0, 0, this.distance]),
      product(rotation(this.turnX, this.turnY), translation(-2, 0, -0.65)));
    const phase = this.options.paused ? 1.4 : time * 0.00055;
    const lamp = [2 + 4.6 * Math.cos(phase), 4.6 * Math.sin(phase), 2.5];
    const lampView = transformPoint(modelView, lamp);
    this.drawSurface(modelView, projection, lampView);
    this.drawBeacon(modelView, projection, lamp);
    const markerPosition = pointOnCone(this.pivot.u, this.pivot.v, this.pivot.side);
    this.drawPoint(modelView, projection, markerPosition, [0.92, 0.16, 0.40], 0.095, this.pivotShader);
  }

  drawSurface(modelView, projection, lampView) {
    const gl = this.gl;
    const shader = this.subject;
    gl.useProgram(shader.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.mesh.vertices);
    bindVertexFormat(gl, shader, [
      { name: 'position', width: 3, stride: 12, offset: 0 },
      { name: 'smoothNormal', width: 3, stride: 12, offset: 3 },
      { name: 'uvTangent', width: 4, stride: 12, offset: 6 },
      { name: 'uvPosition', width: 2, stride: 12, offset: 10 }
    ]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.mesh.indices);
    gl.uniformMatrix4fv(shader.uniform('modelView'), false, modelView);
    gl.uniformMatrix4fv(shader.uniform('projection'), false, projection);
    gl.uniform3fv(shader.uniform('lampInEyeSpace'), lampView);
    const textures = [
      ['colorSampler', 'showColor'],
      ['glossSampler', 'showGloss'],
      ['bumpSampler', 'showBump']
    ];
    textures.forEach(([sampler, toggle], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.textureHandles[i] || null);
      gl.uniform1i(shader.uniform(sampler), i);
      gl.uniform1i(shader.uniform(toggle), this.options[toggle] ? 1 : 0);
    });
    const rotatedPivot = turnUV([this.pivot.u, this.pivot.v], this.options.textureAngle);
    gl.uniform2fv(shader.uniform('focusUV'), rotatedPivot);
    gl.uniform1f(shader.uniform('samplingScale'), this.options.samplingScale);
    gl.drawElements(gl.TRIANGLES, this.mesh.size, gl.UNSIGNED_SHORT, 0);
  }

  drawBeacon(modelView, projection, position) {
    this.drawPoint(modelView, projection, position, [1.0, 0.82, 0.18], 0.14, this.beacon);
  }

  drawPoint(modelView, projection, position, color, radius, pipeline) {
    const gl = this.gl;
    gl.useProgram(pipeline.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lightMesh.vertices);
    bindVertexFormat(gl, pipeline, [
      { name: 'vertex', width: 3, stride: 3, offset: 0 }
    ]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.lightMesh.indices);
    gl.uniformMatrix4fv(pipeline.uniform('modelView'), false, modelView);
    gl.uniformMatrix4fv(pipeline.uniform('projection'), false, projection);
    gl.uniform3fv(pipeline.uniform('spherePosition'), position);
    gl.uniform1f(pipeline.uniform('sphereSize'), radius);
    gl.uniform3fv(pipeline.uniform('pointColor'), color);
    gl.drawElements(gl.TRIANGLES, this.lightMesh.size, gl.UNSIGNED_SHORT, 0);
  }
}
