import * as THREE from 'three';

type TempleScene = { update: (progress: number) => void; dispose: () => void };

function cropColumn(image: HTMLImageElement, side: 'left' | 'right') {
  const cropWidth = 320;
  const canvas = document.createElement('canvas');
  canvas.width = cropWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d')!;
  context.drawImage(image, side === 'left' ? 0 : image.naturalWidth - cropWidth, 0, cropWidth, image.naturalHeight, 0, 0, cropWidth, image.naturalHeight);
  // Feather the outside edge into the still artwork. A hard rectangular edge
  // becomes visible on wide monitors as the camera moves past each column.
  context.globalCompositeOperation = 'destination-in';
  const edge = side === 'left'
    ? context.createLinearGradient(0, 0, 96, 0)
    : context.createLinearGradient(cropWidth, 0, cropWidth - 96, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,1)');
  context.fillStyle = edge;
  context.fillRect(0, 0, cropWidth, image.naturalHeight);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function mountTempleScene(container: HTMLElement, pillarImageUrl: string): TempleScene {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'temple-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  const textureList: THREE.Texture[] = [];
  const materialList: THREE.Material[] = [];
  const columnList: THREE.Mesh[] = [];
  const geometry = new THREE.PlaneGeometry(2.65, 7.8);

  const image = new Image();
  image.onload = () => {
    for (const side of ['left', 'right'] as const) {
      const texture = cropColumn(image, side);
      textureList.push(texture);
      const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false });
      materialList.push(material);
      const column = new THREE.Mesh(geometry, material);
      column.position.set(side === 'left' ? -4.7 : 4.7, 0, 4.3);
      columnList.push(column);
      scene.add(column);
    }
    updateCamera();
  };
  image.src = pillarImageUrl;

  let progress = 0;
  let pointerX = 0;
  let pointerY = 0;
  let frame = 0;
  let visible = true;
  const render = () => {
    if (!visible) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => renderer.render(scene, camera));
  };
  const updateCamera = () => {
    const mobile = container.clientWidth < 700;
    camera.fov = mobile ? 64 : 46;
    camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
    camera.updateProjectionMatrix();
    camera.position.set(pointerX * (1 - progress), pointerY * (1 - progress), 12.5 - progress * 10.9);
    camera.lookAt(pointerX * 0.25, pointerY * 0.2, -4);
    for (let index = 0; index < columnList.length; index++) {
      const column = columnList[index];
      const side = index === 0 ? -1 : 1;
      // A tall viewport needs the artwork to extend beyond both its top and bottom.
      // Keep its aspect ratio so the capitals and bases never look cropped mid-air.
      column.position.x = side * (mobile ? 2.55 : 4.7);
      column.scale.setScalar(mobile ? 1.42 : 1);
    }
    render();
  };
  const onPointer = (event: PointerEvent) => {
    pointerX = (event.clientX / window.innerWidth - 0.5) * 0.45;
    pointerY = (event.clientY / window.innerHeight - 0.5) * 0.16;
    updateCamera();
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
    update(value) { progress = Math.max(0, Math.min(1, value)); updateCamera(); },
    dispose() {
      image.onload = null;
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      cancelAnimationFrame(frame);
      geometry.dispose();
      textureList.forEach(texture => texture.dispose());
      materialList.forEach(material => material.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
