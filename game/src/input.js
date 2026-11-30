// Emberwild — hands on the game: keyboard movement, mouse aiming, hotbar keys,
// and the discrete presses (eat, start, restart) the loop consumes each frame.

export function attachInput(canvas) {
  const input = {
    held: new Set(), // keys held down, by KeyboardEvent.code
    pressed: new Set(), // keys pressed since the last frame was consumed
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
  };

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.held.add(event.code);
  });
  window.addEventListener('keyup', (event) => input.held.delete(event.code));
  window.addEventListener('blur', () => input.held.clear());

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.clickX = p.x;
    input.mouse.clickY = p.y;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

/** Movement from WASD or the arrow keys, as a -1..1 vector. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.held.has('KeyA') || input.held.has('ArrowLeft')) x -= 1;
  if (input.held.has('KeyD') || input.held.has('ArrowRight')) x += 1;
  if (input.held.has('KeyW') || input.held.has('ArrowUp')) y -= 1;
  if (input.held.has('KeyS') || input.held.has('ArrowDown')) y += 1;
  return { x, y };
}

/** The hotbar selection a pressed number key names, or null. */
export function pressedSelect(input) {
  if (input.pressed.has('Digit1')) return 'axe';
  if (input.pressed.has('Digit2')) return 'campfire';
  if (input.pressed.has('Digit3')) return 'wall';
  if (input.pressed.has('Digit4')) return 'torch';
  return null;
}

/** Clear the per-frame presses after the loop has read them. */
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
