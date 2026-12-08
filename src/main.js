import { addRaceCars, createElevatedTrackCurve } from './race-cars.js';
import { importedGrassView, importedViewpoint, loadCircuitAsset } from './imported-scene.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { grassAreas, ticketAreas, ticketPrices } from './ticket-areas.js';
import { centerline, stands, trackAnchor } from './layout.js';

const el = (id) => document.getElementById(id);
const loadingScreen = el('loading-screen');
const assetStatus = el('asset-status');
const assetProgress = el('asset-progress');
const assetPercent = el('asset-percent');
const assetRetry = el('asset-retry');
assetRetry.addEventListener('click', () => window.location.reload());

function showLoadingError(message) {
  assetStatus.textContent = message;
  assetProgress.hidden = true;
  assetPercent.hidden = true;
  assetRetry.hidden = false;
}
let current = stands[0];
let mode = 'overview';
let selectedRow = 'middle';
const canvasHost = el('scene');
const compactLayout = matchMedia('(max-width: 800px)');
const panelToggle = el('panel-toggle');
let updateCameraLayout = () => {};
function setPanel(open) {
  el('panel-content').hidden = !open;
  panelToggle.setAttribute('aria-expanded', String(open));
  panelToggle.textContent = '选票与价格';
  updateCameraLayout();
}
panelToggle.addEventListener('click', () => setPanel(el('panel-content').hidden));
compactLayout.addEventListener('change', () => setPanel(!compactLayout.matches));
setPanel(!compactLayout.matches);

let enterView = () => {};
let highlight = () => {};

const locations = [...stands, ...grassAreas].sort((a,b) => a.id.localeCompare(b.id));
const locationName = location => location.id + (location.grass ? ' 草地看台' : ' 看台');

const standSurfaces = {
  A: /^aa_[1-4]$/,
  B: /^sha_grandstand_group_d/,
  E: /^standard_2/,
  H: /^sha_grandstand_underbrolly_b/,
  K: /^sha_grandstand_underbrolly_b/
};
const standTravel = {A:240, B:135, E:110, F:6, H:210, J:6, K:175};
const terrainMaterials = new Set(['tarmac','Prato','Out','Kerb_giallo','base','base!0','32','14','16','17','28']);

function selectStand(stand, position = 'middle') {
  current = stand;
  selectedRow = position;
  for (const button of el('stands').children) {
    button.setAttribute('aria-pressed', String(button.dataset.stand === stand.id));
  }
  highlight();
}

function openLocation(stand, position) {
  selectStand(stand, position);
  enterView();
  if (compactLayout.matches) setPanel(false);
}

const pricePeriod = el('price-period');
const priceList = el('ticket-prices');
const priceFormat = new Intl.NumberFormat('zh-CN');
function renderPrices() {
  priceList.replaceChildren();
  for (const ticket of ticketAreas) {
    const price = ticketPrices[ticket.id]?.[pricePeriod.value];
    if (price === undefined) continue;
    const button = document.createElement('button');
    button.type = 'button';
    const name = document.createElement('span');
    name.textContent = ticket.label;
    const amount = document.createElement('strong');
    amount.textContent = '¥' + priceFormat.format(price);
    button.append(name, amount);
    button.addEventListener('click', () => {
      openLocation(locations.find(location => location.id === ticket.stand), ticket.position);
    });
    priceList.append(button);
  }
}
pricePeriod.addEventListener('change', renderPrices);
renderPrices();

for (const stand of locations) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.stand = stand.id;
  button.textContent = stand.id;
  button.setAttribute('aria-label', locationName(stand));
  button.addEventListener('click', () => openLocation(stand));
  el('stands').append(button);
}
selectStand(current);
const quickRows = el('quick-rows');
const rowLabels = {front:'前排', middle:'中排', back:'后排'};
for (const [value, name] of Object.entries(rowLabels)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.dataset.row = value;
  button.addEventListener('click', () => {
    selectedRow = value;
    enterView();
  });
  quickRows.append(button);
}
function updateQuickRows() {
  quickRows.hidden = false;
  for (const button of quickRows.children) {
    button.setAttribute('aria-pressed', String(button.dataset.row === selectedRow));
  }
}
updateQuickRows();

