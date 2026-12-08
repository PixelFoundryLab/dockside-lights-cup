// A small seeded random number generator (xorshift32 with a seed scramble):
// the same seed gives the same match, which is what makes the screenshot scenes
// repeatable and the autopilot play the same game every time.

function scramble(seed) {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b) >>> 0;
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b) >>> 0;
  return (a ^ (a >>> 16)) >>> 0 || 0x2545f491;
}

export function createRandom(seed) {
  let state = scramble(seed | 0);
  return function random() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

/** Pick a value in [min, max) from a random function. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of an array at random. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
