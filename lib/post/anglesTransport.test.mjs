// Run with node --experimental-transform-types --test lib/post/anglesTransport.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { AnglesTransport } from "./anglesTransport.ts";

function fixture(t) {
  let tick;
  const previous = globalThis.window;
  globalThis.window = {
    setInterval(fn) {
      tick = fn;
      return 0;
    },
  };
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  const videos = [0, 1].map(() => ({
    readyState: 4,
    paused: true,
    currentTime: 0,
    seeking: false,
    ended: false,
    pause() {
      this.paused = true;
    },
    async play() {
      this.paused = false;
    },
  }));
  let state, elapsed;
  const player = new AnglesTransport(
    videos,
    [
      { rate: 1, offsetMS: 100, hasAudio: false },
      { rate: 1.01, offsetMS: 300, hasAudio: true },
    ],
    7,
    (next, seconds) => {
      state = next;
      elapsed = seconds;
    },
  );
  t.after(() => player.dispose());
  return { player, videos, tick: () => tick(), state: () => state, time: () => elapsed };
}

test("both cameras keep their first frames of progress and seek on a shared clock", (t) => {
  const {
    player,
    videos: [a, b],
    tick,
    time,
    state,
  } = fixture(t);
  player.play();
  assert.ok(a.muted && !b.muted);
  assert.equal(b.playbackRate, 1.01);
  a.currentTime = 0.18;
  b.currentTime = 0.3808;
  tick();
  assert.ok(Math.abs(time() - 0.08) < 0.001);
  assert.equal(state(), "playing");
  a.currentTime = 2;
  b.currentTime = 1.31;
  tick();
  assert.ok(Math.abs(a.currentTime - 1.1) < 0.001);
  player.pause();
  player.seek(3);
  assert.equal(a.currentTime, 3.1);
  assert.ok(Math.abs(b.currentTime - 3.33) < 0.001);
  assert.ok(a.paused && b.paused);
  player.play();
  tick();
  b.ended = true;
  tick();
  assert.equal(state(), "ended");
  assert.ok(a.paused && b.paused);
  player.play();
  assert.equal(a.currentTime, 0.1);
  assert.equal(b.currentTime, 0.3);
});

test("a buffering camera holds its partner, then releases both", (t) => {
  const {
    player,
    videos: [a, b],
    tick,
    state,
  } = fixture(t);
  player.play();
  tick();
  b.readyState = 2;
  tick();
  assert.equal(state(), "buffering");
  assert.ok(a.paused);
  b.readyState = 4;
  tick();
  assert.equal(state(), "playing");
  assert.ok(!a.paused && !b.paused);
  player.fail();
  assert.equal(state(), "failed");
  assert.ok(a.paused && b.paused);
});
