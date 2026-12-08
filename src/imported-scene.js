import { CanvasTexture, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Fit to the GLB's tarmac surface using samples from the geographic centerline.
const modelPerMeter = .996;
const offsetX = 287.535 + 2 / modelPerMeter;
const offsetZ = -424.765 + 2 / modelPerMeter;
const viewpoints = {
  A: {
    // Keep the three rows aligned across the stand, perpendicular to the main straight.
    front: [-87.2, 8.5, 402],
    middle: [-84.59, 17, 413],
    back: [-81.97, 27, 424],
    example: [-85.8, 8.9, 407.8]
  },
  B: {
    front: [-585, 10.9, 420],
    middle: [-595, 13.2, 390],
    back: [-607, 19.5, 390]
  },
  E: {
    front: [-305, 3.7, -470],
    middle: [-313, 8.4, -470],
    back: [-319, 11, -470]
  },
  H: {
    front: [590.1, 5.4, 443],
    middle: [600, 11.6, 436.3],
    back: [604.9, 14.7, 432.9]
  },
  K: {
    front: [467.9, 4.1, 458.3],
    middle: [458.3, 9.5, 465.4],
    back: [448.6, 14, 472.4],
    example: [463.1, 7, 461.9]
  }
};

function circuitPoint(point) {
  return new Vector3(point[0] / modelPerMeter + offsetX,
    point[1] / modelPerMeter, point[2] / modelPerMeter + offsetZ);
}

// Eye positions were checked against terrain surfaces in the imported 2018 GLB.
const grassCameras = {
  C: { eye: [-638, 6.2, -45], target: [-610, -.2, -65] },
  F: { eye: [296, 2.7, 84], target: [265, -2.4, 86] },
  J: { eye: [562, 7.2, 640], target: [600, -2.3, 624] }
};

export function importedGrassView(standId, row = 'middle') {
  const { eye, target } = grassCameras[standId];
  const position = circuitPoint(eye);
  const focus = circuitPoint(target);
  if (row !== 'middle') {
    const towardTrack = focus.clone().sub(position);
    towardTrack.y = 0;
    const front = row === 'front';
    position.addScaledVector(towardTrack.normalize(), front ? 5 : -5);
    position.y += front ? -0.5 : 1;
  }
  return { position, target: focus };
}

export function importedViewpoint(standId, selection) {
  const positions = viewpoints[standId];
  const point = positions[selection] ?? positions.middle;
  return circuitPoint(point);
}

// Scenery excluded from the supplied 2018 asset in the viewer.
const hiddenScenery = new Set([
  'sha_distantbuildings_a', 'tree04a', 'tree04b', 'tree06a', 'treeline', 'recovery_crane_a',
  'sha_gridlines_a', '#Material-03', 'sha_hut_pitlanetower_a'
]);

// Bounds in the GLB mesh plane, projected across the main straight and pit lane.
function isMainStraightOrPitLane(x, y) {
  const acrossStraight = y + .2375 * x;
  return x > -375 && x < 180 && acrossStraight > 315 && acrossStraight < 375;
}

function isSpectatorFence(x, y) {
  const acrossStraight = y + .2375 * x;
  return (
    (x > -285 && x < 155 && acrossStraight > 360 && acrossStraight < 374) || // A
    (x > -590 && x < -515 && y > 245 && y < 498) || // B
    (x > -645 && x < -555 && y > -145 && y < 40) || // C
    (x > -325 && x < -250 && y > -555 && y < -387) || // E
    (x > 255 && x < 317 && y > 15 && y < 135) || // F
    (x > 515 && x < 630 && y > 391 && y < 516) || // H
    (x > 550 && x < 640 && y > 565 && y < 645) || // J
    (x > 397 && x < 520 && y > 395 && y < 512) // K
  );
}

function removeLocalTriangles(mesh, shouldRemove) {
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position');
  const index = geometry.getIndex();
  if (!index) return;
  const retained = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    const x = (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3;
    // The source mesh uses Y for the second horizontal axis before its node rotation.
    const y = (positions.getY(a) + positions.getY(b) + positions.getY(c)) / 3;
    if (shouldRemove(x, y)) continue;
    retained.push(a, b, c);
  }
  if (retained.length !== index.count) geometry.setIndex(retained);
}

function authorBannerMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#163b30';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fff';
  context.font = '700 184px "PingFang SC", "Microsoft YaHei", sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('作者：小红书 埃内斯托', 1024, 134, 1720);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshBasicMaterial({map});
}

