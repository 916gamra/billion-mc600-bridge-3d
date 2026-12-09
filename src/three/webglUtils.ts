import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Detects CPU/software WebGL renderers (SwiftShader, llvmpipe, softpipe, Basic Render)
 * so 3D scenes automatically switch to low-overhead on-demand rendering and simplified shadows.
 */
export function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface StudioRendererConfig {
  container: HTMLElement;
  width: number;
  height: number;
  isSoftwareGl: boolean;
  exposure?: number;
  maxPixelRatio?: number;
  shadowMapType?: THREE.ShadowMapType;
  preserveDrawingBuffer?: boolean;
}

/**
 * Creates, styles, and mounts a consistently configured Three.js WebGLRenderer
 * with ACES Filmic tone mapping, sRGB color space, and automatic software-WebGL scaling.
 */
export function createStudioWebGLRenderer(
  config: StudioRendererConfig,
): THREE.WebGLRenderer {
  const {
    container,
    width,
    height,
    isSoftwareGl,
    exposure = 1.12,
    maxPixelRatio = 2,
    shadowMapType = THREE.PCFShadowMap,
    preserveDrawingBuffer = false,
  } = config;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
    preserveDrawingBuffer,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxPixelRatio),
  );
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = shadowMapType;
  container.appendChild(renderer.domElement);
  return renderer;
}

const envTargets = new WeakMap<THREE.Texture, THREE.WebGLRenderTarget>();

/**
 * Generates and attaches a neutral PMREM RoomEnvironment for realistic metallic PBR reflections.
 * Disposes temporary generator & environment scene immediately; returns the env Texture,
 * which MUST be released via disposeStudioEnvironment() on teardown to free its framebuffer.
 */
export function attachStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  sigma = 0.04,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, sigma);
  const envTexture = envTarget.texture;
  envTargets.set(envTexture, envTarget);
  scene.environment = envTexture;
  roomEnv.dispose();
  pmrem.dispose();
  return envTexture;
}

/**
 * Frees the PMREM WebGLRenderTarget (framebuffer + GPU texture) backing an environment created
 * by attachStudioEnvironment(). Disposing the texture alone leaves the framebuffer allocated.
 */
export function disposeStudioEnvironment(envTexture: THREE.Texture): void {
  const target = envTargets.get(envTexture);
  if (target) {
    target.dispose();
    envTargets.delete(envTexture);
  } else {
    envTexture.dispose();
  }
}

/**
 * Releases Three.js GPU caches and explicitly drops the WebGL context so repeated workspace
 * switches never accumulate live WebGL contexts (browsers cap active contexts around ~16).
 * Call ONLY after detaching any `webglcontextlost` event listener on renderer.domElement.
 */
export function disposeStudioRenderer(renderer: THREE.WebGLRenderer): void {
  renderer.dispose();
  renderer.forceContextLoss();
}
