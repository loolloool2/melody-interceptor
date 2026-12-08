# WebXR Studio · Quest 3 · 1:70

Explore an architectural scene in first person using hand gestures. Quest uses native WebXR hand joints. Desktop uses MediaPipe to process webcam frames in the browser. Both modes share the same gesture and movement code.

| Gesture | Movement |
| --- | --- |
| Thumb + index finger | Walk at 1.15 m/s in the horizontal direction you are looking |
| Thumb + pinky | Turn right at 45°/s around the world Y axis |
| Thumb + ring finger | Turn left at 45°/s around the world Y axis |
| Release the pinch or move your hand out of view | Stop |

## GitHub Pages

1. Create a public GitHub repository. Extract this package and keep `index.html`, `css/`, `js/` and `assets/` together at the repository root.
2. In **Settings → Pages**, select **Deploy from a branch**, then choose `main` and `/ (root)`.
3. Open the HTTPS URL shown in Pages on desktop or in Quest Browser. The app loads pinned versions of Three.js, the MediaPipe runtime and the hand model over the internet.

For a local desktop preview, run `python -m http.server 8000` from the project directory and open `http://localhost:8000/`. Serving the page over localhost or HTTPS enables ES module loading and camera permissions.

## Controls and configuration

Use W or ↑ to walk and A/D or ←/→ to turn without the webcam. When a movement key is held, the keyboard controls the movement. Conflicting keys or hand gestures stop movement. Use the walk and turn sliders on desktop before entering VR. The settings carry into the headset, where the gesture guide remains in the lower corner.

Default model scale is 1:70. A 1.60 m eye reference on the physical model is 1.60 ÷ 70 = 0.02286 m. The model root scales model coordinates up to real-world metres before rendering. The headset pose is already in metres and stays at its native scale. For a different physical model, add `?scale=50&eye=1.65` to the URL. The scale denominator is 50 and the reference eye height is 1.65 m. The eye setting controls desktop and the first-pose offset for the XR local-space fallback. With floor tracking, the headset supplies the eye height directly.

## Desktop test

1. Click **Start Camera** in Chrome or Edge and grant camera access. Check that landmarks appear over both hands in the mirrored preview.
2. Try each of the three gestures with either hand. Check the active hand, pinch and movement speed in the status panel. Moving your hand out of frame should stop movement.
3. Give different commands with your two hands at the same time. Movement should stop. Use **Reset Position** to return to the starting point. Use **Stop Camera** and confirm that the webcam turns off.
4. Test the permission-denied message. Re-enable access in your browser’s site settings before trying again.

## Quest 3 test

1. Enable hand tracking in Quest settings and put down the controllers. Open the Pages URL in Quest Browser and pinch to select **Enter VR**.
2. Watch the small status dot. Cream means idle, green means walking, blue means turning left, orange means turning right and red means no hand data.
3. Turn your head, crouch and take a short physical step. Head motion and stereo viewing should feel natural. Try the index-finger pinch while looking in different directions.
4. Hold the pinky and ring-finger pinches separately, then release to stop turning. Try turning after stepping sideways from the tracking origin. Your virtual eye position should stay horizontally fixed during the turn.
5. Move both hands out of the tracking area and confirm that movement stops. Exit VR from the system menu and confirm that you can return to the desktop view and enter VR again.

If no hand input appears, confirm that Quest hand tracking is enabled and the controllers have gone to sleep. Locomotion remains idle until hand-joint data arrives.

## Scale and tracking

- The physical model is **1:70**. A reference person is **1.70 m** tall with an eye height of **1.60 m**. In model coordinates these correspond to **0.02429 m** and **0.02286 m**.
- The rendered scene and WebXR tracking space use real-world metres. Applying **×70** at the model root converts a 0.02286 m model eye height to approximately 1.60 scene units and a 0.20 m model room dimension to 14 scene units.
- With `local-floor`, the app uses the headset’s tracked eye height. With the `local` fallback, the first eye position is aligned once to the 1.60 m reference. Subsequent physical movement and rotation are preserved 1:1. The desktop camera starts at 1.60 m.
- Gestures move the camera rig in world coordinates. Walking uses the horizontal projection of the gaze direction. Turning pivots around the viewer’s horizontal eye position, including when they have stepped away from the tracking origin.
- The doors and walls are spatial references. This walkthrough allows movement through them.

## Load a GLB or glTF model

Place the file under `assets/models/`. Keep external textures and binary files at the paths referenced by the glTF. Use Y-up coordinates with the floor at the model origin.

| Source units | Example URL query |
| --- | --- |
| 1:70 model in metres | `?model=assets/models/room.glb` |
| Full-size model in metres | `?model=assets/models/room.glb&units=0.014285714285714286` |
| 1:70 model in millimetres | `?model=assets/models/room.gltf&units=0.001` |

The `units` value converts file coordinates to physical model metres. The model root then applies ×70. The sample scene remains visible. Its geometry is defined in `js/environment.js`.

## Gesture engine and automated tests

Pinch distance is divided by an estimate of hand size, calculated as the average of palm width and wrist-to-middle-finger-base distance. The activation threshold is 0.23 and the release threshold is 0.35. Ambiguous and conflicting gestures are suppressed. Losing hand tracking clears the command on the next update.

Run `node --test tests/gestures.test.mjs` with Node.js 22 or later. The deployed site runs without Node.js.

The automated gesture tests use synthetic data. Physical webcam gesture recognition and immersive VR on a Quest 3 still require device testing.

[Three.js WebXRManager](https://threejs.org/docs/pages/WebXRManager.html) · [MediaPipe Hand Landmarker for Web](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js)
