// The renderer and its finishing passes: antialiasing, bloom, tone mapping, and a grade that
// streaks the edges of the frame while a kart is boosting.
import * as THREE from '../../vendor/three.min.js';

const SPEED_GRADE = {
  uniforms: { tDiffuse: { value: null }, rush: { value: 0 }, vignette: { value: 0.2 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float rush; uniform float vignette; varying vec2 vUv;
    void main() {
      vec2 fromCentre = vUv - vec2(0.5, 0.46);
      float edge = smoothstep(0.3, 0.75, length(fromCentre));
      vec4 color = texture2D(tDiffuse, vUv);
      if (rush > 0.01) {
        for (int i = 1; i < 8; i++) color += texture2D(tDiffuse, vUv - fromCentre * edge * rush * 0.008 * float(i));
        color /= 8.0;
      }
      float grey = dot(color.rgb, vec3(0.299, 0.587, 0.114));
      color.rgb = mix(vec3(grey), color.rgb, 1.14);
      color.rgb *= 1.0 - vignette * edge * edge;
      gl_FragColor = vec4(color.rgb, 1.0);
    }`,
};

/** Quality steps, best first; the pipeline walks down them until the game runs smoothly. */
const QUALITY = [
  { sharpness: 1, shadows: 3072, bloom: true },
  { sharpness: 0.85, shadows: 2048, bloom: true },
  { sharpness: 0.7, shadows: 1536, bloom: true },
  { sharpness: 0.6, shadows: 1024, bloom: false },
];
const SLOW_FRAME = 1 / 50;

export class RenderPipeline {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.3, 900);
    this.quality = 0;
    this.slowness = 0;
    const studio = new THREE.PMREMGenerator(this.renderer);
    this.reflections = studio.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new THREE.EffectComposer(this.renderer, target);
    this.scenePass = new THREE.RenderPass(new THREE.Scene(), this.camera);
    this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(4, 4), 0.2, 0.4, 1.5);
    this.grade = new THREE.ShaderPass(SPEED_GRADE);
    for (const pass of [this.scenePass, this.bloom, new THREE.OutputPass(), this.grade]) this.composer.addPass(pass);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  showScene(scene, theme) {
    scene.environment = this.reflections;
    scene.environmentIntensity = theme.night ? 0.35 : 0.4;
    scene.fog = new THREE.Fog(theme.haze, ...theme.fog);
    this.scenePass.scene = scene;
    this.applyQuality();
    this.bloom.strength = theme.bloom;
    this.bloom.threshold = theme.night ? 1.05 : 1.5;
    this.renderer.toneMappingExposure = theme.night ? 1.3 : 0.82;
  }

  /** Watch the frame time and step quality down when the machine is struggling. */
  easeLoad(dt) {
    if (dt >= 0.05) return;
    this.slowness = this.slowness * 0.985 + (dt > SLOW_FRAME ? 1 : 0) * 0.015;
    if (this.slowness < 0.6 || this.quality >= QUALITY.length - 1) return;
    this.quality += 1;
    this.slowness = 0;
    this.applyQuality();
  }

  applyQuality() {
    const step = QUALITY[this.quality];
    this.bloom.enabled = step.bloom;
    this.scenePass.scene.traverse((node) => {
      if (!node.isDirectionalLight || node.shadow.mapSize.x === step.shadows) return;
      node.shadow.mapSize.set(step.shadows, step.shadows);
      node.shadow.map?.dispose();
      node.shadow.map = null;
    });
    this.resize();
  }

  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75) * QUALITY[this.quality].sharpness;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(window.innerWidth, window.innerHeight);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.height = window.innerHeight * ratio;
  }

  render(rush) {
    this.grade.uniforms.rush.value = rush;
    this.composer.render();
  }
}
