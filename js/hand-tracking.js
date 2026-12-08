const jointNames = {
  thumb: 'thumb-tip', index: 'index-finger-tip', ring: 'ring-finger-tip',
  pinky: 'pinky-finger-tip', wrist: 'wrist', middleBase: 'middle-finger-phalanx-proximal',
  indexBase: 'index-finger-phalanx-proximal', pinkyBase: 'pinky-finger-phalanx-proximal'
};

export function readXRHands(frame, space) {
  if (!frame || !space || frame.session.visibilityState !== 'visible') return [];
  const hands = [];
  for (const input of frame.session.inputSources) {
    if (!input.hand) continue;
    const hand = { id: input.handedness || 'unknown' };
    for (const [key, name] of Object.entries(jointNames)) {
      const joint = input.hand.get(name);
      hand[key] = joint && frame.getJointPose(joint, space)?.transform.position;
    }
    if (Object.keys(jointNames).every(key => hand[key])) hands.push(hand);
  }
  return hands;
}
