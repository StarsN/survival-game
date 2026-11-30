// Emberwild — the front door: boot the canvas, run the loop, and stage the
// deterministic screenshot scenes when the page is opened with ?shot=.

import { VIEW_W, VIEW_H } from './config.js';
import { createGame, step, startGame, restartGame, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './game.js';
import { draw } from './render.js';
import { attachInput, moveVector, pressedSelect, endFrame } from './input.js';
import { unlockAudio, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1337) || 1337;

let game;

if (shotName) {
  // A screenshot scene: stage it synchronously, draw one frame, stop. The
  // frame is identical every time the same shot and seed are opened. Fill the
  // window exactly, so the capture is the game and nothing else.
  document.querySelector('#wrap p')?.remove();
  canvas.style.width = '1280px';
  canvas.style.height = '800px';
  game = stageShot(shotName, seed);
  draw(ctx, game, null);
  document.title = 'shot-ready';
} else {
  game = createGame(seed);
  const input = attachInput(canvas);
  let last = performance.now();

  const cameraOf = () => ({
    x: Math.max(0, Math.min(1408 - VIEW_W, game.player.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(960 - VIEW_H, game.player.y - VIEW_H / 2)),
  });

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    const move = moveVector(input);
    const select = pressedSelect(input);
    const mouse = { x: input.mouse.x, y: input.mouse.y };

    if (game.screen === SCREEN_TITLE && (input.pressed.has('Enter') || input.pressed.has('Space') || input.mouse.clicked)) {
      unlockAudio();
      startGame(game);
    } else if (game.screen === SCREEN_OVER && input.pressed.has('KeyR')) {
      game = restartGame(game);
    } else if (game.screen === SCREEN_PLAY) {
      const cam = cameraOf();
      const stepInput = {
        moveX: move.x,
        moveY: move.y,
        swing: false,
        swingAngle: 0,
        build: null,
        eat: input.pressed.has('KeyE'),
        select,
      };
      if (input.mouse.clicked) {
        unlockAudio();
        const wx = mouse.x + cam.x;
        const wy = mouse.y + cam.y;
        if (game.selected === 'axe') {
          stepInput.swing = true;
          stepInput.swingAngle = Math.atan2(wy - game.player.y, wx - game.player.x);
          sfx.chop();
        } else {
          stepInput.build = { x: wx, y: wy };
        }
      }
      const hpBefore = game.player.hp;
      const invBefore = game.inv.berry + game.inv.shroom;
      step(game, dt, stepInput);
      if (stepInput.eat && game.inv.berry + game.inv.shroom < invBefore) sfx.eat();
      if (game.player.hp < hpBefore && game.player.hurt > 0.4) sfx.hurt();
      if (game.screen === SCREEN_OVER) sfx.wolf();
    }
    endFrame(input);

    draw(ctx, game, mouse);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
