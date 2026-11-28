import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { disposeGroup } from '../core/geometry.js';

/**
 * Visor 3D. Recibe grupos en espacio Z-arriba (mm) y los muestra en una
 * escena Y-arriba con iluminación de estudio, sombras y rejilla.
 */
export class Viewer {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 4000);
    this.camera.position.set(70, 62, 88);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(this.renderer.domElement);

    this.modelRoot = null;
    this.lastBox = null;
    this.autoRotate = false;
    this.onAutoRotateChange = null;

    this.displayGroup = new THREE.Group();
    this.displayGroup.rotation.x = -Math.PI / 2; // modelo Z-arriba -> escena Y-arriba
    this.scene.add(this.displayGroup);

    this.setupEnvironment();
    this.setupLights();
    this.setupGround();
    this.setupControls();
    this.setupResize();

    this.clock = new THREE.Clock();
    this.animate = this.animate.bind(this);
    this.raf = requestAnimationFrame(this.animate);
  }

  setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.environmentTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.environmentTexture;
    pmrem.dispose();
  }

  setupLights() {
    this.hemisphere = new THREE.HemisphereLight(0xbfd4ff, 0x2b1b12, 0.28);
    this.scene.add(this.hemisphere);

    this.keyLight = new THREE.DirectionalLight(0xfff2e2, 2.6);
    this.keyLight.position.set(45, 70, 55);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.025;
    this.keyLight.shadow.radius = 1.5;
    this.keyLight.target.position.set(0, 0, 0);
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.fillLight = new THREE.DirectionalLight(0x8fb8ff, 0.28);
    this.fillLight.position.set(-50, 30, -35);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xffb27a, 0.2);
    this.rimLight.position.set(-20, 18, 60);
    this.scene.add(this.rimLight);
  }

  setupGround() {
    this.shadowGround = new THREE.Mesh(
      new THREE.CircleGeometry(700, 64),
      new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.34 }),
    );
    this.shadowGround.rotation.x = -Math.PI / 2;
    this.shadowGround.position.y = -0.03;
    this.shadowGround.receiveShadow = true;
    this.scene.add(this.shadowGround);

    this.grid = new THREE.GridHelper(320, 160, 0x394554, 0x1a212b);
    this.grid.position.y = 0;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.45;
    this.grid.material.depthWrite = false;
    this.scene.add(this.grid);
  }

  setupControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.7;
    this.controls.minPolarAngle = 0.05;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.autoRotateSpeed = 1.15;
    this.controls.target.set(0, 8, 0);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      if (!this.autoRotate) return;
      this.setAutoRotate(false);
      if (typeof this.onAutoRotateChange === 'function') {
        this.onAutoRotateChange(false);
      }
    });
  }

  setupResize() {
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.resize();
  }

  resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  setModel(group) {
    this.clearModel();
    this.modelRoot = group;
    this.addOutline(group);
    this.displayGroup.add(group);
    this.frameModel();
  }

  /**
   * Refuerza los bordes del modelo con líneas oscuras. Es solo un recurso de
   * previsualización (no forma parte del STL) y ayuda a leer el relieve en
   * vistas casi cenitales, donde las caras superiores reciben la misma luz.
   */
  addOutline(group) {
    const material = new THREE.LineBasicMaterial({
      color: 0x3a1c08,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    group.traverse((object) => {
      if (!object.isMesh || !object.geometry) return;
      const edges = new THREE.EdgesGeometry(object.geometry, 24);
      const lines = new THREE.LineSegments(edges, material);
      lines.renderOrder = 2;
      object.add(lines);
    });
  }

  clearModel() {
    if (!this.modelRoot) return;
    this.displayGroup.remove(this.modelRoot);
    disposeGroup(this.modelRoot);
    this.modelRoot = null;
    this.lastBox = null;
  }

  frameModel() {
    if (!this.modelRoot) return;

    this.displayGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.displayGroup);
    if (box.isEmpty()) return;

    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 10);
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const distance = (maxDim / (2 * Math.tan(fov / 2))) * 1.5;

    const direction = new THREE.Vector3(1, 0.82, 1).normalize();
    this.camera.position.copy(center).addScaledVector(direction, distance);
    this.camera.near = Math.max(0.1, distance / 250);
    this.camera.far = distance * 30 + 600;
    this.camera.updateProjectionMatrix();

    this.controls.target.copy(center);
    this.controls.minDistance = Math.max(1.5, maxDim * 0.35);
    this.controls.maxDistance = Math.max(200, maxDim * 14);
    this.controls.update();

    this.lastBox = { center: center.clone(), size: size.clone() };
    this.updateLighting(center, maxDim);
  }

  updateLighting(center, maxDim) {
    const extent = maxDim * 1.35;

    this.keyLight.position.set(
      center.x + maxDim * 1.7,
      center.y + maxDim * 1.35,
      center.z + maxDim * 1.2,
    );
    this.keyLight.target.position.copy(center);

    const shadowCamera = this.keyLight.shadow.camera;
    shadowCamera.left = -extent;
    shadowCamera.right = extent;
    shadowCamera.top = extent;
    shadowCamera.bottom = -extent;
    shadowCamera.near = 0.1;
    shadowCamera.far = maxDim * 6 + 20;
    shadowCamera.updateProjectionMatrix();
    this.keyLight.shadow.needsUpdate = true;
  }

  resetView() {
    this.frameModel();
  }

  topView() {
    if (!this.lastBox) return;

    const { center, size } = this.lastBox;
    const maxDim = Math.max(size.x, size.y, size.z, 10);
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const distance = (maxDim / (2 * Math.tan(fov / 2))) * 1.55;

    // Ligeramente inclinada para que las paredes del relieve reciban luz
    // y el texto se lea también en una vista casi cenital.
    const direction = new THREE.Vector3(0, 0.93, 0.37).normalize();
    this.camera.position.copy(center).addScaledVector(direction, distance);
    this.controls.target.copy(center);
    this.controls.update();
  }

  setAutoRotate(enabled) {
    this.autoRotate = Boolean(enabled);
    this.controls.autoRotate = this.autoRotate;
  }

  setWireframe(enabled) {
    if (!this.modelRoot) return;
    const materials = new Set();

    this.modelRoot.traverse((object) => {
      if (!object.isMesh || !object.material) return;
      const list = Array.isArray(object.material) ? object.material : [object.material];
      list.forEach((material) => materials.add(material));
    });

    materials.forEach((material) => {
      material.wireframe = Boolean(enabled);
    });
  }

  setGridVisible(visible) {
    this.grid.visible = Boolean(visible);
  }

  animate() {
    this.raf = requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    this.controls?.dispose();
    this.clearModel();
    this.renderer.dispose();
    this.environmentTexture?.dispose();
  }
}
