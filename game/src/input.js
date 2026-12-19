// Keyboard and mouse. Arrows or A/D bank, Up/Down climb and descend,
// W/S work the throttle, Space scoops (held) or drops (pressed).
// Moving the mouse steers too; a click drops.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    keys,
    mouseBank: 0,
    mousePitch: 0,
    mouseActiveUntil: 0,
    throttle: 0.62,
    scoopHeld: false,
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') { input.scoopHeld = true; hooks.onSpace?.(); }
    if (e.code === 'Enter') hooks.onEnter?.();
    if (e.code === 'KeyR') hooks.onRestart?.();
    if (e.code === 'KeyP') hooks.onPause?.();
    if (e.code === 'KeyM') hooks.onMute?.();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'Space') input.scoopHeld = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseBank = ((e.clientX - r.left) / r.width - 0.5) * 2;
    input.mousePitch = (0.5 - (e.clientY - r.top) / r.height) * 2;
    input.mouseActiveUntil = performance.now() + 2600;
  });
  canvas.addEventListener('mousedown', () => {
    hooks.onEnter?.();
    input.scoopHeld = true;
    hooks.onSpace?.();
  });
  window.addEventListener('mouseup', () => { input.scoopHeld = false; });

  // Fold the raw devices into the -1..1 controls the flight model reads.
  input.readControls = (dt) => {
    let bank = 0, pitch = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) bank -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) bank += 1;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    if (performance.now() < input.mouseActiveUntil && bank === 0 && pitch === 0) {
      bank = Math.max(-1, Math.min(1, input.mouseBank * 1.5));
      pitch = Math.max(-1, Math.min(1, input.mousePitch * 1.3));
    }
    if (keys.has('KeyW') || keys.has('ShiftLeft')) input.throttle += dt * 0.55;
    if (keys.has('KeyS') || keys.has('ControlLeft')) input.throttle -= dt * 0.55;
    input.throttle = Math.max(0, Math.min(1, input.throttle));
    return { bank, pitch, throttle: input.throttle, scoop: input.scoopHeld };
  };

  return input;
}
