// Drehbares 3D-Modell eines Wahrzeichens (three.js wird erst bei Bedarf geladen)
export async function view3d(el, name) {
  try {
    const [THREE, { STLLoader }, { OrbitControls }, { RoomEnvironment }] = await Promise.all([
      import('three'), import('three/addons/loaders/STLLoader.js'), import('three/addons/controls/OrbitControls.js'), import('three/addons/environments/RoomEnvironment.js')]);
    const geo = await new STLLoader().loadAsync(`assets/modelle/${name}.stl`);
    if (!el.isConnected) return;
    geo.computeBoundingBox(); const bb = geo.boundingBox; const c = bb.getCenter(new THREE.Vector3());
    geo.translate(-c.x, -c.y, -bb.min.z); geo.computeVertexNormals();
    const size = bb.getSize(new THREE.Vector3()); const r = Math.max(size.x, size.y, size.z);
    const W = el.clientWidth || 320, Hh = el.clientHeight || 300;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W, Hh);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene(); const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x5a4030, 0.6));
    const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(-1, -1.2, 2.2); scene.add(dl);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9a6a35, metalness: 0.85, roughness: 0.38 }));
    scene.add(mesh);
    const cam = new THREE.PerspectiveCamera(30, W / Hh, r / 50, r * 20); cam.up.set(0, 0, 1);
    cam.position.set(r * 1.2, -r * 2.2, r * 1.5);
    const ctl = new OrbitControls(cam, renderer.domElement); ctl.target.set(0, 0, size.z * 0.4); ctl.enableDamping = true; ctl.autoRotate = true; ctl.autoRotateSpeed = 2.2; ctl.enablePan = false;
    ctl.minDistance = r * 0.8; ctl.maxDistance = r * 6; ctl.update();
    renderer.domElement.addEventListener('pointerdown', () => (ctl.autoRotate = false));
    el.innerHTML = ''; el.appendChild(renderer.domElement);
    el.insertAdjacentHTML('beforeend', '<span class="v3hint">Mit dem Finger drehen, mit zwei Fingern zoomen</span>');
    const loop = () => { if (!el.isConnected) { renderer.dispose(); geo.dispose(); return; } ctl.update(); renderer.render(scene, cam); requestAnimationFrame(loop); };
    loop();
  } catch (e) {
    const h = el.querySelector('.v3hint'); if (h) h.textContent = 'Das 3D-Modell braucht beim ersten Mal Internet.';
    console.warn(e);
  }
}
