const mpVersion = '0.10.21';
const cdn = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + mpVersion;
const model = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const indices = { wrist: 0, thumb: 4, indexBase: 5, index: 8, middleBase: 9, ring: 16, pinkyBase: 17, pinky: 20 };
const chains = [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]];

export class DesktopHands {
  generation = 0;
  stream = null;
  detector = null;
  hands = [];
  lastFrame = -1;
  lastSample = -Infinity;

  constructor(video, canvas) {
    this.video = video;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  async start(onEnded) {
    this.stop();
    const token = this.generation;
    let stream;
    let detector;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS or localhost.');
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
        width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }
      } });
      if (token !== this.generation) return false;
      this.stream = stream;
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (token === this.generation) onEnded();
      }, { once: true });
      this.video.srcObject = stream;
      await this.video.play();
      if (token !== this.generation) return false;
      const { FilesetResolver, HandLandmarker } = await import(cdn + '/vision_bundle.mjs');
      if (token !== this.generation) return false;
      const files = await FilesetResolver.forVisionTasks(cdn + '/wasm');
      if (token !== this.generation) return false;
      detector = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: model, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2
      });
      if (token !== this.generation) return false;
      this.detector = detector;
      return true;
    } catch (error) {
      if (token !== this.generation) return false;
      this.stop();
      throw error;
    } finally {
      if (token !== this.generation) {
        stream?.getTracks().forEach(track => track.stop());
        if (detector && detector !== this.detector) detector.close();
      }
    }
  }

  update(now) {
    if (!this.detector || document.hidden || this.video.readyState < 2 || this.video.paused) return [];
    if (this.video.currentTime !== this.lastFrame && now - this.lastSample >= 1000/24) {
      this.lastFrame = this.video.currentTime;
      this.lastSample = now;
      const result = this.detector.detectForVideo(this.video, now);
      const labels = result.handedness.map(hand => hand[0]?.categoryName?.toLowerCase() ?? 'unknown');
      this.hands = result.worldLandmarks.map((points, i) => ({
        id: labels.filter(label => label === labels[i]).length > 1 ? labels[i] + '-' + i : labels[i],
        ...Object.fromEntries(Object.entries(indices).map(([key, index]) => [key, points[index]]))
      }));
      this.draw(result.landmarks);
    }
    if (now - this.lastSample > 150) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      return [];
    }
    return this.hands;
  }

  draw(hands) {
    const { videoWidth: w, videoHeight: h } = this.video;
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);
    for (const points of hands) {
      ctx.strokeStyle = '#b6f6d7';
      ctx.lineWidth = 2;
      for (const chain of chains) {
        ctx.beginPath();
        chain.forEach((index, i) => {
          const {x,y} = points[index];
          if (i) ctx.lineTo(x*w,y*h); else ctx.moveTo(x*w,y*h);
        });
        ctx.stroke();
      }
      ctx.fillStyle = '#fff3d3';
      for (const {x,y} of points) {
        ctx.beginPath();
        ctx.arc(x*w, y*h, 3, 0, Math.PI*2);
        ctx.fill();
      }
    }
  }

  stop() {
    this.generation++;
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.detector?.close();
    this.detector = null;
    this.hands = [];
    this.lastFrame = -1;
    this.lastSample = -Infinity;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
