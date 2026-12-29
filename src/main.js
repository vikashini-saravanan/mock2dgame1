import { Game } from './game/Game.js';

const canvas = document.getElementById('gameCanvas');

if (!canvas) {
  throw new Error('Could not find #gameCanvas element.');
}

const game = new Game(canvas);
game.start();

// Expose instance lightly for debugging during early phases
window.__mimicShadowMarkets = game;
