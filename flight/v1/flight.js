// 돌려보는 지구본. 핀을 누르면 지금 있는 나라에서 비행기가 날아가고, 도착하면 그 나라가 조립된다.
// 시대(eras.js)마다 탈것이 다르다. 자연 시대에는 뗏목(raft.js), 중세에는 돛단배(ship.js)가 바닷길(voyage.js, sea-routes.js)로 간다. 현대에는 비행기와 화물선(cargo.js) 중에 고른다.
// 나라도 자연 시대에는 nature.js의 숲과 동물로, 중세에는 medieval.js의 옛 마을로 바뀐다.
// 비행기는 plane.js, 공항은 airport.js, 나라 모형은 countries.js(땅·소품)와 landmarks.js·landmarks-more.js·landmarks-world.js(건물), 지구(땅·바다·구름)는 earth.js

let THREE;

// 첫 번째가 처음 출발지. 캄보디아와 우즈베키스탄도 만들어둬서 이름만 적으면 나온다.
// 새 나라를 더하려면 countries-data.js, countries.js, nature.js, medieval.js, airport.js, plane.js, ship.js, cargo.js, daylight.js(시간대)에도 같은 이름으로 넣는다.
const PLACES = ['대한민국', '일본', '중국', '인도', '아랍에미리트', '러시아', '이탈리아', '프랑스', '영국', '이집트', '미국', '페루', '호주']
  .map((name) => ({ name, at: COUNTRY_SHAPES[name].center }));

// 여기 숫자를 바꾸면 느낌이 달라진다.
const SETTINGS = {
  countryView: 1.15, // 이착륙과 조립을 볼 때 카메라 거리. 나라 크기의 몇 배인지
  followView: 0.12, // 넓은 나라에서는 이착륙할 때 이 거리까지 비행기에 다가간다.
  closest: 0.11, // 스크롤로 가장 가까이 갔을 때 땅에서 떨어진 거리
  farthest: 1.2, // 스크롤로 가장 멀리 갔을 때. 1이면 처음 거리
  countryLean: 40, // 돌려볼 때 건물이 화면 위쪽으로 기우는 각도. 땅은 늘 지구에 붙어 있다. 0이면 똑바로 선다.
  pinSize: 0.045, // 지구본을 돌려볼 때 핀 높이
  pinNear: 0.02, // 착륙할 때 핀 높이
  cruiseSize: 0.095, // 멀리 날 때 비행기 길이 (지구본 반지름은 약 0.43)
  height: 0.085, // 가장 먼 비행의 높이
  waitSeconds: 0.6, // 활주로에 서서 출발을 기다리는 시간
  rollSeconds: 2.2, // 활주 시간
  moveSeconds: 3.6, // 핀을 누른 뒤 비행기로 다가가는 시간
  groundAhead: 2.6, // 바퀴가 닿기 몇 초 전부터 국경선과 공항이 나타날지
  restSeconds: 3.6, // 도착해서 나라가 조립되는 걸 보는 시간
  leaveSeconds: 3.4, // 도착 후 다시 멀어지는 시간
  spinSpeed: 4, // 처음에 혼자 도는 속도 (초당 각도)
};

const EARTH_RADIUS = 0.4624;
const RED = 0xfb233b;
const FIELD_OF_VIEW = 40;
const EARTH_KM = 6371;
const WHOLE_GLOBE = 1.1; // 지구 전체가 여유 있게 보이는 거리
const FAR_PULL = 0.68; // 멀리서 볼 때 시선이 지구 중심(0)과 비행기(1) 중 어디에 가까운지

const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const mix = (a, b, k) => a + (b - a) * k;
// from에서 to까지 0→1로 부드럽게
const ease = (from, to, v) => {
  const k = clamp01((v - from) / (to - from));
  return k * k * k * (k * (k * 6 - 15) + 10);
};

/* ---------- 셰이더 ---------- */

const LIGHT_CHUNK = `
  vec3 lightDirection() {
    vec3 v = normalize(cameraPosition);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), v));
    return normalize(v * 0.55 - right * 0.75 + cross(v, right) * 0.6);
  }`;

// 비행기가 땅에 남기는 것: 그림자와 착륙등 불빛
const PLANE_CHUNK = `
  uniform vec3 uGround, uForward, uUp; // 비행기 바로 아래 자리, 앞쪽, 위쪽
  uniform float uSize, uHeight, uLanding;
  vec2 underPlane(vec3 p) {
    vec3 d = p - uGround;
    return vec2(dot(d, cross(uUp, uForward)), dot(d, uForward)) / uSize;
  }
  // 높이 뜰수록 흐리고 옅어진다.
  float planeShadow(vec3 p) {
    vec2 q = underPlane(p);
    float lift = uHeight / uSize;
    float soft = 0.05 + lift * 0.16;
    float body = length(vec2(q.x, q.y - clamp(q.y, -0.42, 0.42))) - 0.055;
    float wing = max(abs(q.y - 0.03 + abs(q.x) * 0.45) - 0.07, abs(q.x) - 0.44);
    return (1.0 - smoothstep(-soft, soft, min(body, wing))) * 0.9 / (1.0 + lift * 0.35);
  }
  float landingLight(vec3 p) {
    vec2 q = underPlane(p);
    float across = q.x / (0.12 + 0.28 * max(q.y, 0.0));
    return exp(-across * across) * smoothstep(0.35, 0.8, q.y) * exp(-max(q.y - 0.8, 0.0) * 0.7) * uLanding;
  }`;

// 항로의 양 끝은 기울어진 활주로를 따라 옆으로 밀린다.
const TRAIL_VERTEX = `
  uniform vec3 uFromShift, uToShift;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 place = position + uFromShift * (1.0 - smoothstep(0.0, 0.15, uv.x)) + uToShift * smoothstep(0.85, 1.0, uv.x);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }`;

// 지나온 길은 이어진 선, 갈 길은 옅은 점선. vUv.x가 길 위의 위치(0~1)
const TRAIL_FRAGMENT = `
  uniform vec3 uRed;
  uniform float uDone, uShow, uDashes, uNear;
  varying vec2 vUv;
  void main() {
    float behind = uDone - vUv.x;
    vec3 color = mix(uRed, vec3(1.0, 0.85, 0.86), exp(-max(behind, 0.0) * 12.0));
    float alpha = behind > 0.0
      ? 0.35 + 0.6 * exp(-behind * 5.0)
      : 0.4 * (1.0 - uNear) * step(0.5, fract(vUv.x * uDashes));
    gl_FragColor = vec4(color, alpha * uShow * smoothstep(0.0, 0.01, vUv.x));
  }`;

/* ---------- 지구본 ---------- */

// 위도·경도 → 지구 중심에서 그 자리를 향하는 방향
function direction(lat, lon) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(
    -Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta),
  );
}

function buildGlobe(scene, radius, uniforms, mergeGeometries) {
  // 나라 모형은 북쪽이 위인 지도처럼 놓는다. 카메라가 늘 남쪽에 서기 때문이다.
  const pinModel = buildPin(mergeGeometries);
  const marks = PLACES.map(({ name, at, size }, i) => {
    const { land, sea } = EARTH_LOOK;
    const ground = { top: (land + 0.0002) / size, sea: (land + sea) / size };
    const models = {}; // 시대마다 다른 나라 모형
    const mark = {
      pin: pinModel.clone(),
      country: null, // 지금 시대의 모형. 아직 안 만들었으면 null
      // 그 시대의 모형으로 바꾼다. make가 참이면 없을 때 만든다.
      dress(era, make) {
        if (mark.country) mark.country.mesh.visible = false;
        if (make && !models[era]) {
          models[era] = buildCountry(THREE, mergeGeometries, name, { uniforms, chunk: PLANE_CHUNK }, era, ground);
          models[era].mesh.matrixAutoUpdate = false; // 자세는 placeMarks에서 직접 정한다.
          scene.add(models[era].mesh);
        }
        mark.country = models[era] || null;
      },
    };
    mark.dress('modern', i === flight.at); // 다른 나라는 처음 갈 때 만든다. 미리 다 만들면 첫 화면이 늦게 뜬다.
    scene.add(mark.pin);
    const up = direction(...at);
    return Object.assign(mark, { up, ...compass(up), lean: [0, 0] });
  });
  // 나라가 조립되면 그 자리에 있던 나무와 산은 들어가야 한다.
  const lands = PLACES.map(({ name, up, size }) => {
    const map = projector(COUNTRY_SHAPES[name]);
    return {
      up,
      edge: Math.cos((size / radius) * 0.9), // 이보다 먼 자리는 따져볼 필요가 없다.
      covers(lat, lon) {
        const [x, z] = map.to([lat, lon]);
        return COUNTRY_SHAPES[name].rings.some((ring) => [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].some(([a, b]) => insideRing(ring, x + a, z + b)));
      },
      color: COUNTRIES[name].top,
    };
  });
  const earth = buildEarth(THREE, { scene, mergeGeometries, radius, uniforms, light: LIGHT_CHUNK, planeChunk: PLANE_CHUNK, direction, lands });
  return { marks, earth };
}

