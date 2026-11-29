import * as THREE from 'three';

type TempleScene = { update: (progress: number) => void; dispose: () => void };

function stoneTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#b8a180';
  context.fillRect(0, 0, 256, 256);
  for (let index = 0; index < 5400; index++) {
    const light = Math.random() > 0.5;
    context.fillStyle = light ? 'rgba(255,239,205,.09)' : 'rgba(48,41,34,.07)';
    const size = Math.random() * 3 + 0.5;
    context.fillRect(Math.random() * 256, Math.random() * 256, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 3);
  return texture;
}

function flutedColumn(radius: number, height: number) {
  const segments = 96;
  const rings = 12;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const v = ring / rings;
    for (let segment = 0; segment <= segments; segment++) {
      const u = segment / segments;
      const angle = u * Math.PI * 2;
      const flute = 1 - 0.055 * (1 + Math.cos(angle * 24)) / 2;
      const taper = 1 - 0.075 * v;
      const r = radius * flute * taper;
      positions.push(Math.cos(angle) * r, v * height, Math.sin(angle) * r);
      normals.push(Math.cos(angle), 0, Math.sin(angle));
      uvs.push(u, v);
      if (ring < rings && segment < segments) {
        const a = ring * (segments + 1) + segment;
        indices.push(a, a + segments + 1, a + 1, a + 1, a + segments + 1, a + segments + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function mountTempleScene(container: HTMLElement): TempleScene {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.65;
  renderer.domElement.className = 'temple-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  const texture = stoneTexture();
  const stone = new THREE.MeshStandardMaterial({ map: texture, color: '#c7aa80', roughness: 0.94, metalness: 0 });
  const shade = new THREE.MeshStandardMaterial({ map: texture, color: '#9c8060', roughness: 1 });
  scene.add(new THREE.AmbientLight('#9db4d3', 1.8));
  const sun = new THREE.DirectionalLight('#ffd398', 3.6);
  sun.position.set(7, 9, 7);
  scene.add(sun);
  const edgeLight = new THREE.DirectionalLight('#f5c98f', 1.7);
  edgeLight.position.set(-6, 3, -3);
  scene.add(edgeLight);

  function makeColumn(x: number, z: number, scale: number) {
    const group = new THREE.Group();
    const column = new THREE.Mesh(flutedColumn(0.72, 9.5), stone);
    column.position.y = -4.7;
    group.add(column);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 1.08, 0.43, 64), shade);
    base.position.y = -4.82;
    group.add(base);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.36, 2.18), stone);
    plinth.position.y = -5.15;
    group.add(plinth);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.83, 0.79, 0.32, 64), stone);
    neck.position.y = 4.87;
    group.add(neck);
    const capital = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.46, 2.1), stone);
    capital.position.y = 5.16;
    group.add(capital);
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.19, 2.45), shade);
    top.position.y = 5.48;
    group.add(top);
    group.position.set(x, 0, z);
    group.scale.setScalar(scale);
    scene.add(group);
    return group;
  }

  const columns = [
    makeColumn(-5.1, 4.4, 1.25), makeColumn(5.1, 4.4, 1.25),
    makeColumn(-6.7, -0.5, 0.83), makeColumn(6.7, -0.5, 0.83),
  ];

  let progress = 0;
  let pointerX = 0;
  let pointerY = 0;
  let frame = 0;
  let visible = true;
  const onPointer = (event: PointerEvent) => {
    pointerX = (event.clientX / window.innerWidth - 0.5) * 0.34;
    pointerY = (event.clientY / window.innerHeight - 0.5) * 0.15;
    if (visible) render();
  };
  const render = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => renderer.render(scene, camera));
  };
  const updateCamera = () => {
    const mobile = container.clientWidth < 700;
    camera.fov = mobile ? 64 : 46;
    camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
    camera.updateProjectionMatrix();
    camera.position.set(pointerX * (1 - progress), 0.4 + pointerY * (1 - progress), 12.5 - progress * 10.9);
    camera.lookAt(pointerX * 0.4, 0.15 + pointerY * 0.3, -4);
    columns[0].position.x = mobile ? -2.2 : -5.1;
    columns[1].position.x = mobile ? 2.2 : 5.1;
    columns[2].position.x = mobile ? -4.7 : -6.7;
    columns[3].position.x = mobile ? 4.7 : 6.7;
    render();
  };
  const resize = () => {
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    updateCamera();
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) render();
  }, { rootMargin: '100px' });
  observer.observe(container);
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  resize();

  return {
    update(value) { progress = Math.max(0, Math.min(1, value)); if (visible) updateCamera(); },
    dispose() {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      cancelAnimationFrame(frame);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      stone.dispose(); shade.dispose(); texture.dispose(); renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
