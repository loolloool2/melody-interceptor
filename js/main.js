import * as THREE from 'three';
import { XRManager } from './xr-manager.js';
import { readXRHands } from './hand-tracking.js';
import { Gesture, GestureEngine } from './gestures.js';
import { locomote, resetRig } from './locomotion.js';
import { DesktopHands } from './desktop-hands.js';
import { buildEnvironment, loadArchitecture, EYE_HEIGHT, SCALE_DENOMINATOR } from './environment.js';

const $ = id => document.getElementById(id);
const viewport = $('viewport');
const scaleLabel = '1:' + SCALE_DENOMINATOR;
$('scale-badge').textContent = $('scale-value').textContent = scaleLabel;
const keys = new Set();
const keyControls = new Map([
  ['w', Gesture.WALK], ['arrowup', Gesture.WALK],
  ['a', Gesture.LEFT], ['arrowleft', Gesture.LEFT],
  ['d', Gesture.RIGHT], ['arrowright', Gesture.RIGHT]
]);
addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (displayedMode || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest?.('input, button, a, textarea, select, [contenteditable]') ||
      !keyControls.has(key)) return;
  event.preventDefault();
  keys.add(key);
});
addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => keys.clear());
const walkRate = $('walk-rate');
const turnRate = $('turn-rate');
function displayRates() {
  $('walk-setting').value = walkRate.valueAsNumber.toFixed(2) + ' m/s';
  $('turn-setting').value = turnRate.value + ' °/s';
}
walkRate.addEventListener('input', displayRates);
turnRate.addEventListener('input', displayRates);
displayRates();
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.setFramebufferScaleFactor(0.9);
viewport.append(renderer.domElement);

const scene = new THREE.Scene();
const rig = new THREE.Group();
const camera = new THREE.PerspectiveCamera(65, 1, .05, 100);
const desktopPose = { position: new THREE.Vector3(0,EYE_HEIGHT,0), orientation: new THREE.Quaternion() };
rig.add(camera);
scene.add(rig);
const modelRoot = buildEnvironment(scene);
// Configure an optional model with ?model=assets/models/example.glb
const params = new URLSearchParams(location.search);
const model = params.get('model');
let modelError = '';
if (model) {
  try {
    const url = new URL(model, document.baseURI);
    const modelDirectory = new URL('./assets/models/', document.baseURI);
    if (url.origin !== modelDirectory.origin || !url.pathname.startsWith(modelDirectory.pathname)
      || !/\.(glb|gltf)$/i.test(url.pathname)) throw new Error('The model must be inside assets/models/.');
    loadArchitecture(modelRoot, url.href, { unitsToModelMetres: Number(params.get('units') ?? 1) })
      .catch(error => { modelError = 'Could not load the model. ' + error.message; });
  } catch (error) { modelError = error.message; }
}

const marker = new THREE.Mesh(new THREE.CircleGeometry(.021, 16), new THREE.MeshBasicMaterial({ color: '#f3d9a7' }));
const hud = new THREE.Group();
hud.add(marker);
marker.position.set(-.203, .055, .002);
const guideCanvas = document.createElement('canvas');
guideCanvas.width = 640;
guideCanvas.height = 184;
const guideCtx = guideCanvas.getContext('2d');
const guideTexture = new THREE.CanvasTexture(guideCanvas);
guideTexture.colorSpace = THREE.SRGBColorSpace;
const guide = new THREE.Mesh(new THREE.PlaneGeometry(.46, .132),
  new THREE.MeshBasicMaterial({ map: guideTexture, transparent: true, depthTest: false, depthWrite: false }));
guide.renderOrder = 10;
marker.renderOrder = 11;
marker.material.depthTest = false;
hud.add(guide);
function updateGuide(hands, action) {
  guideCtx.clearRect(0, 0, 640, 184);
  guideCtx.fillStyle = '#172522ee';
  guideCtx.beginPath();
  guideCtx.roundRect(0, 0, 640, 184, 16);
  guideCtx.fill();
  guideCtx.fillStyle = '#fff1d3';
  guideCtx.font = '600 26px system-ui';
  guideCtx.fillText(hands.length ? 'Gesture · ' + labels[action] : 'Enable hand tracking and put down controllers', 76, 31);
  guideCtx.font = '27px system-ui';
  guideCtx.fillText('Thumb + index: Walk   ·   Pinky: Right', 27, 80);
  guideCtx.fillText('Ring: Left   ·   Release: Stop', 27, 130);
  guideTexture.needsUpdate = true;
}
hud.visible = false;
rig.add(hud);
const hudOffset = new THREE.Vector3(.24, -.20, -.8);
const colors = { idle: '#f3d9a7', walk: '#b6f6d7', left: '#86cafd', right: '#f6aa7e' };
const labels = { idle: 'None', walk: 'Index · forward', left: 'Ring · left', right: 'Pinky · right' };

const gestures = new GestureEngine();
const desktop = new DesktopHands($('video'), $('landmarks'));
let xrSupported = false;
let notice = '';
let cameraRequest = null;
let displayedMode = false;

function reset() {
  keys.clear();
  resetRig(rig, displayedMode ? xr.calibration ?? 0 : 0);
  if (!displayedMode) {
    camera.position.copy(desktopPose.position);
    camera.quaternion.copy(desktopPose.orientation);
  }
  gestures.reset();
}

