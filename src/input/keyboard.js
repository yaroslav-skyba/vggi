import { limit } from '../math/uv-operations.js';

export function attachPivotKeyboard(element, getPivot, onMove, onSwitch) {
  const allowed = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyQ']);

  function handle(event) {
    if (!allowed.has(event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target?.isContentEditable) return;
    if (event.target instanceof HTMLInputElement &&
        !['range', 'checkbox'].includes(event.target.type)) return;
    if (event.target instanceof HTMLTextAreaElement) return;

    event.preventDefault();
    if (event.code === 'KeyQ') {
      if (!event.repeat) onSwitch();
      return;
    }

    const [u, v] = getPivot();
    const increment = 0.02;
    const updates = {
      KeyA: [-increment, 0],
      KeyD: [increment, 0],
      KeyW: [0, increment],
      KeyS: [0, -increment]
    };
    const [du, dv] = updates[event.code];
    onMove(limit(u + du, 0.02, 0.98), limit(v + dv, 0.02, 0.98));
  }

  element.addEventListener('keydown', handle);
  return () => element.removeEventListener('keydown', handle);
}