function setupScene() {
  const renderer = new THREE.WebGLRenderer({ antialias:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  canvasHost.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#b3cedc');
  scene.fog = new THREE.Fog('#b3cedc', 4600, 6300);
  scene.add(new THREE.HemisphereLight('#f5ffff', '#394b35', 2.3));
  const sun = new THREE.DirectionalLight('#fff2d9', 2);
  sun.position.set(-400, 700, 200);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(48, 1, .2, 6500);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxDistance = 4500;
  controls.maxPolarAngle = Math.PI / 2.03;
  let modelReady = false;
  const center = new THREE.Box3().setFromPoints(centerline).getCenter(new THREE.Vector3());
  // Background ground sits below the GLB's lowest circuit surfaces.
  const ground = new THREE.Mesh(new THREE.BoxGeometry(7000, 2, 7000),
    new THREE.MeshBasicMaterial({ color:'#c3cfae' }));
  ground.position.set(center.x,-9,center.z);
  scene.add(ground);
  const elevatedCurve = createElevatedTrackCurve();
  const clickable = [];
  const overviewLabels = [];
  const turnMarkers = [[1,6],[2,19],[3,25],[4,34],[5,41],[6,50],[7,62],[8,70],
    [9,78],[10,85],[11,96],[12,104],[13,119],[14,131],[15,137],[16,139]];


  function label(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.roundRect(2, 3, 124, 58, 14);
    ctx.fillStyle = '#253b44';
    ctx.fill();
    ctx.strokeStyle = '#a9c2c9';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f4faf9';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text,64,32);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:texture}));
    sprite.scale.set(45,22.5,1);
    return sprite;
  }

  for (const [turn, index] of turnMarkers) {
    const point = centerline[index];
    const sign = label('T' + turn);
    sign.position.set(point.x, 1, point.z);
    sign.scale.set(29,14.5,1);
    sign.material.depthTest = false;
    overviewLabels.push(sign);
    scene.add(sign);
  }

  for (const stand of locations) {
    const marker = label(stand.id);
    const position = stand.grass ? importedGrassView(stand.id).position : importedViewpoint(stand.id, 'middle');
    marker.position.copy(position);
    marker.position.y += stand.grass ? 12 : stand.roof ? 27 : 19;
    marker.userData.stand = stand;
    overviewLabels.push(marker);
    clickable.push(marker);
    scene.add(marker);
  }

  const drag = { active:false, yaw:0, pitch:0, base:0, x:0, y:0, distance:0 };
  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const canvas = renderer.domElement;
  const freeButton = el('free-view');
  const seatMove = el('seat-move');
  const freeMove = el('free-move');
  const freeBounds = new THREE.Box3();
  const groundMeshes = [];
  const solidMeshes = [];
  const meshBounds = new Map();
  const groundRay = new THREE.Raycaster();
  const collisionRay = new THREE.Raycaster();
  const down = new THREE.Vector3(0,-1,0);
  const seatRight = new THREE.Vector3();
  let seatHeight = 0;
  let seatShift = 0;
  let seatSurfaces = [];
  let freeFloor = -3;
  freeButton.disabled = true;

  function shiftSeat(direction) {
    if (mode !== 'seat' || !modelReady) return;
    const limit = standTravel[current.id] ?? 32;
    const next = new THREE.Vector3();
    const movement = new THREE.Vector3();
    const steps = current.grass ? 2 : 8;
    for (let step = 0; step < steps; step++) {
      if (Math.abs(seatShift + direction) > limit) break;
      next.copy(camera.position).addScaledVector(seatRight, direction);
      // Stay above the current seating tier and below the roof.
      groundRay.set(next.clone().addScaledVector(down, .65), down);
      groundRay.far = current.grass ? 16 : 5.5;
      const surface = groundRay.intersectObjects(seatSurfaces, false)[0];
      if (!surface) break;
      next.y = Math.max(seatHeight, next.y - .35, surface.point.y + 1.35);
      movement.copy(next).sub(camera.position);
      const distance = movement.length();
      movement.divideScalar(distance);
      collisionRay.far = distance + .3;
      const nearby = solidMeshes.filter(mesh =>
        meshBounds.get(mesh).distanceToPoint(camera.position) <= distance + .3);
      collisionRay.set(camera.position, movement);
      if (collisionRay.intersectObjects(nearby, false).length) break;
      // The reverse ray also catches single-sided walls facing away from travel.
      collisionRay.set(next.clone().addScaledVector(movement, .3), movement.negate());
      if (collisionRay.intersectObjects(nearby, false).length) break;
      camera.position.copy(next);
      seatShift += direction;
    }
    aim();
  }

  function terrainHeight(x, z) {
    groundRay.far = Infinity;
    groundRay.set(new THREE.Vector3(x,freeBounds.max.y + 100,z),down);
    return groundRay.intersectObjects(groundMeshes, false)[0]?.point.y;
  }

  function advanceFree(x, z) {
    const nextX = camera.position.x + x;
    const nextZ = camera.position.z + z;
    if (nextX < freeBounds.min.x || nextX > freeBounds.max.x ||
        nextZ < freeBounds.min.z || nextZ > freeBounds.max.z) return false;

    let floor = terrainHeight(nextX, nextZ);
    if (floor === undefined) {
      // Small gaps between GLB terrain tiles can sit directly under a column.
      const nearby = [[2,0],[-2,0],[0,2],[0,-2]]
        .map(([dx,dz]) => terrainHeight(nextX + dx, nextZ + dz))
        .filter(height => height !== undefined);
      if (!nearby.length) return false;
      floor = Math.max(freeFloor, ...nearby);
    }
    freeFloor = floor;
    camera.position.set(nextX, Math.max(camera.position.y, freeFloor + 2), nextZ);
    return true;
  }

  function moveFree(key) {
    if (mode !== 'free') return;
    const yaw = drag.base + drag.yaw;
    let dx = 0;
    let dz = 0;
    const step = 3;
    if (key === 'w' || key === 's') {
      const distance = key === 'w' ? step : -step;
      dx = Math.sin(yaw) * distance;
      dz = Math.cos(yaw) * distance;
    } else if (key === 'a' || key === 'd') {
      const distance = key === 'd' ? step : -step;
      dx = -Math.cos(yaw) * distance;
      dz = Math.sin(yaw) * distance;
    } else {
      camera.position.y = THREE.MathUtils.clamp(camera.position.y + (key === 'e' ? 6 : -6), freeFloor + 2, 150);
    }
    if (dx || dz) {
      for (let i = 0; i < 4; i++) {
        if (advanceFree(dx, dz)) continue;
        const movedX = Math.abs(dx) > .01 && advanceFree(dx, 0);
        const movedZ = Math.abs(dz) > .01 && advanceFree(0, dz);
        if (!movedX && !movedZ) break;
      }
    }
    aim();
  }

  function startFree() {
    mode = 'free';
    controls.enabled = false;
    flightButton.textContent = '飞行圈';
    camera.position.copy(trackAnchor([139,0], .61));
    camera.position.y = 30;
    freeFloor = terrainHeight(camera.position.x, camera.position.z) ?? -3;
    Object.assign(drag, {base:-Math.PI / 2,yaw:0,pitch:-.22});
    camera.fov = 62;
    camera.near = .3;
    if (compactLayout.matches) setPanel(false);
    el('view-name').hidden = false;
    el('view-name').textContent = '全场自由移动';
    el('hint').textContent = compactLayout.matches ? '拖动环顾 · 按钮移动' : '拖动环顾 · WASD 移动 · Q/E 降升';
    aim();
    updateCameraLayout();
    highlight();
    canvas.focus({preventScroll:true});
  }

  seatMove.addEventListener('click', event => {
    const direction = event.target.dataset.shift;
    if (direction) shiftSeat(Number(direction));
  });
  freeMove.addEventListener('click', event => {
    const key = event.target.dataset.move;
    if (key) moveFree(key);
  });
  freeButton.addEventListener('click', () => mode === 'free' ? overview() : startFree());

  function aim() {
    const yaw = drag.base + drag.yaw;
    const direction = new THREE.Vector3(Math.sin(yaw)*Math.cos(drag.pitch),Math.sin(drag.pitch),Math.cos(yaw)*Math.cos(drag.pitch));
    camera.lookAt(camera.position.clone().add(direction));
  }
  updateCameraLayout = () => {
    const {clientWidth:width, clientHeight:height} = canvasHost;
    if (!width || !height) return;
    const offsetX = compactLayout.matches ? (mode === 'overview' ? 28 : 0) : (el('panel-content').hidden ? 75 : 155);
    const offsetY = mode === 'overview' ? (compactLayout.matches ? 62 : 78) : 0;
    if (mode === 'flight' || mode === 'free') camera.clearViewOffset();
    else camera.setViewOffset(width,height,offsetX,offsetY,width,height);
    camera.updateProjectionMatrix();
  };
  function frameOverview() {
    const effectiveAspect = compactLayout.matches ? camera.aspect :
      Math.max(.65, camera.aspect - 300 / Math.max(1, canvasHost.clientHeight));
    const fit = Math.max(1.06, (compactLayout.matches ? 1.08 : 1.02) / effectiveAspect);
    camera.position.set(-900, 1470, 760).multiplyScalar(fit).add(center);
  }
  const flightButton = el('flight');
  const flightPoint = new THREE.Vector3();
  const flightAhead = new THREE.Vector3();
  const flightSpeed = 0.75;
  const lapSeconds = 48 / flightSpeed;
  let flightStart;
  let shownProgress = -1;

  function frameFlight(progress) {
    const path = elevatedCurve;
    const lookAhead = 95 / path.getLength();
    path.getPointAt(progress % 1, flightPoint);
    path.getPointAt((progress + lookAhead) % 1, flightAhead);
    camera.position.copy(flightPoint);
    camera.position.y += 27;
    camera.lookAt(flightAhead.x, flightAhead.y + 2, flightAhead.z);
  }

  function startFlight() {
    mode = 'flight';
    flightStart = undefined;
    shownProgress = -1;
    controls.enabled = false;
    camera.fov = 66;
    camera.near = 1;
    updateCameraLayout();
    if (compactLayout.matches) setPanel(false);
    el('view-name').hidden = false;
    frameFlight(0);
    flightButton.textContent = '结束飞行';
    el('view-name').textContent = '飞行圈';
    el('hint').textContent = '第 1 圈 · 0%';
    highlight();
  }

  function updateFlight(time) {
    if (mode !== 'flight') return;
    flightStart ??= time;
    const progress = (time - flightStart) / (lapSeconds * 1000);
    if (progress >= 1) {
      overview();
      el('hint').textContent = '已完成一圈 · 拖动旋转';
      return;
    }
    frameFlight(progress);
    const percent = Math.floor(progress * 100);
    if (percent === shownProgress) return;
    shownProgress = percent;
    el('hint').textContent = '第 1 圈 · ' + percent + '%';
  }

  function overview() {
    mode = 'overview';
    flightButton.textContent = '飞行圈';
    controls.enabled = true;
    camera.fov = 48;
    camera.near = 12;
    frameOverview();
    controls.target.copy(center);
    controls.update();
    camera.updateProjectionMatrix();
    updateCameraLayout();
    el('view-name').hidden = true;
    el('view-name').textContent = '';
    el('hint').textContent = '拖动旋转 · 滚动缩放';
    highlight();
  }

  highlight = () => {
    seatMove.hidden = mode !== 'seat';
    freeMove.hidden = mode !== 'free';
    freeButton.setAttribute('aria-pressed', String(mode === 'free'));
    updateQuickRows();
    for (const sign of overviewLabels) {
      sign.visible = modelReady && mode === 'overview';
      const stand = sign.userData.stand;
      if (!stand) continue;
      const selected = stand === current;
      const scale = selected ? 1.25 : 1;
      sign.scale.set(45 * scale, 22.5 * scale, 1);
      sign.material.color.set(selected ? '#ffffff' : '#c9dde1');
      sign.material.depthTest = false;
      sign.renderOrder = selected ? 3 : 2;
    }
  };
  enterView = () => {
    mode = 'seat';
    flightButton.textContent = '飞行圈';
    controls.enabled = false;
    const grassView = current.grass ? importedGrassView(current.id, selectedRow) : null;
    camera.position.copy(grassView?.position ?? importedViewpoint(current.id, selectedRow));
    const targets = {
      A: () => trackAnchor(current.segment, current.fraction + .06),
      B: () => centerline[12],
      E: () => centerline[109],
      H: () => trackAnchor(current.segment, current.fraction).lerp(centerline[129], .25),
      K: () => trackAnchor(current.segment, current.fraction).lerp(centerline[132], .28)
    };
    const target = grassView?.target ?? targets[current.id]();
    const direction = target.clone().sub(camera.position);
    const acrossRows = current.grass ? direction :
      importedViewpoint(current.id, 'front').sub(importedViewpoint(current.id, 'back'));
    if (current.id === 'A') seatRight.copy(centerline[0]).sub(centerline[139]).normalize();
    else if (current.id === 'B') seatRight.set(0, 0, 1);
    else seatRight.set(-acrossRows.z, 0, acrossRows.x).normalize();
    const viewRight = new THREE.Vector3(-direction.z, 0, direction.x);
    if (seatRight.dot(viewRight) < 0) seatRight.negate();
    seatHeight = camera.position.y;
    seatSurfaces = current.grass ? groundMeshes :
      solidMeshes.filter(mesh => standSurfaces[current.id].test(mesh.material.name));
    seatShift = 0;
    drag.base = Math.atan2(direction.x, direction.z);
    drag.yaw = 0;
    drag.pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z));
    camera.fov = 59;
    camera.near = .2;
    aim();
    camera.updateProjectionMatrix();
    updateCameraLayout();
    el('view-name').hidden = false;
    el('view-name').textContent = locationName(current) + ' · ' + rowLabels[selectedRow] + ' · 模拟视点';
    el('hint').textContent = compactLayout.matches ? '拖动环顾 · 按钮平移' : '拖动环顾 · A/D 平移';
    highlight();
  };
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label','交互式赛车场三维场景');
  canvas.addEventListener('pointerdown', (event) => {
    Object.assign(drag,{active:true,x:event.clientX,y:event.clientY,distance:0});
    if (mode === 'seat' || mode === 'free') canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag.active) return;
    const dx = event.clientX-drag.x;
    const dy = event.clientY-drag.y;
    drag.distance += Math.hypot(dx,dy);
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (mode === 'seat' || mode === 'free') {
      drag.yaw += dx*.006;
      drag.pitch = THREE.MathUtils.clamp(drag.pitch+dy*.005,-1.15,1.15);
      aim();
    }
  });
  canvas.addEventListener('pointercancel', () => { drag.active=false; });
  canvas.addEventListener('pointerup', (event) => {
    drag.active = false;
    if (!modelReady || mode !== 'overview' || drag.distance > 6) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
    ray.setFromCamera(pointer,camera);
    const hit = ray.intersectObjects(clickable,false)[0];
    if (hit) openLocation(hit.object.userData.stand);
  });
  window.addEventListener('keydown', (event) => {
    if (event.target.closest?.('input,select,textarea,[contenteditable]') || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (mode === 'free' && ['w','a','s','d','q','e'].includes(key)) {
      event.preventDefault();
      moveFree(key);
      return;
    }
    if (mode === 'seat' && (key === 'a' || key === 'd')) {
      event.preventDefault();
      shiftSeat(key === 'd' ? 1 : -1);
      return;
    }
    if ((mode !== 'seat' && mode !== 'free') || event.target !== canvas || !event.key.startsWith('Arrow')) return;
    event.preventDefault();
    if(event.key === 'ArrowLeft') drag.yaw += .12;
    if(event.key === 'ArrowRight') drag.yaw -= .12;
    if(event.key === 'ArrowUp') drag.pitch += .09;
    if(event.key === 'ArrowDown') drag.pitch -= .09;
    drag.pitch = THREE.MathUtils.clamp(drag.pitch,-1.15,1.15);
    aim();
  });
  el('overview').addEventListener('click', overview);
  el('reset').addEventListener('click', () => {
    if (mode === 'seat') enterView();
    else if (mode === 'flight') startFlight();
    else if (mode === 'free') startFree();
    else overview();
  });
  flightButton.disabled = true;
  flightButton.addEventListener('click', () => {
    if (mode === 'flight') overview();
    else startFlight();
  });
  new ResizeObserver(() => {
    const {clientWidth:width,clientHeight:height} = canvasHost;
    if (!width || !height) return;
    renderer.setSize(width,height);
    const aspect = width / height;
    if (mode === 'overview' && Math.abs(camera.aspect - aspect) > .05) {
      camera.aspect = aspect;
      frameOverview();
      controls.update();
    }
    camera.aspect = aspect;
    updateCameraLayout();
  }).observe(canvasHost);
  overview();
  const animateCars = addRaceCars(scene, elevatedCurve);
  let racesRunning = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const raceToggle = el('race-toggle');
  function updateRaceButton() {
    raceToggle.textContent = racesRunning ? '暂停赛车' : '播放赛车';
  }
  raceToggle.addEventListener('click', () => {
    racesRunning = !racesRunning;
    updateRaceButton();
  });
  updateRaceButton();
  renderer.setAnimationLoop(time => {
    updateFlight(time);
    animateCars(time, modelReady, racesRunning);
    renderer.render(scene,camera);
  });
  loadCircuitAsset(({loaded,total}) => {
    // A compressed HTTP response can report a total smaller than its decoded stream.
    if (total > 0 && loaded < total) {
      const percent = Math.floor(100 * loaded / total);
      assetProgress.value = percent;
      assetPercent.textContent = percent + '%';
    } else {
      assetProgress.removeAttribute('value');
      assetPercent.textContent = '';
    }
  }).then(model => {
    scene.add(model);
    model.updateMatrixWorld(true);
    model.traverse(object => {
      if (!object.isMesh || !object.visible) return;
      solidMeshes.push(object);
      object.geometry.computeBoundingBox();
      const bounds = object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld);
      meshBounds.set(object, bounds);
      if (terrainMaterials.has(object.material.name)) {
        groundMeshes.push(object);
        freeBounds.union(bounds);
      }
    });
    freeButton.disabled = groundMeshes.length === 0;
    flightButton.disabled = false;
    modelReady = true;
    if (mode === 'seat') enterView();
    else highlight();
    renderer.render(scene, camera);
    loadingScreen.hidden = true;
    canvasHost.closest('.viewer').inert = false;
  }).catch(error => {
    console.warn('Unable to load the 2018 circuit asset', error);
    showLoadingError('场馆模型加载失败，请重新加载。');
  });
}

try {
  setupScene();
} catch (error) {
  console.error(error);
  showLoadingError('三维场景无法启动。请启用浏览器的 WebGL 2 和硬件加速后重试。');
  for (const id of ['overview','reset','race-toggle','flight','free-view']) el(id).disabled = true;
}
