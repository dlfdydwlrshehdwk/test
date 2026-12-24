// 시대와 탈것. 막대의 순서는 flight.html, 나라의 모습은 countries.js(현대), medieval.js(중세), nature.js(자연)에 있다.

// sea: 배로 바닷길을 간다. kmPerDay: 배가 하루에 가는 거리, size: 항구에 있을 때 크기(그 나라에 선 비행기의 몇 배),
// cruiseSize: 멀리서 볼 때 길이, sway: 물결에 흔들리는 각도
const CRAFTS = {
  raft: { sea: true, kmPerDay: 70, size: 1.05, cruiseSize: 0.05, sway: 4, hint: '핀을 누르면 뗏목이 떠나요' },
  ship: { sea: true, kmPerDay: 200, size: 1.3, cruiseSize: 0.065, sway: 3, hint: '핀을 누르면 돛단배가 떠나요' },
  cargo: { sea: true, kmPerDay: 900, size: 1.3, cruiseSize: 0.08, sway: 0.8, hint: '핀을 누르면 화물선이 떠나요' },
  plane: { sea: false, sway: 0, hint: '핀을 누르면 그 나라로 날아가요' },
};
// craft: 그 시대에 처음 타는 것, wild: 온 지구가 숲으로 덮인 정도, lamps: 건물 조명, cities: 도시 불빛, airport: 공항이 있는지
const ERAS = {
  nature: { craft: 'raft', wild: 1, lamps: 0, cities: 0 },
  medieval: { craft: 'ship', wild: 0.45, lamps: 0.8, cities: 0 },
  modern: { craft: 'plane', wild: 0, lamps: 1, cities: 1, airport: true },
};
const AGES = Object.keys(ERAS);
