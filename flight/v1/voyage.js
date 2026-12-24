// 뗏목·돛단배·화물선의 항해. 바닷길(sea-routes.js)을 따라가는 배의 자세를 시간만으로 바로 계산한다.
// makeVoyage와 voyageAt은 flight.js의 makeRoute, flightAt과 같은 모양의 값을 돌려준다.

const VOYAGE = {
  round: 0.03, // 바닷길 모퉁이를 둥글리는 정도
};

const canSail = (name) => name in HARBORS;

// 바닷길을 일정한 간격의 점들로 바꾼다.
function seaPath(from, fromHarbor, to, toHarbor) {
  const [a, b] = [`${from}${fromHarbor}`, `${to}${toHarbor}`];
  const flat = SEA_ROUTES[`${a}>${b}`] || SEA_ROUTES[`${b}>${a}`];
  const corners = [];
  for (let i = 0; i < flat.length; i += 2) corners.push(direction(flat[i], flat[i + 1]));
  if (!SEA_ROUTES[`${a}>${b}`]) corners.reverse();
  const curve = new THREE.CatmullRomCurve3(corners);
  curve.arcLengthDivisions = 1200;
  // 모퉁이를 둥글린다. 항구 가까이에서는 원래 길을 따른다.
  const rough = curve.getSpacedPoints(500);
  const reach = Math.round((VOYAGE.round / curve.getLength()) * 500);
  const round = (list) => list.map((_, i) => {
    const wide = Math.min(reach, i, 500 - i);
    const sum = new THREE.Vector3();
    for (let k = i - wide; k <= i + wide; k += 1) sum.add(list[k]);
    return sum.normalize();
  });
  const spots = round(round(rough));
  const angle = spots.reduce((sum, p, i) => sum + (i ? p.angleTo(spots[i - 1]) : 0), 0);
  return { spots, angle, harbor: toHarbor };
}

// 목록에서 k(0~1) 자리의 값
function valueAt(list, k, blend) {
  const at = clamp01(k) * (list.length - 1);
  const i = Math.min(Math.floor(at), list.length - 2);
  return blend(list[i], list[i + 1], at - i);
}
const spotOn = (path, k) => valueAt(path.spots, k, (a, b, t) => a.clone().lerp(b, t).normalize());

// 앞뒤를 넓게 보고 정한, 덜 꺾이는 진행 방향
function courseOn(path, k, up) {
  const way = new THREE.Vector3();
  [0.02, 0.05, 0.09].forEach((far) => {
    const wide = Math.min(far / path.angle, 0.2);
    const middle = Math.min(Math.max(k, wide), 1 - wide);
    way.add(spotOn(path, middle + wide).sub(spotOn(path, middle - wide)).normalize());
  });
  return way.addScaledVector(up, -way.dot(up)).normalize();
}

// 카메라가 따라갈 위도·경도. 길이 꺾여도 화면은 천천히 돌게 앞뒤 평균을 낸다.
function calmView({ spots }) {
  const { radToDeg } = THREE.MathUtils;
  const lats = spots.map((p) => radToDeg(Math.asin(p.y)));
  const lons = [];
  spots.forEach((p, i) => {
    let lon = radToDeg(Math.atan2(p.z, -p.x)) - 180;
    while (i && lon - lons[i - 1] > 180) lon -= 360;
    while (i && lon - lons[i - 1] < -180) lon += 360;
    lons.push(lon);
  });
  const calm = (list) => list.map((_, i) => {
    const near = list.slice(Math.max(i - 60, 0), i + 61);
    return near.reduce((sum, v) => sum + v, 0) / near.length;
  });
  return { lats: calm(calm(lats)), lons: calm(calm(lons)) };
}

// harbor: 지금 배가 있는 항구 번호, heading: 지금 배가 바라보는 쪽, craft: 배의 크기(eras.js의 CRAFTS)
function makeVoyage(from, place, harbor, heading, craft = CRAFTS.raft) {
  const path = HARBORS[place.name].map((_, i) => seaPath(from.name, harbor, place.name, i))
    .reduce((best, other) => (other.angle < best.angle ? other : best));
  const { angle, spots } = path;
  const far = ease(0.05, 1.3, angle);
  const flySeconds = Math.min(5.5 + 2.4 * angle, 17);
  const takeoff = SETTINGS.waitSeconds;
  const touchdown = takeoff + flySeconds;
  return {
    sea: true, craft, from, place, path, angle, flySeconds, takeoff, touchdown, heading, view: calmView(path),
    end: touchdown + 0.5,
    lead: 0,
    lift: { up: spots[0] },
    land: { up: spots[spots.length - 1] },
    cruiseSize: mix(craft.cruiseSize * 0.6, craft.cruiseSize, far),
    zoom: mix(0.72, 0.9, far),
    stayNear: 0.42 * (1 - ease(0.1, 0.6, angle)),
  };
}

const seaLevel = (radius, size) => radius - EARTH_LOOK.sea + size * 0.02;

function voyageAt(route, time, radius) {
  const { from, place, path, craft, takeoff, flySeconds, touchdown } = route;
  const x = clamp01((time - takeoff) / flySeconds);
  const k = x * x * (3 - 2 * x);
  const up = spotOn(path, k);
  const forward = courseOn(path, k, up);
  // 다른 쪽을 보고 있었다면 카메라가 다가오는 동안 뱃머리를 돌린다.
  const turned = ease(-SETTINGS.moveSeconds, -0.6, time);
  if (route.heading && turned < 1) {
    const left = up.clone().cross(route.heading);
    const angle = Math.atan2(forward.dot(left), forward.dot(route.heading));
    forward.copy(route.heading).applyAxisAngle(up, angle * turned);
  }
  const size = mix(mix(from.planeSize * craft.size, route.cruiseSize, ease(0.02, 0.32, x)), place.planeSize * craft.size, ease(0.66, 0.95, x));
  return {
    x, up, forward, size, along: k * route.angle, pitch: 0, bank: 0, ground: 0, height: 0, landing: 0, gear: 1,
    speed: ease(0, 0.12, x) * (1 - ease(0.88, 1, x)),
    home: x < 0.5 ? from : place,
    frame: Math.max(from.framed * (1 - ease(0, 0.2, x)), place.framed * ease(0.75, 0.96, x), ease(touchdown - 0.6, route.end + 1.4, time)),
    reach: mix(from.follow, place.follow, ease(0.2, 0.8, x)),
    near: 1 - (1 - route.stayNear) * ease(0.06, 0.34, x) * (1 - ease(0.64, 0.92, x)),
    position: up.clone().multiplyScalar(seaLevel(radius, size)),
  };
}

// 항구에 묶여 있는 배
function mooredAt(place, harbor, heading, radius, craft = CRAFTS.raft) {
  const up = direction(...HARBORS[place.name][harbor]);
  const size = place.planeSize * craft.size;
  return {
    x: 1, up, forward: heading || compass(up).east, size, home: place, pitch: 0, bank: 0, ground: 0, height: 0, landing: 0, gear: 1, speed: 0, frame: 0, reach: place.follow,
    position: up.clone().multiplyScalar(seaLevel(radius, size)),
  };
}