// 아직 안 간 나라에 꽂힌 핀. 높이 1
function buildPin(mergeGeometries) {
  const kit = landmarkKit(THREE);
  kit.tube(0.035, 0.035, 0.7, 0, 0, 0, '#d5d8de', 10);
  kit.ball(0.24, 0, 0.78, 0, '#fb233b');
  return new THREE.Mesh(mergeGeometries(kit.parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
}

/* ---------- 비행 ---------- */

// 땅 위 한 자리에서 남쪽과 동쪽
function compass(up) {
  const south = new THREE.Vector3(0, -1, 0).addScaledVector(up, up.y).normalize();
  return { south, east: up.clone().cross(south).normalize() };
}

// 공항 좌표 → 지구 중심에서 그 자리를 향하는 방향
function airportSpot(place, u, v) {
  const { size, radius, up, south, east, airport } = place;
  const [x, z] = airport.to(u, v).map((n) => (n * size) / radius);
  const far = x * x + z * z;
  const k = Math.sqrt(1 - far / 4);
  return up.clone().multiplyScalar(1 - far / 2).addScaledVector(east, x * k).addScaledVector(south, z * k);
}

// 공항의 (u, v)에서 way 방향을 바라보고 서 있는 모습
function standing(place, [u, v], way) {
  const up = airportSpot(place, u, v);
  const forward = airportSpot(place, u + way[0] * 0.01, v + way[1] * 0.01).sub(up);
  forward.addScaledVector(up, -forward.dot(up)).normalize();
  return { up, forward };
}

// 출발지·도착지마다 활주로를 달릴 방향(1 또는 -1)은 가려는 쪽에 가까운 것으로 고른다.
function makeRoute(from, place, radius, facing) {
  const { liftU, runwayV } = AIRPORT;
  const toward = place.up.clone().sub(from.up);
  const ways = [from, place].map((country) => (
    standing(country, [0, runwayV], [1, 0]).forward.dot(toward) > 0 ? 1 : -1
  ));
  const lift = standing(from, [liftU * ways[0], runwayV], [ways[0], 0]);
  const land = standing(place, [-liftU * ways[1], runwayV], [ways[1], 0]);
  const [start, end] = [lift.up, land.up];
  const angle = start.angleTo(end); // 지구 중심에서 잰 거리(라디안)
  const left = start.clone().cross(end).normalize();
  const tangent = left.clone().cross(start);
  const far = ease(0.05, 1.3, angle);

  const flySeconds = 5 + 2.7 * angle;
  const { waitSeconds, rollSeconds } = SETTINGS;
  const takeoff = waitSeconds + rollSeconds;
  const touchdown = takeoff + flySeconds;
  let turn = place.airport.spot[1] - from.airport.spot[1];
  if (turn > 180) turn -= 360;
  if (turn < -180) turn += 360;

  // 가까운 극지방 반대쪽으로 휘게 한다. 극 위를 지나면 화면이 빙 돈다.
  const halfway = start.clone().add(end);
  const bend = left.y * halfway.y > 0 ? -1 : 1;

  return {
    from, place, facing, ways, lift, land, start, tangent, left, angle, flySeconds, takeoff, touchdown, turn,
    end: touchdown + rollSeconds,
    lead: 0.2, // 항로 선을 바퀴가 뜨기 몇 초 전부터 그릴지
    speeds: [from, place].map(({ airport, size }) => (2 * liftU * airport.long * size) / radius / rollSeconds), // 뜨고 닿을 때의 빠르기
    height: mix(0.034, SETTINGS.height, far),
    cruiseSize: mix(0.042, SETTINGS.cruiseSize, far),
    zoom: mix(0.72, 0.9, far), // 가까운 도시로 갈 땐 카메라도 덜 물러난다.
    stayNear: 0.42 * (1 - ease(0.1, 0.6, angle)), // 아주 가까우면 비행 중에도 곁에 머문다.
    curve: bend * Math.min(angle * 0.07, 0.12), // 길이 옆으로 휘는 정도
    align: Math.min(angle * 0.45, 0.35), // 활주로 방향에서 항로로 돌아서는 거리
  };
}

// 땅 위에 있을 때 공항 안의 자리와 방향. 활주로 가운데에서 출발하고, 활주로 가운데에 멈춘다.
function onGround(route, time) {
  const { waitSeconds, rollSeconds, moveSeconds } = SETTINGS;
  const { runwayV, liftU } = AIRPORT;
  const leaving = time <= route.takeoff;
  const way = route.ways[leaving ? 0 : 1];
  const s = clamp01((time - (leaving ? waitSeconds : route.touchdown)) / rollSeconds);
  const at = [way * liftU * (leaving ? s * s : -((1 - s) ** 2)), runwayV];
  // 갈 방향과 반대로 서 있으면, 카메라가 다가오기 전에 미리 돌려놓는다.
  const turned = leaving && route.facing !== way ? Math.PI * (1 - ease(-moveSeconds, 0.8 - moveSeconds, time)) : 0;
  return { at, way: [way * Math.cos(turned), Math.sin(turned)] };
}

// 하늘에서의 자리. 활주로 방향으로 곧게 뜬 뒤 항로로 돌아서고, 내릴 땐 활주로 방향으로 돌아선다.
function inAir(route, x) {
  const { angle, flySeconds, speeds, start, tangent, left, lift, land, align } = route;
  const along = angle * x * x * (3 - 2 * x) + flySeconds * (speeds[0] * x * (1 - x) ** 2 - speeds[1] * x * x * (1 - x));
  const aside = route.curve * Math.sin(Math.PI * clamp01(along / angle)) ** 2;
  const up = start.clone().multiplyScalar(Math.cos(along)).addScaledVector(tangent, Math.sin(along))
    .multiplyScalar(Math.cos(aside)).addScaledVector(left, Math.sin(aside));
  [[lift, along], [land, along - angle]].forEach(([runway, gone]) => {
    const straight = runway.up.clone().multiplyScalar(Math.cos(gone)).addScaledVector(runway.forward, Math.sin(gone));
    up.lerp(straight, 1 - ease(0, align, Math.abs(gone)));
  });
  return { up: up.normalize(), along };
}

// 어느 시점이든 비행기의 자세를 바로 계산한다.
function flightAt(route, time, radius) {
  const { from, place, takeoff, touchdown, flySeconds } = route;
  const x = clamp01((time - takeoff) / flySeconds);
  let spot;
  let bank = 0;
  if (x === 0 || x === 1) {
    const { at, way } = onGround(route, time);
    spot = { ...standing(x ? place : from, at, way), along: x * route.angle };
  } else {
    spot = inAir(route, x);
    const heading = (at) => {
      const middle = Math.min(Math.max(at, 0.002), 0.998);
      const way = inAir(route, middle + 0.002).up.sub(inAir(route, middle - 0.002).up);
      return way.addScaledVector(spot.up, -way.dot(spot.up)).normalize();
    };
    spot.forward = heading(x);
    // 도는 쪽으로 기운다. 빨리 돌수록 많이 기운다.
    const [before, after] = [heading(x - 0.25 / flySeconds), heading(x + 0.25 / flySeconds)];
    const turning = Math.atan2(before.clone().cross(after).dot(spot.up), before.dot(after));
    bank = -28 * Math.tanh(turning * 1.6) * ease(0.02, 0.12, x) * (1 - ease(0.88, 0.98, x));
  }
  const { up, forward, along } = spot;

  const rise = ease(0, 0.42, x) * (1 - ease(0.56, 1, x));
  // 나라에 맞는 크기로 땅에 있다가, 날 때는 커지고, 내리면서 도착하는 나라에 맞게 줄어든다.
  const size = mix(mix(from.planeSize, route.cruiseSize, ease(0.02, 0.4, x)), place.planeSize, ease(0.56, 0.95, x));
  const ground = mix(from.ground, place.ground, ease(0.2, 0.8, x));
  // 기수: 이륙 직전에 들고, 내려올 땐 살짝 숙였다가, 닿기 직전 다시 든다.
  const pitch = 15 * ease(takeoff - 0.55, takeoff + 0.8, time) * (1 - ease(0.18, 0.42, x))
    - 6 * ease(0.56, 0.7, x) * (1 - ease(0.8, 0.93, x))
    + 7 * ease(0.84, 0.97, x) * (1 - ease(touchdown + 0.1, touchdown + 1, time));
  return {
    x, along, up, forward, size, pitch, bank, ground,
    // 카메라가 나라 전체를 담는 정도. 좁은 나라는 이착륙 내내, 넓은 나라는 멈춘 뒤에만 1이 된다.
    frame: Math.max(from.framed * (1 - ease(0, 0.25, x)), place.framed * ease(0.7, 0.95, x), ease(touchdown + 0.6, route.end + 1.4, time)),
    reach: mix(from.follow, place.follow, ease(0.2, 0.8, x)), // 이착륙을 볼 때 카메라 거리
    home: x < 0.5 ? from : place,
    height: route.height * rise,
    gear: 1 - ease(0.06, 0.17, x) * (1 - ease(0.74, 0.86, x)),
    landing: 1 - ease(0.1, 0.25, x) * (1 - ease(0.7, 0.85, x)),
    near: 1 - (1 - route.stayNear) * ease(0.1, 0.5, x) * (1 - ease(0.5, 0.86, x)), // 카메라가 가까이 붙은 정도
    position: up.clone().multiplyScalar(radius + ground + route.height * rise + PLANE_WHEEL_BOTTOM * size),
  };
}

function phaseName(route, time) {
  if (time < SETTINGS.waitSeconds) return '출발 준비';
  const x = (time - route.takeoff) / route.flySeconds;
  if (route.sea) {
    if (x < 0.2) return '출항';
    if (x < 0.8) return '항해 중';
    return time < route.end ? '입항' : '도착';
  }
  if (x < 0.3) return '이륙';
  if (x < 0.66) return '비행 중';
  return time < route.end ? '착륙' : '도착';
}

/* ---------- 실행 ---------- */

// 지금 상태. route가 없으면 지구본을 돌려보는 중이다.
// time이 0보다 작으면 비행기로 다가가는 중, end + restSeconds보다 크면 다시 멀어지는 중
// facing은 서 있는 비행기가 바라보는 쪽(활주로를 따라 1 또는 -1), harbor와 heading은 배가 있는 항구 번호와 바라보는 쪽
const flight = { at: 0, to: 0, time: 0, route: null, laid: false, facing: 1, harbor: 0, heading: null };
// 지금 시대와 바꾸려는 시대. 둘이 다르면 나라가 땅으로 들어갔다가 새 모습으로 솟는다. wild, lamps, cities는 지금 보이는 숲과 불빛(eras.js의 값을 천천히 따라간다)
// craft는 지금 타는 것, nextCraft는 바꿔 타려는 것. shown은 탈것이 다 나타난 정도(0~1)
const era = { now: 'modern', goal: 'modern', wild: 0, lamps: 1, cities: 1, craft: 'plane', nextCraft: 'plane', shown: 1 };

async function init() {
  THREE = await import('three');
  const load = (path, name) => import(`three/addons/${path}/${name}.js`).then((module) => module[name]);
  const [RoomEnvironment, { mergeGeometries }] = await Promise.all([
    load('environments', 'RoomEnvironment'),
    import('three/addons/utils/BufferGeometryUtils.js'),
  ]);
  const radius = EARTH_RADIUS;

  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const canvas = $('canvas');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x0b1230);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.004, 10);

  // 비행기 표면에 비치는 주변 빛
  const room = new THREE.PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  room.dispose();
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
  const rimLight = new THREE.DirectionalLight(0xdce6ff, 1.1);
  scene.add(keyLight, keyLight.target, rimLight, rimLight.target);

  const uniforms = {
    uRed: { value: new THREE.Color(RED) },
    uTime: { value: 0 },
    uGround: { value: new THREE.Vector3() },
    uForward: { value: new THREE.Vector3(0, 0, 1) },
    uUp: { value: new THREE.Vector3(0, 1, 0) },
    uSize: { value: 1 },
    uHeight: { value: 0 },
    uLanding: { value: 0 },
    uNear: { value: 0 },
    uSun: { value: new THREE.Vector3(1, 0, 0) },
    uLamps: { value: 1 },
    uCities: { value: 1 },
    uPixels: { value: 1 },
  };
  PLACES.forEach((place) => {
    const size = realSize(place.name) * radius; // 지구본의 실제 땅과 같은 크기
    const up = direction(...place.at);
    const whole = size * SETTINGS.countryView;
    const airport = { ...airportPlace(place.name), spot: AIRPORTS[place.name].spot };
    Object.assign(place, {
      size, radius, up, airport, whole, ...compass(up),
      follow: Math.min(whole, SETTINGS.followView),
      framed: ease(0.35, 0.95, SETTINGS.followView / whole),
      planeSize: AIRPORT.plane * airport.long * size, // 공항에 있을 때 비행기 길이
      ground: EARTH_LOOK.land + 0.0002 + AIRPORT.top * airport.long * size, // 지구 표면에서 활주로까지의 높이
    });
  });
  const { marks, earth } = buildGlobe(scene, radius, uniforms, mergeGeometries);
  const plane = buildPlane(THREE);
  scene.add(plane.object);
  plane.setLivery(PLACES[0].name);
  const raft = buildRaft(THREE, mergeGeometries);
  const ship = buildShip(THREE, mergeGeometries);
  ship.dress(PLACES[0].name);
  const cargo = buildCargo(THREE, mergeGeometries);
  cargo.dress(PLACES[0].name);
  const vehicles = { raft, ship, plane, cargo };
  [raft, ship, cargo].forEach(({ object }) => {
    object.visible = false;
    scene.add(object);
  });
  const daylight = buildDaylight(THREE, { scene, radius, uniforms, direction });
  shadeVehicle(plane.object, uniforms);
  shadeVehicle(raft.object, uniforms);
  shadeVehicle(ship.object, uniforms);
  shadeVehicle(cargo.object, uniforms);
  const stateAt = (route, time) => (route.sea ? voyageAt : flightAt)(route, time, radius);
  const canReach = (i) => !CRAFTS[era.craft].sea || canSail(PLACES[i].name);

  const trailUniforms = {
    uDone: { value: 0 }, uShow: { value: 0 }, uDashes: { value: 1 },
    uFromShift: { value: new THREE.Vector3() }, uToShift: { value: new THREE.Vector3() },
    uRed: { value: new THREE.Color(RED) },
  };
  const trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...trailUniforms },
    vertexShader: TRAIL_VERTEX,
    fragmentShader: TRAIL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  let trailEnds = null; // 항로가 이어진 두 자리 [{ 나라 번호, 위쪽 }, …]
  trail.renderOrder = 3;
  scene.add(trail);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 1;
  let height = 1;
  let farDistance = 1;
  let clock = 0;
  let last = performance.now();
  let trailLengths = [0];
  const spin = { x: 0, y: 0, dragging: false }; // 비행 중에 손으로 돌린 만큼
  const cloudy = { on: true, now: 1 }; // 구름을 켰는지와, 지금 보이는 정도
  let spinning = !reducedMotion; // 처음 만지기 전까지 혼자 천천히 돈다.
  let pointerInside = false;
  let hovered = -1; // 마우스가 올라간 핀
  let built = reducedMotion ? BUILD_SECONDS : 0; // 지금 있는 나라가 조립된 정도(초)
  const clampLat = (lat) => Math.min(Math.max(lat, -75), 75);
  const labels = PLACES.map(({ name }) => {
    const label = document.createElement('p');
    label.className = 'place';
    label.textContent = name;
    label.hidden = true;
    $('labels').append(label);
    return label;
  });
  const labelWidths = PLACES.map(({ name }) => name.length * 14 + 18);

  /* 비행 고르기 */
  function layRoute(route) {
    const steps = route.sea ? 400 : 160;
    const from = route.takeoff - route.lead;
    const to = route.touchdown;
    const spots = Array.from({ length: steps + 1 }, (_, i) => stateAt(route, mix(from, to, i / steps)).position);
    // 뱃길은 물결에 잠기지 않게 살짝 띄운다.
    if (route.sea) spots.forEach((spot) => spot.setLength(radius + 0.0012));
    trailUniforms.uRed.value.set(route.sea ? 0xfff3d6 : RED);
    trail.visible = true;
    const curve = new THREE.CatmullRomCurve3(spots);
    trailLengths = curve.getLengths(steps);
    trail.geometry.dispose();
    trail.geometry = new THREE.TubeGeometry(curve, route.sea ? 500 : 240, 0.0008, 6);
    trailUniforms.uDashes.value = Math.round(trailLengths[steps] / 0.016);
    trailEnds = [[route.from, route.lift], [route.place, route.land]].map(([place, { up }]) => ({ country: PLACES.indexOf(place), up, ground: route.sea ? 0 : place.ground }));
  }

  function trailDone(route, time) {
    const steps = trailLengths.length - 1;
    const at = clamp01((time - route.takeoff + route.lead) / (route.touchdown - route.takeoff + route.lead)) * steps;
    const i = Math.min(Math.floor(at), steps - 1);
    return mix(trailLengths[i], trailLengths[i + 1], at - i) / trailLengths[steps];
  }

  // 스크롤로 조절한 원근. 1이면 처음 거리이고 작을수록 가깝다. now가 goal을 부드럽게 따라간다.
  const zoom = { now: 1, goal: 1 }; // 지구본을 돌려볼 때. 다른 나라로 날아가도 그대로 유지한다.
  const flightZoom = { now: 1, goal: 1 }; // 비행 중. 비행마다 1에서 시작한다.
  const zoomAnchor = { x: 0, y: 0, spot: null }; // 확대할 때 마우스 아래에 붙잡아둘 자리
  const view = { ...homeSpot(PLACES[0]), speedX: 0, speedY: 0 }; // 돌려볼 때 보고 있는 위도·경도
  function fly(index) {
    if (flight.route || index === flight.at || era.goal !== era.now || era.nextCraft !== era.craft || !canReach(index)) return;
    flight.to = index;
    const [from, place] = [PLACES[flight.at], PLACES[index]];
    flight.route = CRAFTS[era.craft].sea ? makeVoyage(from, place, flight.harbor, flight.heading, CRAFTS[era.craft]) : makeRoute(from, place, radius, flight.facing);
    flight.route.takes = travelTime(flight.route.angle * EARTH_KM, CRAFTS[era.craft]);
    marks[index].dress(era.now, true);
    flight.time = -SETTINGS.moveSeconds;
    flight.laid = false;
    Object.assign(flightZoom, { now: 1, goal: 1 });
    zoomAnchor.spot = null;
    hovered = -1;
    spinning = false;
    plane.setLivery(PLACES[flight.at].name); // 출발지 나라 비행기와 배로 바꾼다.
    [ship, cargo].forEach((boat) => boat.dress(PLACES[flight.at].name));
    era.shown = 1;
    // 움직임 줄이기 설정이면 날아가는 과정 없이 도착한 모습을 보여준다.
    if (reducedMotion) arrive();
    updateBoard();
  }

  // 도착해서 다시 돌려볼 수 있는 상태로
  function arrive() {
    const { route, to } = flight;
    if (!flight.laid) layRoute(route);
    const home = homeSpot(PLACES[to]);
    // 멀어지는 동안 손으로 돌렸다면 그 각도를 그대로 이어받는다.
    Object.assign(view, spun(home));
    Object.assign(view, { speedX: 0, speedY: 0 });
    Object.assign(spin, { x: 0, y: 0 });
    if (route.sea) Object.assign(flight, { harbor: route.path.harbor, heading: stateAt(route, route.end).forward });
    else Object.assign(flight, { facing: route.ways[1], harbor: 0, heading: null });
    world.shift += route.takes;
    Object.assign(flight, { at: to, route: null });
    built = BUILD_SECONDS;
    trailUniforms.uDone.value = 1; // 지나온 길은 다음 비행 전까지 남겨둔다.
    trailUniforms.uShow.value = 1;
    updateBoard();
  }

  function updateBoard() {
    const { route, at, to } = flight;
    $('from').textContent = route ? PLACES[at].name : '지금';
    $('arrow').hidden = !route;
    $('city').textContent = PLACES[route ? to : at].name;
    $('distance').textContent = route ? `${(Math.round((route.angle * EARTH_KM) / 100) * 100).toLocaleString('ko-KR')}km · ${travelText(route.takes)}` : '';
    $('skip').disabled = !route;
    // 현대의 한국에서는 광화문 거리로 내려갈 수 있다.
    const street = !route && era.goal === 'modern' && PLACES[at].name === '대한민국';
    $('street').hidden = !street;
    $('skip').hidden = street;
    // 바다가 없는 나라에는 배가 못 간다.
    const stuck = !CRAFTS[era.nextCraft].sea && !canSail(PLACES[at].name);
    $('eras').querySelectorAll('input').forEach((input) => {
      input.disabled = Boolean(route) || (stuck && CRAFTS[ERAS[input.value].craft].sea);
      input.checked = input.value === era.goal;
    });
    $('crafts').hidden = era.goal !== 'modern';
    $('crafts').querySelectorAll('input').forEach((input) => {
      input.disabled = Boolean(route) || (stuck && CRAFTS[input.value].sea);
      input.checked = input.value === era.nextCraft;
    });
    measurePanels();
    $('eraNote').hidden = !stuck || Boolean(route);
    [...$('places').children].forEach((button, i) => {
      button.setAttribute('aria-pressed', i === (route ? to : at));
      button.setAttribute('aria-disabled', Boolean(route) || i === at);
      button.hidden = !canReach(i);
    });
    // 좁은 화면에서 고른 도시가 목록 밖에 있으면 보이게 넘긴다.
    const list = $('places');
    const chosen = list.children[route ? to : at];
    if (chosen) list.scrollLeft = chosen.offsetLeft - list.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2;
  }

  /* 시각과 해 */
  // shift: 실제 시각에서 옮긴 만큼(밀리초). 이동하면 걸린 시간만큼 늘어난다. sun, moon은 지금 보여주는 자리
  const world = { shift: 0, sun: null, moon: null };
  // 거리에서 올라왔으면 거리에서 보던 시각을 이어받는다.
  const asked = Number(new URLSearchParams(window.location.search).get('at'));
  if (asked > 0) world.shift = asked - Date.now();
  // date는 보여줄 시각, turn은 해를 돌릴 시각. 배는 몇 달을 가니까 해가 정신없이 돌지 않게 며칠만 돌린다.
  function worldTime() {
    const { route, time } = flight;
    const start = Date.now() + world.shift;
    if (!route) return { date: start, turn: start };
    const k = clamp01((time - route.takeoff) / route.flySeconds);
    const skipped = Math.max(Math.floor(route.takes / DAY) - NIGHT_LOOK.seaTurns, 0) * DAY;
    return { date: start + route.takes * k, turn: start + (route.takes - skipped) * k };
  }

  // 해와 달을 지금 시각의 자리로 부드럽게 옮긴다.
  function moveSun(seconds) {
    const { date, turn } = worldTime();
    const k = reducedMotion || !world.sun ? 1 : 1 - Math.exp(-7 * seconds);
    [['sun', sunSpot], ['moon', moonSpot]].forEach(([name, spotAt]) => {
      const goal = { lat: spotAt(date).lat, lon: spotAt(turn).lon };
      const from = world[name] || goal;
      world[name] = { lat: mix(from.lat, goal.lat, k), lon: from.lon + wrapDegrees(goal.lon - from.lon) * k };
    });
    daylight.point(world.sun, world.moon);
  }

  const shownTime = { text: '', day: '' };
  function updateClock({ name, at }) {
    const { date, turn } = worldTime();
    const { minutes, time } = localTime(turn, name); // 시계는 화면의 해와 맞추고, 날짜는 실제로 흐른 만큼 넘긴다.
    const { date: day, minutes: passed } = localTime(date, name);
    const text = `${name} ${day} ${time}`;
    if (text !== shownTime.text) {
      shownTime.text = text;
      $('hour').textContent = time;
      $('day').textContent = `${day}, ${name}`;
      $('hours').value = minutes;
      $('hours').setAttribute('aria-valuetext', text);
      $('street').href = Math.abs(world.shift) < 60000 ? 'street.html' : `street.html?at=${Math.round(date)}`;
    }
    $('now').hidden = Math.abs(world.shift) < 60000 || Boolean(flight.route);
    if (`${name} ${day}` === shownTime.day) return;
    // 막대 색: 그 나라의 오늘 하루 밤, 노을, 낮
    shownTime.day = `${name} ${day}`;
    const midnight = date - passed * 60000;
    const colors = Array.from({ length: 49 }, (_, i) => {
      const high = sunHeight(midnight + (i * DAY) / 48, at);
      if (high < -0.12) return '#27356e';
      return high < 0.1 ? '#ef9a5c' : '#8fd0f2';
    });
    $('hours').style.setProperty('--sky', `linear-gradient(90deg, ${colors.join(', ')})`);
  }

  // 막대로 고른 시각으로 옮긴다. 날짜는 그대로 둔다.
  $('hours').addEventListener('input', (event) => {
    const { home } = flight.route ? stateAt(flight.route, flight.time) : { home: PLACES[flight.at] };
    world.shift += (Number(event.target.value) - localTime(worldTime().turn, home.name).minutes) * 60000;
  });
  $('now').addEventListener('click', () => {
    world.shift = 0;
    $('hours').focus();
  });

  /* 카메라: 멀리서 지구 전체를 보는 자리와, 비행기 옆에 붙는 자리를 섞는다. */
  const north = new THREE.Vector3(0, 1, 0);

  // 멀리서 볼 때의 위도·경도. 비행기를 비스듬히 봐야 높이가 느껴진다.
  function farSpot(route, state) {
    if (route.sea) {
      const [lat, lon] = [route.view.lats, route.view.lons].map((list) => valueAt(list, state.along / route.angle, mix));
      return { lat: lat * 0.62 - 9, lon: lon - 4, distance: farDistance * route.zoom };
    }
    const lat = THREE.MathUtils.radToDeg(Math.asin(state.up.y));
    const way = Math.sign(route.turn);
    // 북극을 넘는 항로는 경도가 갑자기 바뀌어서, 이동 거리와 반씩 섞어 부드럽게 따라간다.
    const lon = THREE.MathUtils.radToDeg(Math.atan2(state.up.z, -state.up.x)) - 180;
    const moved = (((lon - route.from.airport.spot[1]) * way) % 360 + 360) % 360;
    const turned = moved > 300 ? 0 : clamp01(moved / Math.abs(route.turn));
    const progress = (ease(-0.1, 1.1, state.along / route.angle) + turned) / 2;
    const behind = way * mix(15, 4, ease(90, 170, Math.abs(route.turn)));
    return { lat: lat * 0.62 - 9, lon: route.from.airport.spot[1] + route.turn * progress - behind, distance: farDistance * route.zoom };
  }

  // 지구본을 돌려볼 때 그 도시가 가운데쯤 오는 자리
  function homeSpot({ at }) {
    // 나라 모형이 입체로 보이게 비스듬히 본다. 확대했을 땐 화면 밖으로 나가지 않게 덜 기울인다.
    return { lat: at[0] - (at[0] * 0.1 + 14) * Math.min(zoom.now, 1) ** 0.8, lon: at[1] };
  }

  // 손으로 돌린 만큼 옮긴 자리
  function spun({ lat, lon }) {
    return { lat: lat - THREE.MathUtils.radToDeg(spin.y), lon: lon + THREE.MathUtils.radToDeg(spin.x) };
  }

  // 지구본을 돌려볼 때 지구 중심에서 카메라까지의 거리
  const restDistance = () => radius + (farDistance * WHOLE_GLOBE - radius) * zoom.now;
  const closestZoom = () => SETTINGS.closest / (farDistance * WHOLE_GLOBE - radius);

  // 지구본을 돌려볼 때, 화면의 한 점 아래에 있는 위도·경도. 지구 밖이면 null
  const eye = new THREE.Vector3();
  const ray = new THREE.Vector3();
  function groundUnder(x, y) {
    camera.position.copy(direction(view.lat, view.lon)).multiplyScalar(restDistance());
    camera.up.copy(north);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    const rect = canvas.getBoundingClientRect();
    eye.copy(camera.position);
    ray.set(((x - rect.left) / width) * 2 - 1, 1 - ((y - rect.top) / height) * 2, 0.5).unproject(camera).sub(eye).normalize();
    const along = -eye.dot(ray);
    const inside = along * along - eye.lengthSq() + radius * radius;
    if (inside < 0) return null;
    const spot = ray.multiplyScalar(along - Math.sqrt(inside)).add(eye).normalize();
    return { lat: THREE.MathUtils.radToDeg(Math.asin(spot.y)), lon: THREE.MathUtils.radToDeg(Math.atan2(spot.z, -spot.x)) - 180 };
  }

  // 도착해서 멀어지기 시작한 뒤부터는 지구본의 원근을 조절한다.
  const isFlying = () => flight.route && flight.time < flight.route.end + SETTINGS.restSeconds;

  // ratio배만큼 멀어진다. (x, y)는 붙잡아둘 화면 위치
  function zoomBy(ratio, x, y) {
    spinning = false;
    if (isFlying()) {
      flightZoom.goal = Math.min(Math.max(flightZoom.goal * ratio, 0.4), 2.5);
      return;
    }
    zoom.goal = Math.min(Math.max(zoom.goal * ratio, closestZoom()), SETTINGS.farthest);
    if (flight.route) return;
    Object.assign(view, { speedX: 0, speedY: 0 });
    if (!zoomAnchor.spot || Math.hypot(x - zoomAnchor.x, y - zoomAnchor.y) > 2) {
      Object.assign(zoomAnchor, { x, y, spot: groundUnder(x, y) });
    }
  }

  // 원근을 목표까지 부드럽게 옮기고, 마우스 아래에 있던 땅이 그 자리에 머물게 지구본을 돌린다.
  function moveZoom(seconds) {
    const k = reducedMotion ? 1 : 1 - Math.exp(-10 * seconds);
    flightZoom.now += (flightZoom.goal - flightZoom.now) * k;
    zoom.goal = Math.max(zoom.goal, closestZoom());
    const settled = Math.abs(zoom.goal / zoom.now - 1) < 0.002;
    zoom.now = settled ? zoom.goal : zoom.now * (zoom.goal / zoom.now) ** k;
    if (flight.route || !zoomAnchor.spot) return;
    const ground = groundUnder(zoomAnchor.x, zoomAnchor.y);
    if (ground) {
      const limit = (v) => Math.min(Math.max(v, -6), 6);
      view.lat = clampLat(view.lat + limit(zoomAnchor.spot.lat - ground.lat));
      view.lon += limit(((((zoomAnchor.spot.lon - ground.lon) % 360) + 540) % 360) - 180);
    }
    if (settled && !pinch.on) zoomAnchor.spot = null;
  }

  function blendSpot(a, b, k) {
    let gap = (b.lon - a.lon) % 360;
    if (gap > 180) gap -= 360;
    if (gap < -180) gap += 360;
    return { lat: mix(a.lat, b.lat, k), lon: a.lon + gap * k, distance: mix(a.distance, b.distance, k) };
  }

  // 활주로에 서 있는 비행기. 활주로가 솟는 동안엔 같이 올라간다.
  function parkedAt(place, seconds) {
    if (CRAFTS[era.craft].sea) return mooredAt(place, flight.harbor, flight.heading, radius, CRAFTS[era.craft]);
    const { planeSize, ground } = place;
    const spot = standing(place, [0, AIRPORT.runwayV], [flight.facing, 0]);
    const height = ground - AIRPORT.top * place.airport.long * place.size * (1 - ease(0.55, 1.2, seconds));
    return {
      ...spot, x: 1, home: place, size: planeSize, ground: height, height: 0, pitch: 0, bank: 0, gear: 1, landing: 1, frame: 0, reach: place.follow,
      position: spot.up.clone().multiplyScalar(radius + height + PLANE_WHEEL_BOTTOM * planeSize),
    };
  }

  // 이착륙과 조립을 볼 때 카메라가 바라보는 자리(aim)와, 거기서 카메라까지(offset).
  // 늘 남쪽에서 북쪽을 봐서 나라가 지도처럼 반듯하게 보인다.
  function nearView({ position, up, size, home, frame, reach }) {
    const aim = home.up.clone().multiplyScalar(radius).sub(position).multiplyScalar(frame).add(position);
    const aimUp = up.clone().lerp(home.up, frame).normalize();
    const away = mix(Math.max(reach, size * 3), home.whole, frame) * Math.max(1, 0.9 / camera.aspect);
    const high = mix(0.65, 1 + 0.3 * ease(0.08, 0.3, home.size), frame); // 넓은 나라는 더 위에서
    const offset = compass(aimUp).south.multiplyScalar(away * 0.95).addScaledVector(aimUp, away * high);
    return { aim, aimUp, offset };
  }

  const pose = new THREE.Matrix4();
  const center = new THREE.Vector3();
  function placeCamera(state, spot, near, pull, closer = 1) {
    const farTarget = state.position.clone().multiplyScalar(pull);
    const farOffset = direction(spot.lat, spot.lon).multiplyScalar(spot.distance).sub(farTarget);
    const { aim, aimUp, offset: nearOffset } = nearView(state);
    // 거리는 일정한 비율로 바꾼다.
    const [farAway, close] = [farOffset.length(), nearOffset.length()];
    const reach = farAway ** (1 - near) * close ** near;
    // 가까워진 만큼만 시선을 옮겨야 비행기가 화면 밖으로 나가지 않는다.
    const target = farTarget.lerp(aim, 1 - clamp01((reach - close) / Math.max(farAway - close, 1e-6)));

    // 멀리서 보는 자세와 가까이서 보는 자세를 통째로 회전시켜 잇는다. 그래야 화면이 뒤집히지 않는다.
    const turned = new THREE.Quaternion().setFromRotationMatrix(pose.lookAt(farOffset, center, north));
    turned.slerp(new THREE.Quaternion().setFromRotationMatrix(pose.lookAt(nearOffset, center, aimUp)), near);

    // 손으로 돌린 만큼 더한다.
    const axis = north.clone().lerp(aimUp, near).normalize();
    turned.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, spin.x));
    turned.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), spin.y));

    const backward = new THREE.Vector3(0, 0, 1).applyQuaternion(turned);
    camera.position.copy(target).addScaledVector(backward, reach * closer);
    camera.quaternion.copy(turned);
    // 많이 돌려도 땅속으로 들어가지 않게
    if (camera.position.length() < radius * 1.012) {
      camera.position.setLength(radius * 1.012);
      camera.up.set(0, 1, 0).applyQuaternion(turned);
      camera.lookAt(target);
    }
    camera.updateMatrixWorld();
  }

  const basis = new THREE.Matrix4();
  const tilt = new THREE.Quaternion();
  const leaned = new THREE.Vector3();
  // 멀리서 볼 때 건물이 기울면 활주로도 옆으로 밀린다. 그 나라에서 높이 ground인 자리가 밀리는 만큼
  function leanShift(country, up, ground, out) {
    const high = Math.max(ground - EARTH_LOOK.land - 0.0002, 0); // 지구 땅은 기울지 않으니, 땅에서부터의 높이만 센다.
    const { lean, east, south } = marks[country];
    return out.copy(up).addScaledVector(east, lean[0]).addScaledVector(south, lean[1]).normalize().sub(up).multiplyScalar(high);
  }

  function placeVehicle(state, near) {
    const { sea: sailing, sway: swing } = CRAFTS[era.craft];
    const vehicle = vehicles[era.craft];
    const { object } = vehicle;
    Object.values(vehicles).forEach((other) => { other.object.visible = other === vehicle; });
    const side = state.up.clone().cross(state.forward);
    // 비행기와 항로 끝도 기울어진 활주로를 따라 옮긴다.
    leanShift(flight.route && state.x >= 0.5 ? flight.to : flight.at, state.up, state.ground, leaned);
    if (trailEnds) {
      [trailUniforms.uFromShift, trailUniforms.uToShift].forEach(({ value }, i) => {
        leanShift(trailEnds[i].country, trailEnds[i].up, trailEnds[i].ground, value);
      });
    }
    const grounded = 1 - ease(0, 0.3, state.x) * (1 - ease(0.7, 1, state.x));
    object.position.copy(state.position).addScaledVector(leaned, sailing ? 0 : grounded);
    object.quaternion.setFromRotationMatrix(basis.makeBasis(side, state.up, state.forward));
    const { degToRad } = THREE.MathUtils;
    object.quaternion.multiply(tilt.setFromEuler(new THREE.Euler(-degToRad(state.pitch + swing * Math.sin(clock * 1.7)), 0, degToRad(state.bank + swing * Math.sin(clock * 1.3 + 1)))));
    // 시대나 탈것이 바뀔 땐 작아졌다가 새 탈것이 커진다.
    object.scale.setScalar(state.size * (flight.route ? 1 : Math.max(ease(0, 0.6, built) * ease(0, 1, era.shown), 0.001)));
    if (sailing) {
      vehicle.setWake(clock, state.speed);
      vehicle.setNight(clock, 1 - ease(-0.15, 0.12, state.up.dot(uniforms.uSun.value)));
    }
    plane.setGear(state.gear);
    const landing = state.landing * (state.height > 0 ? 1 : near); // 멀리서 볼 땐 착륙등을 끈다.
    plane.setLights(clock, landing);

    uniforms.uGround.value.copy(object.position);
    uniforms.uForward.value.copy(state.forward);
    uniforms.uUp.value.copy(state.up);
    uniforms.uSize.value = object.scale.x;
    uniforms.uHeight.value = sailing ? 100 : state.height; // 배에는 비행기 그림자가 없다.
    uniforms.uLanding.value = landing;
  }

  // 지구본과 같은 쪽(화면 왼쪽 위)에서 비추고, 반대쪽 뒤에서 옅은 빛을 준다.
  function placeLights(at) {
    const { elements } = camera.matrixWorld;
    const right = new THREE.Vector3().fromArray(elements, 0);
    const up = new THREE.Vector3().fromArray(elements, 4);
    const back = new THREE.Vector3().fromArray(elements, 8);
    [[keyLight, -0.75, 0.8, 0.55], [rimLight, 0.8, 0.1, -0.7]].forEach(([light, x, y, z]) => {
      light.target.position.copy(at);
      light.position.copy(at).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(back, z);
    });
  }

  const toCamera = new THREE.Vector3();
  const pins = PLACES.map(() => ({ x: 0, top: 0, bottom: 0, visible: false, box: null }));
  const tip = new THREE.Vector3();
  const mapToWorld = new THREE.Matrix4();
  const upright = new THREE.Vector3(); // 건물과 핀이 선 방향
  const leanAxis = new THREE.Vector3();
  const screenUp = new THREE.Vector3();
  const foot = new THREE.Vector3();
  const skyward = new THREE.Vector3(0, 1, 0);

  // 그 나라가 지금 몇 초만큼 조립됐는지. 지금 있는 나라와 도착한 나라만 0보다 크다.
  function buildOf(i) {
    const { route, at, to, time } = flight;
    if (i === at) return route ? Math.min(built, foldOf(route, time)) : built;
    if (!route || i !== to) return 0;
    // 국경선과 공항만 먼저 나타나고, 나머지는 비행기가 멈출 때부터 조립된다.
    const ground = Math.min(time - route.touchdown + SETTINGS.groundAhead, GROUND_SECONDS);
    return ground + Math.max(time - route.end + 0.3, 0);
  }

  // 떠난 나라: 활주하는 동안 랜드마크가 접히고(안 그러면 비행기가 뚫고 지나간다), 비행기가 뜬 뒤 공항과 국경선이 사라진다.
  function foldOf({ takeoff }, time) {
    const landmarks = 1 - clamp01((time - takeoff + 1.5) / 1.9);
    const ground = 1 - clamp01((time - takeoff - 2.2) / 1.1);
    return GROUND_SECONDS * ground + (BUILD_SECONDS - GROUND_SECONDS) * landmarks;
  }

  function placeMarks(near) {
    const { route, at, to } = flight;
    screenUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    marks.forEach((mark, i) => {
      const { country, pin: needle, up, south, east, lean } = mark;
      const reachable = canReach(i);
      foot.copy(up).multiplyScalar(radius);
      const facing = toCamera.copy(camera.position).sub(foot).normalize().dot(up);
      const shown = ease(-0.05, 0.12, facing); // 지구 뒤로 넘어갈 때는 툭 사라지지 않고 작아진다.
      // 멀리서 볼 땐 지붕만 보이지 않게 건물을 화면 위쪽으로 기울인다. 땅은 동서남북 방향 그대로라 지구에 붙어 있다.
      const angle = Math.min(THREE.MathUtils.degToRad(SETTINGS.countryLean), up.angleTo(screenUp) * 0.6) * (1 - near);
      leanAxis.crossVectors(up, screenUp).normalize();
      upright.copy(up).applyAxisAngle(leanAxis, angle);

      const seconds = clamp01(buildOf(i) / BUILD_SECONDS) * BUILD_SECONDS;
      const { size } = PLACES[i];
      lean[0] = upright.dot(east) / upright.dot(up);
      lean[1] = upright.dot(south) / upright.dot(up);
      if (country) country.mesh.visible = seconds > 0;
      earth.grown[i] = ease(0, 0.5, seconds);
      if (seconds > 0) {
        const { mesh } = country;
        country.setBuild(seconds);
        country.setShape(size / radius, ...lean);
        mesh.matrix.makeBasis(east, up, south).scale(leanAxis.setScalar(size)).setPosition(foot);
        mesh.matrixWorldNeedsUpdate = true;
      }

      // 핀은 나라가 솟기 시작하면 땅으로 들어간다.
      const pinSize = mix(SETTINGS.pinSize * Math.min(zoom.now, 1) ** 0.75, SETTINGS.pinNear, near ** 0.4) * shown // 확대해도 핀이 너무 커지지 않게
        * (i === hovered ? 1.3 : 1) * (1 - ease(0, 0.4, seconds)) * (reachable ? 1 : 0);
      needle.visible = pinSize > 0.0005;
      needle.position.copy(foot);
      needle.quaternion.setFromUnitVectors(skyward, upright);
      needle.scale.setScalar(Math.max(pinSize, 0.0001));

      // 화면에서 차지하는 자리: 핀, 조립된 나라라면 랜드마크 꼭대기와 땅끝까지
      const grown = ease(0, 0.8, seconds);
      const box = { left: Infinity, right: -Infinity, top: -Infinity, bottom: Infinity };
      const covered = [];
      const cover = (x, y) => {
        covered.push([x, y]);
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.max(box.top, y);
        box.bottom = Math.min(box.bottom, y);
      };
      if (grown > 0) {
        country.tips.forEach((point) => {
          bendPoint(point, size / radius, lean, country.top, tip).multiplyScalar(size * grown);
          tip.applyMatrix4(mapToWorld.makeBasis(east, up, south).setPosition(foot)).project(camera);
          if (tip.z < 1) cover(tip.x, tip.y);
        });
      }
      tip.copy(foot).addScaledVector(upright, pinSize).project(camera);
      foot.project(camera);
      if (grown === 0 || box.left === Infinity) {
        cover((foot.x + tip.x) / 2, foot.y);
        cover((foot.x + tip.x) / 2, tip.y);
      }
      const pin = pins[i];
      // 이름표는 위쪽에 있는 점들의 가운데에 붙인다. 일본처럼 비스듬한 나라에서 이름이 바다 건너에 뜨지 않게 한다.
      const tall = Math.max(box.top - box.bottom, 1e-6);
      const [sum, weights] = covered.reduce(([a, b], [x, y]) => {
        const weight = ((y - box.bottom) / tall) ** 4;
        return [a + x * weight, b + weight];
      }, [0, 0]);
      pin.x = (sum / weights / 2 + 0.5) * width;
      pin.top = ((1 - box.top) / 2) * height;
      pin.bottom = ((1 - box.bottom) / 2) * height;
      pin.visible = reachable && facing > 0.05 && Math.abs(foot.x) < 0.98 && Math.abs(foot.y) < 0.98 && tip.z < 1;
      pin.box = null;
    });

    // 이름표: 중요한 것부터 핀이나 나라 위에 놓고, 겹치면 아래로, 그래도 겹치면 숨긴다.
    const order = route ? [at, to] : [...new Set([hovered, at, ...pins.keys()])].filter((i) => i >= 0);
    const taken = [...panels];
    labels.forEach((label) => { label.hidden = true; });
    order.filter((i) => pins[i].visible).forEach((i) => {
      const { top, bottom } = pins[i];
      const half = labelWidths[i] / 2;
      const x = Math.min(Math.max(pins[i].x, half + 4), width - half - 4);
      const free = [Math.max(top - 32, 4), bottom + 10]
        .map((y) => ({ left: x - half, right: x + half, top: y, bottom: y + 26 }))
        .filter((b) => taken.every((t) => b.left > t.right || b.right < t.left || b.top > t.bottom || b.bottom < t.top));
      // 다른 나라 핀을 덮지 않는 자리를 먼저 고른다. 둘 다 덮으면 작은 화면에서 잘못 눌리니 숨긴다.
      const box = free.find((b) => pins.every((other, j) => (
        j === i || !other.visible || other.x < b.left - 4 || other.x > b.right + 4 || other.top + 5 < b.top - 4 || other.top + 5 > b.bottom + 4
      ))) || (i === at || i === hovered ? free[0] : null);
      if (!box) return;
      taken.push(box);
      pins[i].box = box;
      labels[i].hidden = false;
      labels[i].classList.toggle('hot', i === hovered);
      labels[i].style.transform = `translate(${x}px, ${box.top}px) translateX(-50%)`;
    });
  }

  function show() {
    const { route, time } = flight;
    const { moveSeconds, restSeconds, leaveSeconds } = SETTINGS;
    const here = { lat: view.lat, lon: view.lon, distance: restDistance() };
    let near = 0;
    let state;
    if (!route) {
      state = parkedAt(PLACES[flight.at], buildOf(flight.at));
      placeCamera(state, here, 0, 0);
    } else if (time < 0) {
      // 돌려보던 자리에서 비행기로 다가간다. 
      const k = 1 + time / moveSeconds;
      near = ease(0.25, 1, k);
      state = stateAt(route, time);
      if (k > 0.25 && !flight.laid) {
        layRoute(route);
        flight.laid = true;
      }
      placeCamera(state, blendSpot(here, farSpot(route, state), ease(0, 0.75, k)), near, FAR_PULL * ease(0, 1, k), flightZoom.now);
      trailUniforms.uDone.value = flight.laid ? 0 : 1;
      trailUniforms.uShow.value = (flight.laid ? ease(0.25, 0.5, k) : 1 - ease(0, 0.25, k)) * (1 - near * 0.94);
    } else {
      if (!flight.laid) {
        layRoute(route);
        flight.laid = true;
      }
      state = stateAt(route, time);
      near = state.near;
      let spot = farSpot(route, state);
      let pull = FAR_PULL;
      const k = clamp01((time - route.end - restSeconds) / leaveSeconds);
      if (k > 0) {
        // 도착했으니 다시 지구본 전체가 보이게 멀어진다.
        near = 1 - ease(0, 0.9, k);
        spot = blendSpot(spot, { ...homeSpot(route.place), distance: restDistance() }, ease(0.1, 1, k));
        pull *= 1 - ease(0, 1, k);
      }
      placeCamera(state, spot, near, pull, mix(flightZoom.now, 1, ease(0, 1, k)));
      trailUniforms.uDone.value = trailDone(route, time);
      trailUniforms.uShow.value = 1 - near * 0.94;
    }
    placeMarks(near);
    placeVehicle(state, near);
    let phase = CRAFTS[era.craft].hint;
    if (route) phase = time < 0 ? '출발 준비' : phaseName(route, time);
    if ($('phase').textContent !== phase) $('phase').textContent = phase;
    placeLights(state.position);
    uniforms.uNear.value = near;
    uniforms.uTime.value = clock;
    uniforms.uWild.value = era.wild;
    uniforms.uLamps.value = era.lamps;
    uniforms.uCities.value = era.cities;
    updateClock(state.home);
    uniforms.uSmall.value = 1 - mix(0.25, 0.55, ease(0.03, 0.1, state.home.size)); // 작은 나라를 가까이서 볼 땐 둘레의 나무도 작게
    uniforms.uPlaneLow.value = route?.sea ? 0 : near * (1 - ease(0.008, 0.03, state.height));
    // 구름은 핀 위에서는 작아지고, 지금 보는 나라와 떠다니는 배 위에서는 비켜준다.
    earth.clouds.update(clock, marks.map(({ up }, i) => ({ up, wide: earth.grown[i] > 0 ? 0.12 + PLACES[i].size / radius / 2 : 0.05 })).concat(route?.sea ? { up: state.up, wide: 0.12 } : []), ease(0, 1, cloudy.now));
    renderer.render(scene, camera);
  }

  function frame(now) {
    const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    if (!reducedMotion) clock += seconds;
    if (era.goal !== era.now) {
      built = reducedMotion ? 0 : Math.max(built - seconds * 6, 0);
      if (built === 0) changeEra();
    } else built = reducedMotion ? BUILD_SECONDS : Math.min(built + seconds, BUILD_SECONDS);
    if (era.goal === era.now && era.nextCraft !== era.craft) {
      era.shown = reducedMotion ? 0 : Math.max(era.shown - seconds * 5, 0);
      if (era.shown === 0) changeCraft();
    } else era.shown = reducedMotion ? 1 : Math.min(era.shown + seconds * 2.2, 1);
    const change = reducedMotion ? 1 : seconds / 1.6;
    ['wild', 'lamps', 'cities'].forEach((key) => { era[key] += THREE.MathUtils.clamp(ERAS[era.goal][key] - era[key], -change, change); });
    cloudy.now = clamp01(cloudy.now + (cloudy.on ? 1 : -1) * (reducedMotion ? 1 : seconds / 0.8));
    moveZoom(seconds);
    moveSun(seconds);
    if (flight.route) {
      flight.time += seconds;
      if (flight.time >= flight.route.end + SETTINGS.restSeconds + SETTINGS.leaveSeconds) arrive();
      // 비행 중에는 손을 떼면 원래 보던 각도로 천천히 돌아간다.
      else if (!spin.dragging) {
        const keep = Math.exp(-1.4 * seconds);
        spin.x *= keep;
        spin.y *= keep;
      }
    } else if (!spin.dragging) {
      // 돌리다 놓으면 조금 더 미끄러지다 멈춘다.
      const keep = Math.exp(-5 * seconds);
      view.lon += view.speedX * seconds;
      view.lat = clampLat(view.lat + view.speedY * seconds);
      view.speedX *= keep;
      view.speedY *= keep;
      if (spinning && !pointerInside) view.lon -= SETTINGS.spinSpeed * seconds;
    }
    show();
  }

  let panels = []; // 이름표가 피해 갈 시대 막대, 탈것 고르기, 구름 버튼, 시계 자리
  function measurePanels() {
    panels = [$('eras'), $('crafts'), $('clouds'), $('clock')].filter(({ hidden }) => !hidden)
      .map(({ offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight }) => ({ left, top, right: left + offsetWidth, bottom: top + offsetHeight }));
  }
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    measurePanels();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const slope = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
    uniforms.uPixels.value = (height * renderer.getPixelRatio()) / 2 / slope;
    farDistance = (radius / Math.sin(Math.atan(slope * Math.min(1, camera.aspect)))) * 1.02;
  }

  PLACES.forEach((place, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = place.name;
    button.addEventListener('click', () => fly(i));
    $('places').append(button);
  });

  // 비행을 건너뛰고, 바퀴가 막 닿은 장면으로
  $('skip').addEventListener('click', () => {
    if (flight.route) flight.time = Math.max(flight.time, flight.route.touchdown + 0.2);
  });

  // 나라가 땅속으로 다 들어간 순간에 시대를 바꾼다.
  function changeEra() {
    era.now = era.goal;
    changeCraft();
    marks.forEach((mark, i) => mark.dress(era.now, i === flight.at));
  }

  // 탈것이 다 사라진 순간에 바꿔 탄다. 지나온 길은 지운다.
  function changeCraft() {
    era.craft = era.nextCraft;
    Object.assign(flight, { harbor: 0, heading: null });
    [ship, cargo].forEach((boat) => boat.dress(PLACES[flight.at].name));
    trail.visible = false;
    updateBoard();
  }

  $('eras').addEventListener('change', (event) => {
    if (flight.route) return;
    era.goal = event.target.value;
    era.nextCraft = ERAS[era.goal].craft;
    updateBoard();
  });

  $('crafts').addEventListener('change', (event) => {
    if (flight.route) return;
    era.nextCraft = event.target.value;
    updateBoard();
  });

  $('clouds').addEventListener('click', () => {
    cloudy.on = !cloudy.on;
    $('clouds').setAttribute('aria-checked', cloudy.on);
  });

  // 핀이나 이름표 위인지 찾는다. 손가락은 조금 넉넉하게 잡아준다.
  function pinAt(event) {
    if (flight.route) return -1;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const onLabel = pins.findIndex(({ box }) => box && x > box.left && x < box.right && y > box.top && y < box.bottom);
    if (onLabel >= 0) return onLabel;
    let best = -1;
    let bestDistance = event.pointerType === 'touch' ? 30 : 22;
    pins.forEach((pin, i) => {
      const distance = Math.hypot(pin.x - x, y - Math.min(Math.max(y, pin.top), pin.bottom));
      if (pin.visible && distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    });
    return best;
  }

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const unit = [1, 33, 400][event.deltaMode];
    const amount = Math.min(Math.max(event.deltaY * unit, -200), 200);
    // 트랙패드를 두 손가락으로 벌리면 ctrl이 눌린 작은 스크롤로 들어온다.
    zoomBy(Math.exp(amount * (event.ctrlKey ? 0.01 : 0.0016)), event.clientX, event.clientY);
  }, { passive: false });

  // 두 손가락으로 벌리고 오므리기
  const pinch = { on: false, wide: 1, fingers: new Map() };
  const pinchNow = () => {
    const [a, b] = [...pinch.fingers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, wide: Math.max(Math.hypot(a.x - b.x, a.y - b.y), 20) };
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    pinch.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    if (pinch.fingers.size !== 2) return;
    const { x, y, wide } = pinchNow();
    Object.assign(pinch, { on: true, wide });
    Object.assign(press, { moved: true }); // 손을 떼도 핀을 누른 걸로 보지 않는다.
    spin.dragging = false;
    zoomAnchor.spot = null;
    zoomBy(1, x, y);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pinch.fingers.has(event.pointerId)) return;
    pinch.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!pinch.on || pinch.fingers.size !== 2) return;
    const { x, y, wide } = pinchNow();
    Object.assign(zoomAnchor, { x, y }); // 처음 잡은 땅이 손가락 가운데를 따라온다.
    zoomBy(pinch.wide / wide, x, y);
    pinch.wide = wide;
  });
  ['pointerup', 'pointercancel'].forEach((name) => canvas.addEventListener(name, (event) => {
    pinch.fingers.delete(event.pointerId);
    if (pinch.fingers.size < 2) pinch.on = false;
  }));

  const press = { x: 0, y: 0, moved: false, time: 0 };
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    Object.assign(press, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false, time: event.timeStamp });
    Object.assign(view, { speedX: 0, speedY: 0 });
    spin.dragging = true;
    spinning = false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!event.isPrimary || (event.pointerType === 'touch' && !spin.dragging)) return;
    pointerInside = event.pointerType === 'mouse';
    if (!spin.dragging) {
      hovered = pinAt(event);
      canvas.classList.toggle('on-pin', hovered >= 0 && hovered !== flight.at);
      return;
    }
    // 살짝 떨린 정도는 돌리기가 아니라 누르기로 본다.
    if (!press.moved && Math.hypot(event.clientX - press.startX, event.clientY - press.startY) < 6) return;
    press.moved = true;
    hovered = -1;
    const x = event.clientX - press.x;
    const y = event.clientY - press.y;
    const seconds = Math.max(event.timeStamp - press.time, 8) / 1000;
    Object.assign(press, { x: event.clientX, y: event.clientY, time: event.timeStamp });
    if (flight.route) {
      spin.x -= x * 0.005;
      spin.y = Math.min(Math.max(spin.y - y * 0.004, -0.6), 0.6);
    } else {
      const pace = 0.25 * Math.min(zoom.now, 1); // 확대할수록 천천히 돌린다.
      zoomAnchor.spot = null;
      view.lon -= x * pace;
      view.lat = clampLat(view.lat + y * pace);
      view.speedX = Math.min(Math.max((-x * pace) / seconds, -100), 100);
      view.speedY = Math.min(Math.max((y * pace) / seconds, -100), 100);
    }
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!event.isPrimary) return;
    spin.dragging = false;
    // 멈췄다가 놓으면 미끄러지지 않게
    if (reducedMotion || event.timeStamp - press.time > 80) Object.assign(view, { speedX: 0, speedY: 0 });
    const pin = press.moved ? -1 : pinAt(event);
    if (pin >= 0) fly(pin);
    canvas.classList.remove('on-pin');
  });
  canvas.addEventListener('pointercancel', () => { spin.dragging = false; });
  canvas.addEventListener('pointerleave', () => {
    pointerInside = false;
    hovered = -1;
  });

  updateBoard();
  resize();
  moveSun(0);
  new ResizeObserver(resize).observe(stage);
  // 셰이더를 로딩 화면 뒤에서 미리 준비한다. 첫 장면에서 하면 1초 가까이 화면이 굳는다.
  await renderer.compileAsync(scene, camera);
  show();
  last = performance.now();
  // 처음 몇 장면은 그래픽카드가 준비하느라 느리다. 로딩 화면 뒤에서 그린 다음에 보여준다.
  let hidden = 4;
  renderer.setAnimationLoop((now) => {
    frame(now);
    if (hidden > 0) {
      hidden -= 1;
      if (hidden === 0) $('status').classList.add('done');
    }
  });
}

init().catch((error) => {
  console.error(error);
  document.getElementById('status').textContent = '지구본을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
});
