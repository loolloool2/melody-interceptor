export const Gesture = Object.freeze({ IDLE: 'idle', WALK: 'walk', LEFT: 'left', RIGHT: 'right' });
const pairs = [[Gesture.WALK, 'index'], [Gesture.LEFT, 'ring'], [Gesture.RIGHT, 'pinky']];
const enter = 0.23;
const release = 0.35;
const separation = 0.08;
const distance = (a, b) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z);
const valid = p => p && [p.x, p.y, p.z].every(Number.isFinite);
const idle = () => ({ action: Gesture.IDLE, hand: null });

export class GestureEngine {
  #active = idle();

  update(hands) {
    const candidates = [];
    for (const hand of hands) {
      if (!['thumb','index','ring','pinky','wrist','middleBase','indexBase','pinkyBase']
        .every(key => valid(hand[key]))) continue;
      const size = (distance(hand.wrist, hand.middleBase) + distance(hand.indexBase, hand.pinkyBase)) / 2;
      if (size <= 1e-6) continue;
      const scores = pairs.map(([action, key]) => ({ action, ratio: distance(hand.thumb, hand[key]) / size }));
      const previous = this.#active.hand === hand.id && scores.find(s => s.action === this.#active.action);
      scores.sort((a,b) => a.ratio-b.ratio);
      const [closest, runnerUp] = scores;
      if (previous && previous.ratio < release) {
        // Cancel when a second finger forms a competing pinch.
        if (scores.some(s => s !== previous && s.ratio < enter)) continue;
        candidates.push({ action: previous.action, hand: hand.id });
      } else if (closest.ratio < enter && runnerUp.ratio >= enter && runnerUp.ratio-closest.ratio >= separation) {
        candidates.push({ action: closest.action, hand: hand.id });
      }
    }
    // Conflicting hands cancel. Identical commands never double the velocity.
    const first = candidates[0];
    this.#active = first && candidates.every(c => c.action === first.action)
      ? candidates.find(c => c.hand === this.#active.hand) ?? first : idle();
    return this.#active;
  }

  reset() { this.#active = idle(); }
}
