// 2026 ticket names and approximate 3D anchors. These are not surveyed boundaries.
export const grassAreas = [
  {id:'C', grass:true, segment:[44,48], fraction:.7, offset:-56, description:'位于 5–6 号弯西侧，朝向 6 号发夹弯。'},
  {id:'F', grass:true, segment:[123,125], fraction:.45, offset:-42, description:'位于后直道东侧，可看赛车驶出 13 号弯后加速。'},
  {id:'J', grass:true, segment:[132,134], fraction:.5, offset:-57, description:'位于发夹弯出弯后的南侧，朝向 14–15 号弯附近。'}
];

export const ticketAreas = [
  {id:'a-plat', label:'A 看台铂金区', stand:'A', position:'back', terms:'A铂金 A白金 platinum'},
  {id:'a-upper', label:'A 看台上区', stand:'A', position:'back', terms:'A上 A上区 A高 high'},
  {id:'a-lower', label:'A 看台下区', stand:'A', position:'front', terms:'A下 A下区 A低 low'},
  {id:'a-example', label:'A 看台 16D 区 4 排 6 座 · 示例', stand:'A', position:'example', terms:'A16D区4排6座 16D 4排6座'},
  {id:'b', label:'B 看台', stand:'B', position:'middle'},
  {id:'e', label:'E 看台', stand:'E', position:'middle'},
  {id:'h', label:'H 看台', stand:'H', position:'middle', terms:'H/K HK H和K'},
  {id:'k', label:'K 看台', stand:'K', position:'middle', terms:'H/K HK H和K'},
  {id:'k-example', label:'K 看台 4A 区 5 排 10 座 · 示例', stand:'K', position:'example', terms:'K4A区5排10座 4A 5排10座'},
  ...grassAreas.map(({id}) => ({id:id.toLowerCase(), label:id + ' 草地看台', stand:id,
    position:'middle', terms:'C/F/J CFJ 草地票 草地看台' }))
];

// Standard 2026 ticket prices in CNY. H/K and C/F/J share published price tiers.
const hairpinPrices = {weekend:1680, friday:330, saturday:660, sunday:1450};
const grassPrices = {weekend:480};
export const ticketPrices = {
  'a-plat': {weekend:4680},
  'a-upper': {weekend:3280, friday:550, saturday:990, sunday:2790},
  'a-lower': {weekend:2580, friday:440, saturday:780, sunday:2230},
  b: {weekend:2180, friday:410, saturday:740, sunday:1890},
  e: {weekend:1580},
  h: hairpinPrices,
  k: hairpinPrices,
  c: grassPrices,
  f: grassPrices,
  j: grassPrices
};
