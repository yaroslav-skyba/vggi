import { Stage } from './render/stage.js';

const byId = id => document.getElementById(id);
const status = byId('loadStatus');
const stage = new Stage(byId('viewport'), message => { status.textContent = message; });

const ranges = [
  ['meshU', 'along', 'uCount', Number],
  ['meshV', 'across', 'vCount', Number],
  ['textureRotation', 'textureAngle', 'uvDegrees', Number]
];
for (const [inputId, property, labelId, convert] of ranges) {
  const input = byId(inputId);
  const value = byId(labelId);
  input.addEventListener('input', () => {
    const amount = convert(input.value);
    value.textContent = property === 'textureAngle' ? `${amount}°` : String(amount);
    stage.setOption(property, amount);
  });
}

const toggles = [
  ['colorToggle', 'showColor'],
  ['glossToggle', 'showGloss'],
  ['normalToggle', 'showBump'],
  ['freezeLamp', 'paused']
];
for (const [id, option] of toggles) {
  byId(id).addEventListener('change', event => stage.setOption(option, event.target.checked));
}

function animate(time) {
  stage.draw(time);
  requestAnimationFrame(animate);
}

stage.loadMaps().then(() => requestAnimationFrame(animate)).catch(error => {
  status.textContent = error.message;
  status.classList.add('is-error');
  console.error(error);
});