function replaceSkybridgeBanner(mesh, material) {
  mesh.geometry = mesh.geometry.clone();
  const { position, uv } = mesh.geometry.attributes;
  for (let index = 0; index < position.count; index++) {
    // Each face spans about 67 m along the GLB's local Y axis.
    const eastFace = position.getX(index) > 0;
    const along = (position.getY(index) - (eastFace ? 297.22 : 386.77)) / 67.36;
    uv.setXY(index, eastFace ? 1 - along : along, (-position.getZ(index) - 31) / 9.01);
  }
  uv.needsUpdate = true;
  mesh.material = material;
}

function replaceStartFinishBanner(mesh, material) {
  const { position, normal } = mesh.geometry.attributes;
  const index = mesh.geometry.index;
  const banner = [];
  const retained = [];
  for (let i = 0; i < index.count; i += 3) {
    const face = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const isBanner = face.every(vertex =>
      position.getX(vertex) > -112 && position.getX(vertex) < -102 &&
      position.getY(vertex) > 368 && position.getY(vertex) < 394 &&
      position.getZ(vertex) > -6.6 && position.getZ(vertex) < -4.2 &&
      Math.abs(normal.getX(vertex)) > .8
    );
    (isBanner ? banner : retained).push(...face);
  }
  if (!banner.length) return;
  const geometry = mesh.geometry.clone();
  geometry.setIndex(banner);
  const uv = geometry.attributes.uv;
  for (const vertex of new Set(banner)) {
    const along = (position.getY(vertex) - 368.7) / 24.6;
    uv.setXY(vertex, normal.getX(vertex) > 0 ? 1 - along : along,
      (-position.getZ(vertex) - 4.4) / 2);
  }
  uv.needsUpdate = true;

  mesh.geometry.setIndex(retained);
  mesh.add(new Mesh(geometry, material));
}

export async function loadCircuitAsset(onProgress) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(
    import.meta.env.BASE_URL + 'models/shanghai-2018.glb?v=2', onProgress
  );
  const bannerMaterial = authorBannerMaterial();
  gltf.scene.traverse(object => {
    if (!object.isMesh) return;
    const material = object.material?.name;
    if (hiddenScenery.has(material)) object.visible = false;
    if (material === 'Heinek_BIG') {
      replaceSkybridgeBanner(object, bannerMaterial);
    } else if (material === 'new_heineken') {
      replaceStartFinishBanner(object, bannerMaterial);
    } else if (material === 'sha_grandstand_group_d' || material === 'sha_grandstand_group_d!0') {
      removeLocalTriangles(object, (x,y) => x < -570 && y > -195 && y < 90);
    } else if (material === 'Blok_DIST' || material === 'wall8') {
      removeLocalTriangles(object, isMainStraightOrPitLane);
    } else if (material === 'Recinto' || material === 'wirefence_pole_d') {
      removeLocalTriangles(object, isSpectatorFence);
    } else if (material === 'sha_barrier_pitwall_a!0') {
      removeLocalTriangles(object, isMainStraightOrPitLane);
    }
  });
  const model = new Group();
  model.name = 'Shanghai International Circuit 2018';
  model.scale.setScalar(1 / modelPerMeter);
  model.position.set(offsetX, 0, offsetZ);
  model.add(gltf.scene);
  return model;
}