function resize() {
  if (renderer.xr.isPresenting) return;
  const { clientWidth: w, clientHeight: h } = viewport;
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

function stopCamera() {
  desktop.stop();
  cameraRequest = null;
  $('preview').hidden = true;
  gestures.reset();
  buttons();
}

const xr = new XRManager(renderer, () => {
  displayedMode = true;
  stopCamera();
  notice = '';
  reset();
  buttons();
}, () => {
  displayedMode = false;
  notice = 'VR session ended. You can restart the webcam.';
  hud.visible = false;
  reset();
  queueMicrotask(resize);
  buttons();
});

function buttons() {
  $('vr').disabled = !xrSupported || xr.pending || !!xr.session;
  $('start').disabled = xr.pending || !!xr.session || !!desktop.stream || !!cameraRequest;
  $('stop').disabled = !cameraRequest && !desktop.stream;
  $('reset').disabled = xr.pending;
}

$('vr').onclick = async () => {
  stopCamera();
  notice = '';
  const attempt = xr.enter();
  buttons();
  try { await attempt; }
  catch (error) { notice = 'Could not enter VR. ' + error.message; }
  finally { buttons(); }
};
$('start').onclick = async () => {
  notice = '';
  const request = Symbol('camera request');
  cameraRequest = request;
  buttons();
  const timeout = setTimeout(() => {
    if (cameraRequest !== request) return;
    stopCamera();
    notice = 'Webcam startup timed out. Check camera permissions and your internet connection, then try again.';
  }, 30_000);
  try {
    if (await desktop.start(() => { stopCamera(); notice = 'The webcam disconnected.'; })) $('preview').hidden = false;
  } catch (error) {
    notice = error.name === 'NotAllowedError'
      ? 'Camera permission was denied. Check your browser’s site permissions.'
      : 'Could not start webcam tracking. ' + error.message;
  } finally {
    clearTimeout(timeout);
    if (cameraRequest === request) cameraRequest = null;
    buttons();
  }
};
$('stop').onclick = () => { stopCamera(); notice = ''; };
$('reset').onclick = reset;

function updateStatus(hands, command, fps) {
  const active = displayedMode;
  const hasXRHand = active && [...(xr.session?.inputSources ?? [])].some(input => input.hand);
  $('xr-state').textContent = active ? (xr.floor ? 'VR · local-floor' : 'VR · local') : xr.pending ? 'Starting' : 'Desktop';
  $('hand-state').textContent = hands.length ? hands.length + (hands.length === 1 ? ' hand tracked' : ' hands tracked') : active || desktop.detector ? 'Waiting for hands' : cameraRequest ? 'Starting' : 'Off';
  $('active-hand').textContent = command.hand?.replace(/^left/, 'Left').replace(/^right/, 'Right') ?? '—';
  $('active-gesture').textContent = labels[command.action];
  $('walk-speed').textContent = (command.action === Gesture.WALK ? walkRate.valueAsNumber : 0) + ' m/s';
  $('turn-speed').textContent = (command.action === Gesture.LEFT || command.action === Gesture.RIGHT
    ? turnRate.valueAsNumber : 0) + ' °/s';
  $('fps').textContent = Math.round(fps);
  $('status').textContent = notice || modelError ||
    (active && !hasXRHand ? 'No WebXR hand input. Enable hand tracking on Quest and put down the controllers.'
      : active ? 'Quest hand tracking is active.'
      : cameraRequest ? 'Waiting for camera permission and the hand tracking model…'
      : desktop.detector ? 'Webcam hand tracking is active.'
      : xrSupported ? 'Enter VR or start the webcam.' : 'Immersive VR is unavailable in this browser. You can use webcam mode.');
}

let last = null, lastStatus = -Infinity, fps = 60;
renderer.setAnimationLoop((now, frame) => {
  const dt = last === null ? 0 : (now - last) / 1000;
  last = now;
  if (dt > 0 && dt < 1) fps += (1/dt - fps) * .1;
  const pose = displayedMode ? xr.pose(frame, rig) : xr.session || document.hidden ? null : desktopPose;
  let hands = [];
  if (pose) {
    if (displayedMode) hands = readXRHands(frame, renderer.xr.getReferenceSpace());
    else {
      try { hands = desktop.update(now); }
      catch (error) { stopCamera(); notice = 'Hand tracking stopped. ' + error.message; }
    }
  }
  const handCommand = gestures.update(hands);
  const keyboardActions = new Set(!displayedMode ? [...keys].map(key => keyControls.get(key)) : []);
  const command = keyboardActions.size
    ? { action: keyboardActions.size === 1 ? keyboardActions.values().next().value : Gesture.IDLE, hand: 'Keyboard' }
    : handCommand;
  if (pose) locomote(rig, pose, command.action, dt, walkRate.valueAsNumber,
    THREE.MathUtils.degToRad(turnRate.valueAsNumber));
  hud.visible = !!(displayedMode && pose);
  if (hud.visible) {
    hud.quaternion.copy(pose.orientation);
    hud.position.copy(hudOffset).applyQuaternion(hud.quaternion).add(pose.position);
    marker.material.color.set(hands.length ? colors[command.action] : '#ec9a83');
  }
  if (now < lastStatus || now - lastStatus > 100) {
    updateStatus(hands, command, fps);
    if (hud.visible) updateGuide(hands, command.action);
    lastStatus = now;
  }
  renderer.render(scene, camera);
});

const observer = new ResizeObserver(resize);
observer.observe(viewport);
addEventListener('pagehide', () => {
  stopCamera();
  xr.session?.end().catch(() => {});
});
xr.supported().then(supported => { xrSupported = supported; buttons(); });
reset();
resize();
buttons();
