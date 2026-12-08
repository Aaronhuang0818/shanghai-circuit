import { Vector3 } from 'three';
import trackData from './shanghai-track.json';

const coordinates = trackData.features[0].geometry.coordinates;
const [originLon, originLat] = coordinates[0];
const radians = Math.PI / 180;
const metersPerDegree = 6371008.8 * radians;
export const centerline = coordinates.slice(0, -1).map(([lon, lat]) => new Vector3(
  (lon - originLon) * metersPerDegree * Math.cos(originLat * radians),
  0,
  (originLat - lat) * metersPerDegree
));

export const stands = [
  { id:'A', segment:[139,0], fraction:.55, roof:true,
    description:'沿主直道，面向发车区与维修通道。',
    seat:{label:'16D 区 · 4 排 · 6 座', row:4, number:6, blockCenter:15} },
  { id:'B', description:'紧邻主直道末端和开场连续弯道。' },
  { id:'E', description:'靠近 11 至 13 号弯，面向通往后直道的组合弯。' },
  { id:'H', segment:[127,128], fraction:.62, roof:true,
    description:'沿后直道末段，可朝 14 号弯制动区观察。' },
  { id:'K', segment:[135,136], fraction:.26, roof:true,
    description:'位于 14 号发夹弯之后，朝向 15 至 16 号弯一带。',
    seat:{label:'4A 区 · 5 排 · 10 座', row:5, number:10, blockCenter:-18} }
];

export function trackAnchor([from, to], fraction, offset = 0) {
  const a = centerline[from];
  const b = centerline[to];
  const tangent = b.clone().sub(a).normalize();
  return a.clone().lerp(b, fraction).addScaledVector(new Vector3(-tangent.z, 0, tangent.x), offset);
}
