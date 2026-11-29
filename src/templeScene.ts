import * as THREE from 'three';

type TempleScene = { update: (progress: number) => void; dispose: () => void };

function columnTexture(image: HTMLImageElement, side: 'left' | 'right', mobile: boolean) {
  const cropWidth = mobile ? 320 : image.naturalWidth;
  const canvas = document.createElement('canvas');
  canvas.width = cropWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d')!;
  if (mobile) {
    context.drawImage(image, side === 'left' ? 0 : image.naturalWidth - cropWidth, 0, cropWidth, image.naturalHeight, 0, 0, cropWidth, image.naturalHeight);
  } else {
    // Keep each desktop plane as wide as the original composition. Its outside
    // edge stays beyond the viewport throughout the camera move.
    context.drawImage(image, 0, 0);
    context.clearRect(side === 'left' ? image.naturalWidth / 2 : 0, 0, image.naturalWidth / 2, image.naturalHeight);
  }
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
  const columnList: Array<{ mesh: THREE.Mesh; side: -1 | 1; mobile: boolean }> = [];
  const geometries = [new THREE.PlaneGeometry(2.65, 7.8), new THREE.PlaneGeometry(imageAspectWidth(), 7.8)];

  function imageAspectWidth() { return 7.8 * (1672 / 941); }

  const image = new Image();
  image.onload = () => {
    for (const mobile of [false, true]) {
      for (const side of ['left', 'right'] as const) {
        const texture = columnTexture(image, side, mobile);
        textureList.push(texture);
        const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false });
        materialList.push(material);
        const column = new THREE.Mesh(geometries[mobile ? 0 : 1], material);
        column.position.z = 4.3 + (side === 'left' ? -0.16 : 0.16);
        columnList.push({ mesh: column, side: side === 'left' ? -1 : 1, mobile });
        scene.add(column);
      }
    }
    updateCamera();
  };
  image.src = pillarImageUrl;

  let progress = 0;
  let targetProgress = 0;
  let pointerX = 0;
  let pointerY = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;
  let frame = 0;
  let visible = true;
  const render = () => { if (visible) renderer.render(scene, camera); };
  const updateCamera = () => {
    const mobile = container.clientWidth < 700;
    camera.fov = mobile ? 64 : 46;
    camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
    camera.updateProjectionMatrix();
    const travel = progress * progress * (3 - 2 * progress);
    camera.position.set(pointerX * (1 - travel), pointerY * (1 - travel) + travel * 0.12, 12.5 - travel * 10.9);
    camera.lookAt(pointerX * 0.3, pointerY * 0.22, -4);
    const distance = Math.max(0.1, camera.position.z - 4.3);
    const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance;
    const viewWidth = viewHeight * camera.aspect;
    for (const column of columnList) {
      column.mesh.visible = column.mobile === mobile;
      if (column.mobile) {
        column.mesh.position.x = column.side * (2.55 + travel * 0.1);
        column.mesh.scale.setScalar(1.42);
      } else {
        column.mesh.position.x = column.side * travel * 0.12;
        column.mesh.scale.setScalar(Math.max(1, viewWidth / imageAspectWidth(), viewHeight / 7.8) * 1.04);
      }
    }
    render();
  };
  const animate = () => {
    frame = 0;
    if (!visible) return;
    progress += (targetProgress - progress) * 0.085;
    pointerX += (targetPointerX - pointerX) * 0.07;
    pointerY += (targetPointerY - pointerY) * 0.07;
    updateCamera();
    if (Math.abs(targetProgress - progress) > 0.0002 || Math.abs(targetPointerX - pointerX) > 0.0002 || Math.abs(targetPointerY - pointerY) > 0.0002) frame = requestAnimationFrame(animate);
  };
  const requestMotion = () => { if (visible && !frame) frame = requestAnimationFrame(animate); };
  const onPointer = (event: PointerEvent) => {
    targetPointerX = (event.clientX / window.innerWidth - 0.5) * 0.7;
    targetPointerY = (event.clientY / window.innerHeight - 0.5) * 0.24;
    requestMotion();
  };
  const resize = () => {
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    updateCamera();
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) requestMotion();
  }, { rootMargin: '100px' });
  observer.observe(container);
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  resize();

  return {
    update(value) { targetProgress = Math.max(0, Math.min(1, value)); requestMotion(); },
    dispose() {
      image.onload = null;
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      cancelAnimationFrame(frame);
      geometries.forEach(geometry => geometry.dispose());
      textureList.forEach(texture => texture.dispose());
      materialList.forEach(material => material.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
