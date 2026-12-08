import { EYE_HEIGHT } from './environment.js';

export class XRManager {
  session = null;
  pending = false;
  floor = false;
  calibration = null;

  constructor(renderer, onStart, onEnd) {
    this.renderer = renderer;
    this.onStart = onStart;
    this.onEnd = onEnd;
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local');
  }

  async supported() {
    try { return !!(await navigator.xr?.isSessionSupported('immersive-vr')); }
    catch { return false; }
  }

  async enter() {
    if (this.pending || this.session) return;
    this.pending = true;
    let session;
    try {
      session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['hand-tracking', 'local-floor']
      });
      this.session = session;
      session.addEventListener('end', () => {
        if (this.session !== session) return;
        this.session = null;
        this.floor = false;
        this.calibration = null;
        this.onEnd();
      }, { once: true });
      const floorSpace = await session.requestReferenceSpace('local-floor').catch(() => null);
      if (this.session !== session) return;
      await this.renderer.xr.setSession(session);
      if (this.session !== session) return;
      this.floor = !!floorSpace;
      this.calibration = null;
      if (floorSpace) this.renderer.xr.setReferenceSpace(floorSpace);
      this.onStart();
    } catch (error) {
      if (session && this.session === session) await session.end().catch(() => {});
      const stage = session ? 'VR graphics setup' : 'VR session request';
      throw new Error(stage + ' failed (' + error.name + '). ' + error.message, { cause: error });
    } finally {
      this.pending = false;
    }
  }

  pose(frame, rig) {
    if (!frame || frame.session !== this.session || frame.session.visibilityState !== 'visible') return null;
    const space = this.renderer.xr.getReferenceSpace();
    if (!space) return null;
    const transform = frame.getViewerPose(space)?.transform;
    if (transform && !this.floor && this.calibration === null) {
      // Apply a one-time floor offset. Subsequent head movement remains 1:1.
      this.calibration = EYE_HEIGHT - transform.position.y;
      rig.position.y = this.calibration;
    }
    return transform;
  }
}
