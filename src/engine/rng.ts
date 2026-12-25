/**
 * Mulberry32: a fast 32-bit seeded PRNG. Returns values in [0, 1).
 * The same seed always produces the same sequence, which makes
 * "Re-roll Seed" and unit tests reproducible.
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Mix two integers into a new 32-bit seed. */
export function mixSeed(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt | 0, 0x9e3779b9)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return (x ^ (x >>> 16)) >>> 0
}

export function randomSeed(): number {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    const buffer = new Uint32Array(1)
    crypto.getRandomValues(buffer)
    return buffer[0] >>> 0
  }
  return (Math.random() * 0xffffffff) >>> 0
}
