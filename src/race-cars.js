import * as THREE from 'three';
import { centerline } from './layout.js';
import heights from './track-elevation.json';

const liveries = [
  '#df2836', '#27d1b0', '#fb8a26', '#3976e8', '#e5cf39',
  '#a251df', '#ed76a5', '#e9eef0', '#67bd49', '#3db9f1'
];

export function createElevatedTrackCurve() {
  const path = new THREE.CatmullRomCurve3(
    centerline.map((point, index) => point.clone().setY(heights[index])), true, 'centripetal'
  );
  path.arcLengthDivisions = 1800;
  return path;
}

export function addRaceCars(scene, path) {
  const black = new THREE.MeshStandardMaterial({color:'#171b1d', roughness:.85});
  const trim = new THREE.MeshStandardMaterial({color:'#eef1eb'});
  const wheelGeometry = new THREE.CylinderGeometry(.37,.37,.34,14);
  wheelGeometry.rotateZ(Math.PI / 2);

  const cars = liveries.map((color, index) => {
    const group = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({color, roughness:.38});
    function part(width,height,length,material,x,y,z) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width,height,length),material);
      mesh.position.set(x,y,z);
      group.add(mesh);
    }
    part(1.35,.19,3.65,black,0,.25,-.16);
    part(.81,.47,2.6,body,0,.49,-.35);
    part(.43,.24,2.6,body,0,.37,1.16);
    part(1.98,.11,.47,body,0,.25,2.36);
    part(1.6,.12,.45,body,0,.91,-2.28);
    part(.34,.62,.33,body,0,.55,-2.26);
    part(.5,.17,.6,black,0,.76,.34);
    part(.43,.22,.24,trim,0,.86,.13);
    for (const x of [-.85,.85]) {
      part(.38,.24,1.55,body,x*.67,.46,-.35);
      for (const z of [-1.68,1.54]) {
        const wheel = new THREE.Mesh(wheelGeometry,black);
        wheel.position.set(x,.37,z);
        group.add(wheel);
      }
    }
    scene.add(group);
    return {group, progress:index/liveries.length + .035};
  });

  let previousTime;
  const current = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  return (time, visible, running) => {
    const dt = previousTime === undefined ? 0 : Math.min((time - previousTime) / 1000, .1);
    previousTime = time;
    for (const car of cars) car.group.visible = visible;
    if (!visible) return;
    const length = path.getLength();
    for (const car of cars) {
      const t = car.progress;
      path.getPointAt(t, current);
      path.getPointAt((t + 9 / length) % 1, ahead);
      car.group.position.copy(current).add(new THREE.Vector3(0,.06,0));
      car.group.lookAt(ahead.x,ahead.y+.06,ahead.z);
      if (running) car.progress = (t + 58 * dt / length) % 1;
    }
  };
}
