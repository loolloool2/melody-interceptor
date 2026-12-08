import test from 'node:test';
import assert from 'node:assert/strict';
import { Gesture, GestureEngine } from '../js/gestures.js';

function hand({ id = 'left', scale = 1, index = .8, ring = .8, pinky = .8 } = {}) {
  const p = (x, y=0, z=0) => ({ x:x*scale, y:y*scale, z:z*scale });
  return { id, thumb:p(0), index:p(index), ring:p(0,ring), pinky:p(0,0,pinky),
    wrist:p(0), middleBase:p(1), indexBase:p(0,1), pinkyBase:p(1,1) };
}

test('all three pinches work at multiple hand sizes', () => {
  for (const scale of [.05, .1, .2]) {
    for (const [finger, action] of [['index',Gesture.WALK], ['ring',Gesture.LEFT], ['pinky',Gesture.RIGHT]]) {
      assert.equal(new GestureEngine().update([hand({scale,[finger]:.12})]).action, action);
    }
  }
});

test('hysteresis keeps a pinch until release, then demands the tighter threshold again', () => {
  const engine = new GestureEngine();
  assert.equal(engine.update([hand({index:.25})]).action, Gesture.IDLE);
  assert.equal(engine.update([hand({index:.12})]).action, Gesture.WALK);
  assert.equal(engine.update([hand({index:.29})]).action, Gesture.WALK);
  assert.equal(engine.update([hand({index:.36})]).action, Gesture.IDLE);
  assert.equal(engine.update([hand({index:.29})]).action, Gesture.IDLE);
});

test('lost or incomplete joints stop movement in the next update', () => {
  const engine = new GestureEngine();
  engine.update([hand({index:.1})]);
  assert.equal(engine.update([]).action, Gesture.IDLE);
  assert.equal(engine.update([{ ...hand({index:.1}), middleBase:null }]).action, Gesture.IDLE);
  assert.equal(engine.update([hand({scale:0,index:.1})]).action, Gesture.IDLE);
});

test('multiple simultaneous pinches do not produce motion', () => {
  const engine = new GestureEngine();
  assert.equal(engine.update([hand({index:.06,pinky:.20})]).action, Gesture.IDLE);
  engine.update([hand({index:.1})]);
  assert.equal(engine.update([hand({index:.28,pinky:.15})]).action, Gesture.IDLE);
  assert.equal(engine.update([hand({index:.1}),hand({id:'right',ring:.1})]).action, Gesture.IDLE);
});

test('either hand can control and equal commands produce one action', () => {
  const engine = new GestureEngine();
  const right = hand({id:'right',pinky:.12});
  assert.deepEqual(engine.update([right]), { action:Gesture.RIGHT, hand:'right' });
  assert.deepEqual(engine.update([hand({pinky:.12}), right]), { action:Gesture.RIGHT, hand:'right' });
  assert.deepEqual(engine.update([hand({pinky:.12})]), { action:Gesture.RIGHT, hand:'left' });
});
