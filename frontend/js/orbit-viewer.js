(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;

  let scene, camera, renderer;
  let earthGroup, cloudMesh;
  let raycaster, mouse = new THREE.Vector2();
  let clock = new THREE.Clock();

  const EARTH_RADIUS = 6.371;

  const shells = [];

  let rocketGroup, satelliteMesh, debrisMesh;
  const rocketObjects = [];
  let satelliteData = [];
  let debrisData = [];
  const orbitLines = [], predictionArcs = [], dangerSpheres = [];

  let autoRotate = true;
  let pinned = false;

  const layers = { rockets: true, satellites: true, debris: true, orbits: true, danger: true, predictions: true };

  const cam = { theta: Math.PI / 4, phi: Math.PI / 4, radius: 26, target: 26 };

  init();
  loadData();
  animate();

  function init() {
    const canvas = document.getElementById('orbit-canvas');

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x01030a, 0.006);

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 4000);
    updateCamera();

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputEncoding = THREE.sRGBEncoding;

    scene.add(new THREE.AmbientLight(0x6677aa, 0.55));
    const sun = new THREE.DirectionalLight(0xfff2e0, 2.2);
    sun.position.set(60, 25, 40);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x3366ff, 0.5);
    rim.position.set(-50, -10, -40);
    scene.add(rim);

    loadBackground();
    createStarfield();
    createEarth();

    raycaster = new THREE.Raycaster();
    raycaster.params.Points = { threshold: 0.2 };

    window.addEventListener('resize', onResize);
    setupControls(canvas);
    setupToggles();
    setupCameraButtons();
  }

  function createEarth() {
    earthGroup = new THREE.Group();

    const geo = new THREE.SphereGeometry(EARTH_RADIUS, 64, 48);
    const mat = new THREE.MeshPhongMaterial({ color: 0x335588, emissive: 0x06122a, emissiveIntensity: 0.5, shininess: 18 });
    const earth = new THREE.Mesh(geo, mat);
    earthGroup.add(earth);

    const loader = new THREE.TextureLoader();
    loader.crossOrigin = 'anonymous';
    const applyTex = (tex) => {
      tex.encoding = THREE.sRGBEncoding;
      mat.map = tex; mat.color.set(0xffffff); mat.emissive.set(0x0a1428);
      mat.emissiveIntensity = 0.35; mat.needsUpdate = true;
    };
    loader.load(
      'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg',
      applyTex,
      undefined,
      () => loader.load('assets/earth.png', applyTex, undefined, () => {})
    );

    const atmGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.025, 64, 48);
    const atmMat = new THREE.MeshBasicMaterial({ color: 0x4499ff, transparent: true, opacity: 0.12, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
    earthGroup.add(new THREE.Mesh(atmGeo, atmMat));

    const glowGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.12, 32, 24);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x2a6fd6, transparent: true, opacity: 0.06, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
    earthGroup.add(new THREE.Mesh(glowGeo, glowMat));

    scene.add(earthGroup);
  }

  function loadBackground() {
    const loader = new THREE.TextureLoader();
    loader.crossOrigin = 'anonymous';
    loader.load('https://unpkg.com/three-globe/example/img/night-sky.png', (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.encoding = THREE.sRGBEncoding;
      scene.background = tex;
    }, undefined, () => { scene.background = new THREE.Color(0x01030a); });
  }

  function createStarfield() {
    const g = new THREE.BufferGeometry();
    const pos = [], col = [];
    for (let i = 0; i < 1800; i++) {
      const r = 400 + Math.random() * 800;
      const t = Math.random() * Math.PI * 2;
      const p = Math.acos(2 * Math.random() - 1);
      pos.push(r * Math.sin(p) * Math.cos(t), r * Math.sin(p) * Math.sin(t), r * Math.cos(p));
      const b = 0.4 + Math.random() * 0.6;
      col.push(b, b, b * (0.85 + Math.random() * 0.15));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, vertexColors: true, transparent: true, opacity: 0.85, sizeAttenuation: true })));
  }

  function mergeGeoms(geoms) {
    const parts = geoms.map(g => (g.index ? g.toNonIndexed() : g));
    let len = 0;
    parts.forEach(p => { len += p.attributes.position.array.length; });
    const pos = new Float32Array(len), norm = new Float32Array(len);
    let o = 0;
    parts.forEach(p => {
      pos.set(p.attributes.position.array, o);
      if (p.attributes.normal) norm.set(p.attributes.normal.array, o);
      o += p.attributes.position.array.length;
    });
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    m.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    return m;
  }

  function satelliteGeometry() {
    const body = new THREE.BoxGeometry(0.14, 0.14, 0.2);
    const panelL = new THREE.BoxGeometry(0.34, 0.01, 0.16); panelL.translate(-0.26, 0, 0);
    const panelR = new THREE.BoxGeometry(0.34, 0.01, 0.16); panelR.translate(0.26, 0, 0);
    const dish = new THREE.CylinderGeometry(0, 0.07, 0.08, 8); dish.rotateX(Math.PI / 2); dish.translate(0, 0, 0.14);
    return mergeGeoms([body, panelL, panelR, dish]);
  }

  function rocketModel(color) {
    const group = new THREE.Group();
    const white = new THREE.MeshPhongMaterial({ color: 0xeef2ff, shininess: 60, emissive: 0x223344, emissiveIntensity: 0.2 });
    const accent = new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.6 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.34, 16), white);
    group.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 16), accent);
    nose.position.y = 0.25; group.add(nose);
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.1, 0.07), accent);
      const a = (i / 4) * Math.PI * 2;
      fin.position.set(Math.cos(a) * 0.075, -0.16, Math.sin(a) * 0.075);
      group.add(fin);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 12), new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    flame.position.y = -0.27; flame.rotation.x = Math.PI; group.add(flame);
    group.userData.flame = flame;

    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
    group.add(halo); group.userData.halo = halo;
    return group;
  }

  function displayRadius(altKm) {
    const a = Math.max(120, altKm || 500);
    return EARTH_RADIUS + (1 - Math.exp(-a / 1400)) * 9.5;
  }

  function shellGroup(speed) {
    const g = new THREE.Group();
    scene.add(g);
    shells.push({ group: g, speed });
    return g;
  }

  const MAX_SATELLITES = 900;
  const MAX_DEBRIS = 800;
  const MAX_DANGER_SPHERES = 8;

  function attachSphereRaycast(mesh, unitRadius) {
    const _m = new THREE.Matrix4(), _c = new THREE.Vector3(), _s = new THREE.Vector3(), _sphere = new THREE.Sphere();
    mesh.raycast = function (raycaster, intersects) {
      if (this.visible === false) return;
      this.updateWorldMatrix(true, false);
      for (let i = 0; i < this.count; i++) {
        this.getMatrixAt(i, _m);
        _m.premultiply(this.matrixWorld);
        _c.setFromMatrixPosition(_m);
        _s.setFromMatrixScale(_m);
        _sphere.set(_c, unitRadius * Math.max(_s.x, _s.y, _s.z) * 1.4);
        if (raycaster.ray.intersectsSphere(_sphere)) {
          intersects.push({ distance: raycaster.ray.origin.distanceTo(_c), point: _c.clone(), instanceId: i, object: this });
        }
      }
    };
  }

  function loadAsteroidGeometry() {
    return new Promise((resolve) => {
      const fallback = () => { const g = new THREE.IcosahedronGeometry(1, 0); return g; };
      if (!THREE.GLTFLoader) { resolve(fallback()); return; }
      new THREE.GLTFLoader().load('assets/asteroid.glb', (gltf) => {
        let geo = null;
        gltf.scene.traverse(o => { if (!geo && o.isMesh) geo = o.geometry; });
        if (!geo) { resolve(fallback()); return; }
        geo = geo.clone();
        geo.computeBoundingSphere();
        const r = (geo.boundingSphere && geo.boundingSphere.radius) || 1;
        geo.scale(1 / r, 1 / r, 1 / r);
        geo.center();
        if (!geo.attributes.normal) geo.computeVertexNormals();
        resolve(geo);
      }, undefined, () => resolve(fallback()));
    });
  }

  async function loadData() {
    setStatus('LOADING TELEMETRY…');
    const [rockets, alerts, riskFields, objects, asteroidGeo] = await Promise.all([
      VyomaAPI.get('/fleet').catch(() => ({ rockets: [] })),
      VyomaAPI.get('/dashboard/alerts').catch(() => []),
      VyomaAPI.get('/risk-fields').catch(() => []),
      VyomaAPI.get('/objects?limit=900').catch(() => ({ objects: [], total: 0 })),
      loadAsteroidGeometry(),
    ]);

    const rocketList = Array.isArray(rockets) ? rockets : (rockets.rockets || []);
    const alertList = Array.isArray(alerts) ? alerts : (alerts.alerts || []);
    const fieldList = Array.isArray(riskFields) ? riskFields : (riskFields.data || []);
    const objList = (Array.isArray(objects) ? objects : (objects.objects || [])).slice(0, MAX_SATELLITES);
    const objTotal = (objects && objects.total) || objList.length;

    buildRockets(rocketList);
    buildSatellites(objList);
    const debrisTotal = buildDebris(fieldList, asteroidGeo);
    const zones = buildDangerZones(fieldList);

    setText('stat-rockets', rocketList.length);
    setText('stat-satellites', objTotal.toLocaleString());
    setText('stat-debris', debrisTotal.toLocaleString());
    setText('stat-danger-zones', zones.toLocaleString());
    setText('stat-collisions', alertList.length);
    setStatus('LIVE TRACKING');

    const ld = document.getElementById('orbit-loading');
    if (ld) { ld.classList.add('fade-out'); setTimeout(() => ld.remove(), 700); }
  }

  function buildRockets(list) {
    rocketGroup = new THREE.Group();
    scene.add(rocketGroup);
    const up = new THREE.Vector3(0, 1, 0);
    list.forEach((r, i) => {
      const radius = displayRadius(r.altitude_km || r.orbit_altitude_km || 500);
      const ang = (i / Math.max(list.length, 1)) * Math.PI * 2 + 0.3;
      const inc = (Math.random() - 0.5) * 1.1;
      const pos = new THREE.Vector3(radius * Math.cos(ang), radius * Math.sin(inc) * 0.6, radius * Math.sin(ang));

      const color = r.status === 'FAILED' ? 0xff5555 : 0x00ff88;
      const m = rocketModel(color);
      m.position.copy(pos);
      m.quaternion.setFromUnitVectors(up, pos.clone().normalize());
      m.userData = { kind: 'rocket', data: r };
      rocketGroup.add(m);
      rocketObjects.push({ mesh: m, data: r });

      if (r.status !== 'FAILED') addOrbit(radius, inc, color, 0.14);
      addPredictionArc(radius, ang, inc);
    });
  }

  function buildSatellites(objList) {
    if (!objList.length) return;
    const geo = satelliteGeometry();
    const mat = new THREE.MeshPhongMaterial({ color: 0xffffff, emissive: 0x16344f, emissiveIntensity: 0.5, shininess: 40 });
    const mesh = new THREE.InstancedMesh(geo, mat, objList.length);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(objList.length * 3), 3);

    const dummy = new THREE.Object3D();
    const palette = { PAYLOAD: [0.45, 0.8, 1.0], ROCKET_BODY: [1.0, 0.75, 0.35], DEBRIS: [1.0, 0.4, 0.4], UNKNOWN: [0.6, 0.7, 0.85] };
    satelliteData = [];

    objList.forEach((o, i) => {
      const radius = displayRadius(o.estimated_altitude_km || 550);
      const t = Math.random() * Math.PI * 2;
      const p = Math.acos(2 * Math.random() - 1);
      const x = radius * Math.sin(p) * Math.cos(t);
      const y = radius * Math.cos(p) * 0.85;
      const z = radius * Math.sin(p) * Math.sin(t);
      dummy.position.set(x, y, z);
      dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const s = 0.55 + Math.random() * 0.5;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const c = palette[o.object_type] || palette.UNKNOWN;
      mesh.setColorAt(i, new THREE.Color(c[0], c[1], c[2]));
      satelliteData.push({ id: o.id, name: o.object_name, type: o.object_type || 'PAYLOAD', alt: o.estimated_altitude_km });
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.userData.kind = 'satellites';
    attachSphereRaycast(mesh, 0.34);

    const g = shellGroup(0.012);
    g.add(mesh);
    satelliteMesh = mesh;
  }

  function buildDebris(fieldList, asteroidGeo) {
    let total = 0;
    const instances = [];

    fieldList.forEach(f => { total += f.object_count || 0; });
    const budget = MAX_DEBRIS;
    fieldList.forEach(f => {
      const cnt = f.object_count || 0;
      const risk = f.risk_score || 0;
      const altMin = f.altitude_min || f.min_altitude_km || 400;
      const altMax = f.altitude_max || f.max_altitude_km || 500;
      const share = total ? cnt / total : 1 / Math.max(fieldList.length, 1);
      const show = Math.max(2, Math.round(budget * share));
      for (let i = 0; i < show && instances.length < budget; i++) {
        const alt = altMin + Math.random() * (altMax - altMin);
        const radius = displayRadius(alt);
        const t = Math.random() * Math.PI * 2;
        const p = Math.acos(2 * Math.random() - 1);
        instances.push({
          x: radius * Math.sin(p) * Math.cos(t),
          y: radius * Math.cos(p) * 0.9,
          z: radius * Math.sin(p) * Math.sin(t),
          risk, alt, level: f.risk_level || (risk > 0.7 ? 'HIGH' : risk > 0.3 ? 'MEDIUM' : 'LOW'),
        });
      }
    });
    if (!instances.length) return total;

    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.08, flatShading: false });
    const mesh = new THREE.InstancedMesh(asteroidGeo, mat, instances.length);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(instances.length * 3), 3);
    const dummy = new THREE.Object3D();
    debrisData = [];
    instances.forEach((d, i) => {
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      dummy.scale.setScalar(0.07 + d.risk * 0.12 + Math.random() * 0.04);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const c = d.risk > 0.7 ? new THREE.Color(0xff4d4d) : d.risk > 0.3 ? new THREE.Color(0xff9933) : new THREE.Color(0xb0b6c2);
      mesh.setColorAt(i, c);
      debrisData.push(d);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.userData.kind = 'debris';
    attachSphereRaycast(mesh, 1.0);

    const g = shellGroup(-0.02);
    g.add(mesh);
    debrisMesh = mesh;
    return total;
  }

  function buildDangerZones(fieldList) {
    const bands = new Map();
    let zoneCount = 0;
    fieldList.forEach(f => {
      const risk = f.risk_score || 0;
      if (risk <= 0.5) return;
      zoneCount++;
      const altMax = f.altitude_max || f.max_altitude_km || 500;
      const key = Math.round(altMax / 100) * 100;
      const cur = bands.get(key);
      if (!cur || risk > cur.risk) bands.set(key, { altMax, risk });
    });
    Array.from(bands.values())
      .sort((a, b) => b.risk - a.risk)
      .slice(0, MAX_DANGER_SPHERES)
      .forEach(b => {
        const geo = new THREE.SphereGeometry(displayRadius(b.altMax), 24, 18);
        const mat = new THREE.MeshBasicMaterial({
          color: b.risk > 0.7 ? 0xff2a2a : 0xff8c1a,
          transparent: true, opacity: 0.04 + b.risk * 0.04,
          side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        const m = new THREE.Mesh(geo, mat);
        m.userData.baseOpacity = mat.opacity;
        scene.add(m);
        dangerSpheres.push(m);
      });
    return zoneCount;
  }

  function addOrbit(radius, inc, color, opacity) {
    const pts = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      pts.push(new THREE.Vector3(radius * Math.cos(a), radius * Math.sin(inc) * Math.sin(a) * 0.6, radius * Math.sin(a)));
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
    scene.add(line); orbitLines.push(line);
  }

  function addPredictionArc(radius, startAng, inc) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = startAng + (i / 40) * (Math.PI / 2.2);
      pts.push(new THREE.Vector3(radius * Math.cos(a), radius * Math.sin(inc) * Math.sin(a) * 0.6, radius * Math.sin(a)));
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.55 }));
    scene.add(line); predictionArcs.push(line);
  }

  let hoverPending = false;
  function onMouseMove(e) {
    lastMouse = e;
    if (hoverPending) return;
    hoverPending = true;
    requestAnimationFrame(() => { hoverPending = false; doHover(lastMouse); });
  }
  let lastMouse = null;

  function pick(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);

    const targets = [];
    if (layers.rockets && rocketGroup) rocketGroup.children.forEach(m => targets.push(m));
    if (layers.satellites && satelliteMesh) targets.push(satelliteMesh);
    if (layers.debris && debrisMesh) targets.push(debrisMesh);
    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) return null;

    const hit = hits[0];
    let obj = hit.object;
    if (obj === satelliteMesh) return { kind: 'satellite', data: satelliteData[hit.instanceId], point: hit.point };
    if (obj === debrisMesh) return { kind: 'debris', data: debrisData[hit.instanceId], point: hit.point };
    while (obj && !obj.userData.kind) obj = obj.parent;
    if (obj && obj.userData.kind === 'rocket') return { kind: 'rocket', data: obj.userData.data, point: hit.point };
    return null;
  }

  function doHover(e) {
    if (!e) return;
    const tip = document.getElementById('orbit-tooltip');
    const found = pick(e);
    renderer.domElement.style.cursor = found ? 'pointer' : 'grab';
    if (!found || !found.data) { tip.style.display = 'none'; return; }

    tip.style.display = 'block';
    tip.style.left = (e.clientX + 16) + 'px';
    tip.style.top = (e.clientY - 8) + 'px';
    document.getElementById('tooltip-title').textContent = titleFor(found);
    document.getElementById('tooltip-body').innerHTML = bodyFor(found, false);
  }

  function onClick(e) {
    const found = pick(e);
    if (!found || !found.data) { if (!pinned) hideInfo(); return; }
    if (found.kind === 'rocket' && (found.data.rocket_id)) {

      window.location.href = `rocket.html?id=${encodeURIComponent(found.data.rocket_id)}`;
      return;
    }
    showInfo(found);
  }

  function titleFor(f) {
    if (f.kind === 'rocket') return f.data.name || f.data.rocket_id;
    if (f.kind === 'satellite') return f.data ? f.data.name : 'Satellite';
    return 'Orbital Debris';
  }

  function bodyFor(f, full) {
    const d = f.data || {};
    if (f.kind === 'rocket') {
      return `Status: ${d.status || 'ACTIVE'}<br>
        Altitude: ${fmt(d.altitude_km || d.orbit_altitude_km)} km<br>
        Target: ${fmt(d.target_altitude_km)} km<br>
        Fuel: ${fmt(d.fuel_remaining)}%<br>
        Readiness: ${d.launch_readiness != null ? (d.launch_readiness * 100).toFixed(0) : '—'}%<br>
        Failure&nbsp;risk: ${d.failure_probability != null ? (d.failure_probability * 100).toFixed(1) : '—'}%
        ${full ? '' : '<br><span style="opacity:.6">click → open digital twin</span>'}`;
    }
    if (f.kind === 'satellite') {
      return `Catalog ID: <b>${d.id ?? '—'}</b><br>
        Type: ${d.type || 'PAYLOAD'}<br>
        Est. altitude: ${fmt(d.alt)} km<br>
        Orbit class: ${orbitClass(d.alt)}
        ${full ? '' : '<br><span style="opacity:.6">click to pin details</span>'}`;
    }
    return `Risk level: <b>${d.level || '—'}</b><br>
      Risk score: ${d.risk != null ? (d.risk * 100).toFixed(0) : '—'}%<br>
      Altitude: ${fmt(d.alt)} km<br>
      Orbit class: ${orbitClass(d.alt)}
      ${full ? '' : '<br><span style="opacity:.6">click to pin details</span>'}`;
  }

  function showInfo(f) {
    pinned = true;
    const panel = document.getElementById('orbit-info');
    const d = f.data || {};
    document.getElementById('orbit-info-kind').textContent =
      f.kind === 'satellite' ? 'SATELLITE / TRACKED OBJECT' : f.kind === 'debris' ? 'ORBITAL DEBRIS' : 'ROCKET';
    document.getElementById('orbit-info-kind').className = 'orbit-info-kind ' + f.kind;
    document.getElementById('orbit-info-title').textContent = titleFor(f);
    document.getElementById('orbit-info-body').innerHTML = bodyFor(f, true);

    const actions = document.getElementById('orbit-info-actions');
    if (f.kind === 'satellite' && d.name) {
      actions.innerHTML = `<a class="orbit-btn" style="text-decoration:none;text-align:center" href="ssa.html?q=${encodeURIComponent(d.name)}">Inspect in SSA →</a>`;
    } else {
      actions.innerHTML = '';
    }
    panel.style.display = 'block';
    document.getElementById('orbit-tooltip').style.display = 'none';
  }

  function hideInfo() { pinned = false; const p = document.getElementById('orbit-info'); if (p) p.style.display = 'none'; }

  function orbitClass(alt) {
    if (alt == null) return '—';
    if (alt < 2000) return 'LEO';
    if (alt < 35000) return 'MEO';
    return 'GEO';
  }
  function fmt(v) { return v != null ? Number(v).toFixed(1) : '—'; }

  function setupControls(canvas) {
    let dragging = false, prev = { x: 0, y: 0 }, moved = 0;
    canvas.addEventListener('mousedown', e => { dragging = true; moved = 0; prev = { x: e.clientX, y: e.clientY }; canvas.style.cursor = 'grabbing'; });
    window.addEventListener('mouseup', e => {
      canvas.style.cursor = 'grab';
      if (dragging && moved < 6) onClick(e);
      dragging = false;
    });
    canvas.addEventListener('mousemove', e => {
      onMouseMove(e);
      if (!dragging) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      moved += Math.abs(dx) + Math.abs(dy);
      cam.theta -= dx * 0.005;
      cam.phi = Math.max(0.08, Math.min(Math.PI - 0.08, cam.phi - dy * 0.005));
      prev = { x: e.clientX, y: e.clientY };
      autoRotate = false; syncAutoBtn();
      updateCamera();
    });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      cam.target = Math.max(8.5, Math.min(120, cam.target + e.deltaY * 0.02));
    }, { passive: false });

    canvas.addEventListener('touchstart', e => { if (e.touches.length === 1) { dragging = true; prev = { x: e.touches[0].clientX, y: e.touches[0].clientY }; } });
    canvas.addEventListener('touchmove', e => {
      if (!dragging || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - prev.x, dy = e.touches[0].clientY - prev.y;
      cam.theta -= dx * 0.005;
      cam.phi = Math.max(0.08, Math.min(Math.PI - 0.08, cam.phi - dy * 0.005));
      prev = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      autoRotate = false; syncAutoBtn(); updateCamera();
    });
    canvas.addEventListener('touchend', () => dragging = false);
    canvas.style.cursor = 'grab';
  }

  function updateCamera() {
    camera.position.x = cam.radius * Math.sin(cam.phi) * Math.cos(cam.theta);
    camera.position.y = cam.radius * Math.cos(cam.phi);
    camera.position.z = cam.radius * Math.sin(cam.phi) * Math.sin(cam.theta);
    camera.lookAt(0, 0, 0);
  }

  function setupToggles() {
    const bind = (id, key, apply) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', e => { layers[key] = e.target.checked; apply(e.target.checked); });
    };
    bind('toggle-rockets', 'rockets', v => { if (rocketGroup) rocketGroup.visible = v; });
    bind('toggle-satellites', 'satellites', v => { if (satelliteMesh) satelliteMesh.visible = v; });
    bind('toggle-debris', 'debris', v => { if (debrisMesh) debrisMesh.visible = v; });
    bind('toggle-orbits', 'orbits', v => orbitLines.forEach(l => l.visible = v));
    bind('toggle-danger', 'danger', v => dangerSpheres.forEach(s => s.visible = v));
    bind('toggle-predictions', 'predictions', v => predictionArcs.forEach(a => a.visible = v));
    document.getElementById('orbit-info-close').addEventListener('click', hideInfo);
  }

  function setupCameraButtons() {
    const set = (t, p, r) => { cam.theta = t; cam.phi = p; cam.target = cam.radius = r; updateCamera(); };
    document.getElementById('btn-reset-cam').addEventListener('click', () => set(Math.PI / 4, Math.PI / 4, 26));
    document.getElementById('btn-top-view').addEventListener('click', () => set(0, 0.12, 32));
    document.getElementById('btn-side-view').addEventListener('click', () => set(0, Math.PI / 2, 26));
    document.getElementById('btn-auto-rotate').addEventListener('click', () => { autoRotate = !autoRotate; syncAutoBtn(); });
  }
  function syncAutoBtn() { const b = document.getElementById('btn-auto-rotate'); if (b) b.textContent = 'Auto-Rotate: ' + (autoRotate ? 'ON' : 'OFF'); }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    cam.radius += (cam.target - cam.radius) * 0.12;
    if (autoRotate) cam.theta += dt * 0.05;
    updateCamera();

    if (earthGroup) earthGroup.rotation.y += dt * 0.02;
    shells.forEach(s => { s.group.rotation.y += dt * s.speed; });

    for (let i = 0; i < rocketObjects.length; i++) {
      const halo = rocketObjects[i].mesh.userData.halo;
      if (halo) { const s = 1 + Math.sin(t * 2 + i) * 0.18; halo.scale.set(s, s, s); }
    }
    for (let i = 0; i < dangerSpheres.length; i++) {
      const s = dangerSpheres[i];
      if (s.visible) s.material.opacity = s.userData.baseOpacity * (0.7 + Math.sin(t * 0.8 + i) * 0.3);
    }

    renderer.render(scene, camera);
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function setStatus(s) { const el = document.getElementById('hud-status'); if (el) el.textContent = s; }
  function setText(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }

})();
