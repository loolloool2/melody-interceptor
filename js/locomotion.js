import { Vector3, Quaternion } from 'three';
import { Gesture } from './gestures.js';

export const WALK_SPEED = 1.15;
export const TURN_SPEED = Math.PI / 4;
const up = new Vector3(0, 1, 0);
const forward = new Vector3();
const pivot = new Vector3();
const orientation = new Quaternion();
const initial = new Vector3(0, 0, 4.5);

export function resetRig(rig, floorOffset = 0) {
  rig.position.copy(initial);
  rig.position.y = floorOffset;
  rig.rotation.set(0, 0, 0);
}

export function locomote(rig, pose, action, delta, walkSpeed = WALK_SPEED, turnSpeed = TURN_SPEED) {
  const dt = Math.min(0.05, Math.max(0, delta));
  if (action === Gesture.WALK) {
    forward.set(0, 0, -1).applyQuaternion(orientation.copy(pose.orientation));
    forward.y = 0;
    if (forward.lengthSq() > 0.0001) {
      forward.normalize().applyAxisAngle(up, rig.rotation.y);
      rig.position.addScaledVector(forward, walkSpeed * dt);
    }
  } else if (action === Gesture.RIGHT || action === Gesture.LEFT) {
    // Rotate the tracking origin around the viewer's horizontal position.
    pivot.copy(pose.position).setY(0).applyAxisAngle(up, rig.rotation.y);
    rig.position.add(pivot);
    const angle = (action === Gesture.LEFT ? 1 : -1) * turnSpeed * dt;
    rig.rotation.y += angle;
    rig.position.sub(pivot.applyAxisAngle(up, angle));
  }
}
