import { GeometryScene } from './graphics/geometry-scene.js';
import { attachPivotKeyboard } from './input/keyboard.js';

const element = id => document.getElementById(id);
const feedback = element('loadStatus');
const scene = new GeometryScene(element('viewport'), message => {
  feedback.textContent = message;
});

function showPivot() {
  element('pivotReadout').textContent =
    `U ${scene.pivot.u.toFixed(2)} · V ${scene.pivot.v.toFixed(2)}`;
  element('surfaceReadout').textContent = scene.pivot.side > 0 ? 'Гілка +1' : 'Гілка −1';
}

const sliders = [
  { id: 'meshU', label: 'uCount', setting: 'along', format: n => String(n) },
  { id: 'meshV', label: 'vCount', setting: 'across', format: n => String(n) },
  { id: 'textureRotation', label: 'uvDegrees', setting: 'textureAngle', format: n => `${n}°` },
  { id: 'textureScale', label: 'scaleAmount', setting: 'samplingScale', format: n => `${n.toFixed(2)}×` }
];

for (const item of sliders) {
  const slider = element(item.id);
  slider.addEventListener('input', () => {
    const value = Number(slider.value);
    element(item.label).textContent = item.format(value);
    scene.setOption(item.setting, value);
  });
}

for (const [id, setting] of [
  ['colorToggle', 'showColor'],
  ['glossToggle', 'showGloss'],
  ['normalToggle', 'showBump'],
  ['freezeLamp', 'paused']
]) {
  element(id).addEventListener('change', event => {
    scene.setOption(setting, event.target.checked);
  });
}

function switchSide() {
  scene.changeSide();
  showPivot();
}

element('switchSide').addEventListener('click', switchSide);
element('resetPivot').addEventListener('click', () => {
  scene.resetPivot();
  element('textureScale').value = '1';
  element('scaleAmount').textContent = '1.00×';
  showPivot();
});

attachPivotKeyboard(window, () => [scene.pivot.u, scene.pivot.v],
  (u, v) => { scene.movePivot(u, v); showPivot(); }, switchSide);
showPivot();

function renderFrame(timestamp) {
  scene.draw(timestamp);
  requestAnimationFrame(renderFrame);
}

scene.loadMaps()
  .then(() => requestAnimationFrame(renderFrame))
  .catch(error => {
    feedback.textContent = error.message;
    feedback.classList.add('is-error');
    console.error(error);
  });
