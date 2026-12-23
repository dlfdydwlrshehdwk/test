// 돌려보는 지구본. 핀을 누르면 지금 있는 곳에서 그 핀까지 비행기가 날아간다.
// 비행기 모델은 plane.js, 지구본 모델은 glb/globe-data.js

let THREE;

// 첫 번째가 처음 출발지. 나머지는 실제 사이트의 마크와 같은 위치
const PLACES = [
  { name: '서울', at: [37.5665, 126.978] },
  { name: '동남아시아', at: [13.7, 100] },
  { name: '동아시아', at: [39.9, 116.4] },
  { name: '중앙아시아', at: [41.3, 69.2] },
  { name: '중동', at: [25, 45] },
  { name: '동유럽', at: [53, 27] },
  { name: '서유럽', at: [48, 10] },
  { name: '아프리카', at: [0, 20] },
  { name: '북미', at: [40, -100] },
  { name: '중남미', at: [-15, -60] },
  { name: '오세아니아', at: [-25, 135] },
];

// 여기 숫자를 바꾸면 느낌이 달라진다.
const SETTINGS = {
  groundSize: 0.026, // 땅에 있을 때 비행기 길이
  cruiseSize: 0.095, // 멀리 날 때 비행기 길이 (지구본 반지름은 약 0.43)
  height: 0.085, // 가장 먼 비행의 높이
  parkedSize: 0.045, // 지구본을 돌려볼 때, 서 있는 비행기 길이
  waitSeconds: 0.6, // 출발 전 멈춤
  rollSeconds: 2.6, // 활주 시간
  moveSeconds: 3.6, // 핀을 누른 뒤 비행기로 다가가는 시간
  restSeconds: 1.2, // 도착해서 잠깐 멈춰 있는 시간
  leaveSeconds: 3.4, // 도착 후 다시 멀어지는 시간
  spinSpeed: 4, // 처음에 혼자 도는 속도 (초당 각도)
};

const RED = 0xfb233b;
const FIELD_OF_VIEW = 40;
const EARTH_KM = 6371;
const MARK_SIZE = 0.009;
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

const POINT_VERTEX = `
  uniform float uPointScale;
  varying vec3 vWorld;
  varying float vRandom;
  void main() {
    vec4 view = viewMatrix * vec4(position, 1.0);
    vWorld = position;
    vRandom = fract(sin(dot(position, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
    gl_PointSize = uPointScale / -view.z;
    gl_Position = projectionMatrix * view;
  }`;

const POINT_FRAGMENT = `
  uniform vec3 uRed;
  uniform float uNear;
  uniform float uBack; // 1이면 반대편 점만, 0이면 앞쪽 점만 그린다.
  varying vec3 vWorld;
  varying float vRandom;
  ${LIGHT_CHUNK}
  ${PLANE_CHUNK}
  void main() {
    vec2 square = abs(gl_PointCoord * 2.0 - 1.0);
    if (max(square.x, square.y) > 0.8) discard;
    vec3 n = normalize(vWorld);
    float facing = dot(n, normalize(cameraPosition - vWorld));
    if (uBack > 0.5 ? facing > 0.0 : facing <= 0.0) discard;

    if (uBack > 0.5) {
      gl_FragColor = vec4(mix(vec3(vRandom < 0.6 ? 0.95 : 0.7), uRed, 0.2), 0.85 - uNear * 0.6);
      return;
    }
    float sun = dot(n, lightDirection());
    vec3 color = vec3(vRandom < 0.6 ? 0.56 : 0.42) * mix(0.14, 1.45, smoothstep(-0.15, 0.95, sun));
    color *= 1.0 - planeShadow(vWorld);
    color += vec3(1.0, 0.94, 0.82) * landingLight(vWorld) * 0.6;
    float edge = pow(1.0 - clamp(facing, 0.0, 1.0), 4.0);
    color *= 1.0 - edge * 0.65; // 흰색과 섞여 분홍이 되지 않게
    color += uRed * edge * 0.85 * mix(0.25, 1.0, smoothstep(-0.4, 0.6, sun));
    gl_FragColor = vec4(color, 1.0);
  }`;

const PLAIN_VERTEX = `
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vWorld = position * mat3(modelMatrix);
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// 안쪽 안개: 시선이 공을 뚫고 지나가는 길을 12번 나눠서 안개를 쌓는다.
const CORE_FRAGMENT = `
  uniform vec3 uRed;
  uniform float uTime;
  varying vec3 vWorld;
  ${LIGHT_CHUNK}
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  void main() {
    vec3 n = normalize(vWorld);
    vec3 ray = normalize(vWorld - cameraPosition);
    float facing = clamp(-dot(n, ray), 0.0, 1.0);
    vec3 light = lightDirection();
    vec3 color = vec3(0.0);
    float alpha = 0.0;
    float stride = 2.0 * facing / 12.0;
    float jitter = hash(vec3(gl_FragCoord.xy, 1.0));
    for (int i = 0; i < 12; i++) {
      vec3 p = n + ray * stride * (float(i) + jitter);
      float cloud = noise(p * 1.8 + vec3(uTime * 0.03, -uTime * 0.02, uTime * 0.025));
      float lit = 0.15 + 0.85 * smoothstep(-0.7, 0.9, dot(p, light));
      vec3 mist = mix(vec3(0.21, 0.21, 0.24), uRed * 0.4, 0.08 + 0.12 * smoothstep(0.3, 1.0, length(p))) * lit;
      float a = 1.0 - exp(-(0.45 + 0.6 * cloud) * stride * 0.7);
      color += (1.0 - alpha) * a * mist;
      alpha += (1.0 - alpha) * a;
    }
    float edge = pow(1.0 - facing, 4.0);
    color += uRed * edge * 0.3 * mix(0.2, 1.0, smoothstep(-0.4, 0.6, dot(n, light)));
    gl_FragColor = vec4(color, alpha);
  }`;

// 활주로. vUv.x는 가로(0~1), vUv.y는 비행기 길이로 잰 세로 위치
const RUNWAY_FRAGMENT = `
  uniform float uShow, uLength;
  varying vec3 vWorld;
  varying vec2 vUv;
  ${PLANE_CHUNK}
  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    vec3 color = vec3(0.15, 0.16, 0.19);
    float fromEnd = min(vUv.y, uLength - vUv.y);
    float dash = step(x, 0.05) * step(0.45, fract(vUv.y * 2.2)) * step(0.55, fromEnd);
    float side = step(0.86, x) * step(x, 0.92);
    // 양 끝의 피아노 건반 무늬
    float keys = step(0.12, fromEnd) * step(fromEnd, 0.42) * step(x, 0.8) * step(0.5, fract(x * 4.0 + 0.2));
    color = mix(color, vec3(0.72), max(max(dash, side), keys));
    color *= 1.0 - planeShadow(vWorld);
    color += vec3(1.0, 0.94, 0.82) * landingLight(vWorld) * 0.35;
    gl_FragColor = vec4(color, uShow);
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

async function loadPoints(GLTFLoader) {
  const bytes = Uint8Array.from(atob(GLOBE_GLB), (letter) => letter.charCodeAt(0));
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer, '');
  let points = null;
  gltf.scene.traverse((child) => { if (child.isPoints) points = child; });
  if (!points) throw new Error('glb 안에 점 데이터가 없어요');

  const { geometry } = points;
  geometry.computeBoundingBox();
  const radius = (geometry.boundingBox.max.y - geometry.boundingBox.min.y) / 2;
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i).setLength(radius);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeBoundingSphere();
  return { geometry, radius };
}

// 위도·경도 → 지구 중심에서 그 자리를 향하는 방향
function direction(lat, lon) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(
    -Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta),
  );
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, 0.95], [0.12, 0.6], [0.3, 0.24], [0.6, 0.06], [1, 0]].forEach(([stop, alpha]) => {
    gradient.addColorStop(stop, `rgba(255, 60, 80, ${alpha})`);
  });
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildGlobe(scene, { geometry, radius }, uniforms) {
  // 뒤쪽 점 → 안개 → 가림막 → 앞쪽 점 순서로 그린다.
  [[1, 0], [0, 2]].forEach(([back, order]) => {
    const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uBack: { value: back } },
      vertexShader: POINT_VERTEX,
      fragmentShader: POINT_FRAGMENT,
      transparent: true,
      depthWrite: !back,
    }));
    points.renderOrder = order;
    scene.add(points);
  });

  const sphere = new THREE.SphereGeometry(radius, 128, 96);
  const core = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: PLAIN_VERTEX,
    fragmentShader: CORE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  core.renderOrder = 1;
  core.scale.setScalar(0.992);

  // 눈에는 안 보이고, 지구 뒤로 넘어간 항로만 가려준다.
  const cover = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
  cover.renderOrder = 1.5;
  cover.scale.setScalar(0.985);
  scene.add(core, cover);

  const box = new THREE.BoxGeometry(MARK_SIZE, MARK_SIZE, MARK_SIZE);
  const material = new THREE.MeshBasicMaterial({ color: 0xffe3e6 });
  const glowMaterial = new THREE.SpriteMaterial({
    map: glowTexture(), blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
  });
  return PLACES.map(({ at }) => {
    const mark = new THREE.Mesh(box, material);
    mark.position.copy(direction(...at)).multiplyScalar(radius);
    mark.lookAt(0, 0, 0);
    const glow = new THREE.Sprite(glowMaterial);
    glow.scale.setScalar(MARK_SIZE * 5);
    glow.renderOrder = 4;
    mark.add(glow);
    scene.add(mark);
    return mark;
  });
}

/* ---------- 비행 ---------- */

// 땅 위 한 자리에서 남쪽과 동쪽
function compass(up) {
  const south = new THREE.Vector3(0, -1, 0).addScaledVector(up, up.y).normalize();
  return { south, east: up.clone().cross(south).normalize() };
}

// 비행기를 비스듬히 보는 네 자리(앞뒤 × 좌우) 중 가장 남쪽을 고른다.
// 멀리서 볼 때 늘 북쪽이 위라서, 가까이서도 북쪽을 봐야 오갈 때 화면이 뒤집히지 않는다.
function pickSeat(up, forward) {
  const left = up.clone().cross(forward);
  const { south, east } = compass(up);
  let best = null;
  [0.72, -0.72].forEach((front) => [1, -1].forEach((side) => {
    const way = forward.clone().multiplyScalar(front).addScaledVector(left, side * 0.7);
    if (!best || way.dot(south) > best.way.dot(south)) best = { way, side };
  }));
  return { angle: Math.atan2(best.way.dot(east), best.way.dot(south)), side: best.side };
}

function makeRoute(from, place, radius) {
  const start = direction(...from.at);
  const end = direction(...place.at);
  const angle = start.angleTo(end); // 지구 중심에서 잰 거리(라디안)
  const left = start.clone().cross(end).normalize();
  const tangent = left.clone().cross(start); // 출발할 때 바라보는 방향
  const far = ease(0.05, 1.3, angle);

  const roll = Math.min(0.055, angle * 0.24);
  const middle = angle - roll * 2;
  const flySeconds = 5 + 2.7 * angle;
  const { waitSeconds, rollSeconds } = SETTINGS;
  const takeoff = waitSeconds + rollSeconds;
  const touchdown = takeoff + flySeconds;
  let turn = place.at[1] - from.at[1];
  if (turn > 180) turn -= 360;
  if (turn < -180) turn += 360;

  // 가까운 극지방 반대쪽으로 휘게 한다. 극 위를 지나면 화면이 빙 돈다.
  const halfway = start.clone().add(end);
  const bend = left.y * halfway.y > 0 ? -1 : 1;

  const seats = [
    pickSeat(start, tangent),
    pickSeat(end, tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(start, -Math.sin(angle))),
  ];

  return {
    from, place, bend, seats, start, tangent, left, angle, roll, middle, flySeconds, takeoff, touchdown, turn,
    end: touchdown + rollSeconds,
    liftSpeed: (2 * roll) / rollSeconds,
    height: mix(0.034, SETTINGS.height, far),
    cruiseSize: mix(0.042, SETTINGS.cruiseSize, far),
    // 활주로는 마크 바로 옆, 카메라 쪽으로 지난다. 그래야 마크가 비행기를 가리지 않는다.
    besides: seats.map(({ side }) => (side * SETTINGS.groundSize * 0.62) / radius),
    zoom: mix(0.72, 0.9, far), // 가까운 도시로 갈 땐 카메라도 덜 물러난다.
    stayNear: 0.42 * (1 - ease(0.1, 0.6, angle)), // 아주 가까우면 비행 중에도 곁에 머문다.
    curve: bend * Math.min(angle * 0.07, 0.12), // 길이 옆으로 휘는 정도
  };
}

// 항로 위의 자리: along은 출발지에서 간 거리, aside는 왼쪽으로 벗어난 거리(둘 다 라디안)
function onRoute(route, along, aside) {
  return route.start.clone().multiplyScalar(Math.cos(along))
    .addScaledVector(route.tangent, Math.sin(along))
    .multiplyScalar(Math.cos(aside))
    .addScaledVector(route.left, Math.sin(aside));
}

// 시간에 따른 이동 거리. 활주 → 비행 → 감속이 끊김 없이 이어진다.
function travel(route, time) {
  const { waitSeconds, rollSeconds } = SETTINGS;
  const { angle, roll, middle, liftSpeed, flySeconds, takeoff, touchdown } = route;
  const x = clamp01((time - takeoff) / flySeconds);
  let along;
  if (time <= takeoff) along = roll * clamp01((time - waitSeconds) / rollSeconds) ** 2;
  else if (time < touchdown) {
    along = roll + middle * x * x * (3 - 2 * x) + liftSpeed * flySeconds * x * (1 - x) * (1 - 2 * x);
  } else along = angle - roll * (1 - clamp01((time - touchdown) / rollSeconds)) ** 2;
  return { x, along, aside: mix(...route.besides, ease(0, 1, x)) + route.curve * Math.sin(Math.PI * x) ** 2 };
}

// 어느 시점이든 비행기의 자세를 바로 계산한다.
function flightAt(route, time, radius) {
  const { x, along, aside } = travel(route, time);
  const up = onRoute(route, along, aside);
  const previous = travel(route, time - 0.02);
  const next = travel(route, time + 0.02);
  const straight = route.tangent.clone().multiplyScalar(Math.cos(along)).addScaledVector(route.start, -Math.sin(along));
  const forward = straight.clone()
    .multiplyScalar(Math.max(next.along - previous.along, 1e-6))
    .addScaledVector(route.left, next.aside - previous.aside);
  forward.addScaledVector(up, -forward.dot(up)).normalize();

  const { takeoff, touchdown } = route;
  const rise = ease(0, 0.42, x) * (1 - ease(0.56, 1, x));
  const size = mix(SETTINGS.groundSize, route.cruiseSize, ease(0.02, 0.4, x) * (1 - ease(0.58, 0.97, x)));
  // 기수: 이륙 직전에 들고, 내려올 땐 살짝 숙였다가, 닿기 직전 다시 든다.
  const pitch = 15 * ease(takeoff - 0.55, takeoff + 0.8, time) * (1 - ease(0.18, 0.42, x))
    - 6 * ease(0.56, 0.7, x) * (1 - ease(0.8, 0.93, x))
    + 7 * ease(0.84, 0.97, x) * (1 - ease(touchdown + 0.1, touchdown + 1, time));
  // 휘는 쪽으로 기운다.
  const bank = -16 * route.bend * Math.cos(2 * Math.PI * x) * ease(0.05, 0.2, x) * (1 - ease(0.8, 0.93, x));
  return {
    x, along, up, forward, straight, size, pitch, bank, 
    seat: mix(route.seats[0].angle, route.seats[1].angle, ease(0.25, 0.75, x)), // 가까운 카메라가 서는 방향
    height: route.height * rise,
    gear: 1 - ease(0.06, 0.17, x) * (1 - ease(0.74, 0.86, x)),
    landing: 1 - ease(0.1, 0.25, x) * (1 - ease(0.7, 0.85, x)),
    near: 1 - (1 - route.stayNear) * ease(0.1, 0.5, x) * (1 - ease(0.5, 0.86, x)), // 카메라가 가까이 붙은 정도
    position: up.clone().multiplyScalar(radius + 0.0016 + route.height * rise + PLANE_WHEEL_BOTTOM * size),
  };
}

function phaseName(route, time) {
  if (time < SETTINGS.waitSeconds) return '출발 준비';
  const x = (time - route.takeoff) / route.flySeconds;
  if (x < 0.3) return '이륙';
  if (x < 0.66) return '비행 중';
  return time < route.end ? '착륙' : '도착';
}

// 활주로 두 개. 휘어진 땅을 따라가는 띠로 만든다.
function runwayGeometry(route, from, to, beside, radius) {
  const steps = 40;
  const half = (SETTINGS.groundSize * 0.3) / radius;
  const vertices = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= steps; i += 1) {
    const along = mix(from, to, i / steps);
    [-1, 1].forEach((side) => {
      const p = onRoute(route, along, beside + half * side).multiplyScalar(radius + 0.0014);
      vertices.push(p.x, p.y, p.z);
      uvs.push((side + 1) / 2, ((along - from) * radius) / SETTINGS.groundSize);
    });
    if (i < steps) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/* ---------- 실행 ---------- */

// 지금 상태. route가 없으면 지구본을 돌려보는 중이다.
// time이 0보다 작으면 비행기로 다가가는 중, end + restSeconds보다 크면 다시 멀어지는 중
const flight = { at: 0, to: 0, time: 0, route: null, laid: false };

async function init() {
  THREE = await import('three');
  const load = (path, name) => import(`three/addons/${path}/${name}.js`).then((module) => module[name]);
  const [GLTFLoader, RoomEnvironment] = await Promise.all([
    load('loaders', 'GLTFLoader'),
    load('environments', 'RoomEnvironment'),
  ]);
  const model = await loadPoints(GLTFLoader);
  const { radius } = model;

  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const canvas = $('canvas');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.004, 10);

  // 비행기 표면에 비치는 주변 빛
  const room = new THREE.PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  room.dispose();
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
  const rimLight = new THREE.DirectionalLight(RED, 2.2);
  scene.add(keyLight, keyLight.target, rimLight, rimLight.target);

  const uniforms = {
    uRed: { value: new THREE.Color(RED) },
    uPointScale: { value: 1 },
    uTime: { value: 0 },
    uGround: { value: new THREE.Vector3() },
    uForward: { value: new THREE.Vector3(0, 0, 1) },
    uUp: { value: new THREE.Vector3(0, 1, 0) },
    uSize: { value: 1 },
    uHeight: { value: 0 },
    uLanding: { value: 0 },
    uShow: { value: 0 },
    uNear: { value: 0 },
  };
  const marks = buildGlobe(scene, model, uniforms);
  const plane = buildPlane(THREE);
  scene.add(plane.object);

  const flat = (fragmentShader, extra) => new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...extra },
    vertexShader: PLAIN_VERTEX,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const trailUniforms = { uDone: { value: 0 }, uShow: { value: 0 }, uDashes: { value: 1 } };
  const trail = new THREE.Mesh(new THREE.BufferGeometry(), flat(TRAIL_FRAGMENT, trailUniforms));
  trail.renderOrder = 3;
  const runways = [0, 1].map(() => {
    const runway = new THREE.Mesh(new THREE.BufferGeometry(), flat(RUNWAY_FRAGMENT, { uLength: { value: 1 } }));
    runway.renderOrder = 2.5;
    return runway;
  });
  scene.add(trail, ...runways);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 1;
  let height = 1;
  let farDistance = 1;
  let pointScale = 1;
  let clock = 0;
  let last = performance.now();
  let trailLengths = [0];
  const spin = { x: 0, y: 0, dragging: false }; // 비행 중에 손으로 돌린 만큼
  let spinning = !reducedMotion; // 처음 만지기 전까지 혼자 천천히 돈다.
  let pointerInside = false;
  let hovered = -1; // 마우스가 올라간 핀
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
    const steps = 160;
    const from = route.takeoff - 0.2;
    const to = route.touchdown;
    const spots = Array.from({ length: steps + 1 }, (_, i) => flightAt(route, mix(from, to, i / steps), radius).position);
    const curve = new THREE.CatmullRomCurve3(spots);
    trailLengths = curve.getLengths(steps);
    trail.geometry.dispose();
    trail.geometry = new THREE.TubeGeometry(curve, 240, 0.0011, 6);
    trailUniforms.uDashes.value = Math.round(trailLengths[steps] / 0.016);

    const { roll, angle } = route;
    [[-roll * 0.45, roll * 1.35], [angle - roll * 1.35, angle + roll * 0.45]].forEach(([a, b], i) => {
      runways[i].geometry.dispose();
      runways[i].geometry = runwayGeometry(route, a, b, route.besides[i], radius);
      runways[i].material.uniforms.uLength.value = ((b - a) * radius) / SETTINGS.groundSize;
    });
  }

  function trailDone(route, time) {
    const steps = trailLengths.length - 1;
    const at = clamp01((time - route.takeoff + 0.2) / (route.touchdown - route.takeoff + 0.2)) * steps;
    const i = Math.min(Math.floor(at), steps - 1);
    return mix(trailLengths[i], trailLengths[i + 1], at - i) / trailLengths[steps];
  }

  const view = { lat: 20, lon: PLACES[0].at[1], speedX: 0, speedY: 0 }; // 돌려볼 때 보고 있는 위도·경도
  // 서 있는 비행기의 모습. 처음엔 서울에 있다.
  let parked = flightAt(makeRoute(PLACES[0], PLACES[1], radius), 0, radius);

  function fly(index) {
    if (flight.route || index === flight.at) return;
    flight.to = index;
    flight.route = makeRoute(PLACES[flight.at], PLACES[index], radius);
    flight.time = -SETTINGS.moveSeconds;
    flight.laid = false;
    hovered = -1;
    spinning = false;
    // 움직임 줄이기 설정이면 날아가는 과정 없이 도착한 모습을 보여준다.
    if (reducedMotion) arrive();
    updateBoard();
  }

  // 도착해서 다시 돌려볼 수 있는 상태로
  function arrive() {
    const { route, to } = flight;
    if (!flight.laid) layRoute(route);
    parked = flightAt(route, route.end + 1, radius);
    const home = homeSpot(PLACES[to]);
    // 멀어지는 동안 손으로 돌렸다면 그 각도를 그대로 이어받는다.
    view.lon = home.lon + THREE.MathUtils.radToDeg(spin.x);
    view.lat = home.lat - THREE.MathUtils.radToDeg(spin.y);
    Object.assign(view, { speedX: 0, speedY: 0 });
    Object.assign(spin, { x: 0, y: 0 });
    Object.assign(flight, { at: to, route: null });
    trailUniforms.uDone.value = 1; // 지나온 길은 다음 비행 전까지 남겨둔다.
    trailUniforms.uShow.value = 1;
    updateBoard();
  }

  function updateBoard() {
    const { route, at, to } = flight;
    $('from').textContent = route ? PLACES[at].name : '지금';
    $('arrow').hidden = !route;
    $('city').textContent = PLACES[route ? to : at].name;
    $('distance').textContent = route ? `${(Math.round((route.angle * EARTH_KM) / 100) * 100).toLocaleString('ko-KR')}km` : '';
    $('skip').disabled = !route;
    [...$('places').children].forEach((button, i) => {
      button.setAttribute('aria-pressed', i === (route ? to : at));
      button.setAttribute('aria-disabled', Boolean(route) || i === at);
    });
    // 좁은 화면에서 고른 도시가 목록 밖에 있으면 보이게 넘긴다.
    const list = $('places');
    const chosen = list.children[route ? to : at];
    if (chosen) list.scrollLeft = chosen.offsetLeft - list.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2;
  }

  /* 카메라: 멀리서 지구 전체를 보는 자리와, 비행기 옆에 붙는 자리를 섞는다. */
  const north = new THREE.Vector3(0, 1, 0);

  // 멀리서 볼 때의 위도·경도. 비행기를 비스듬히 봐야 높이가 느껴진다.
  function farSpot(route, state) {
    const lat = THREE.MathUtils.radToDeg(Math.asin(state.up.y));
    const way = Math.sign(route.turn);
    // 북극을 넘는 항로는 경도가 갑자기 바뀌어서, 이동 거리와 반씩 섞어 부드럽게 따라간다.
    const lon = THREE.MathUtils.radToDeg(Math.atan2(state.up.z, -state.up.x)) - 180;
    const moved = (((lon - route.from.at[1]) * way) % 360 + 360) % 360;
    const turned = moved > 300 ? 0 : clamp01(moved / Math.abs(route.turn));
    const progress = (ease(-0.1, 1.1, state.along / route.angle) + turned) / 2;
    const behind = way * mix(15, 4, ease(90, 170, Math.abs(route.turn)));
    return { lat: lat * 0.62 - 9, lon: route.from.at[1] + route.turn * progress - behind, distance: farDistance * route.zoom };
  }

  // 지구본을 돌려볼 때 그 도시가 가운데쯤 오는 자리
  function homeSpot({ at }) {
    return { lat: at[0] * 0.7, lon: at[1], distance: farDistance * 1.1 };
  }

  function blendSpot(a, b, k) {
    let gap = (b.lon - a.lon) % 360;
    if (gap > 180) gap -= 360;
    if (gap < -180) gap += 360;
    return { lat: mix(a.lat, b.lat, k), lon: a.lon + gap * k, distance: mix(a.distance, b.distance, k) };
  }

  // 땅에 서 있는 비행기의 크기를 바꾼다.
  function resizeOnGround(state, size) {
    return { ...state, size, position: state.up.clone().multiplyScalar(radius + 0.0016 + PLANE_WHEEL_BOTTOM * size) };
  }

  // 내렸던 방향에서 다음에 떠날 방향으로 제자리에서 돌아선다.
  function turnAround(a, b, k) {
    const up = a.up.clone().lerp(b.up, k).normalize();
    const angle = Math.atan2(a.forward.clone().cross(b.forward).dot(b.up), a.forward.dot(b.forward));
    const forward = a.forward.clone().applyAxisAngle(b.up, angle * k);
    forward.addScaledVector(up, -forward.dot(up)).normalize();
    return { ...b, up, forward };
  }

  // 비행기 옆에 낮게 붙는 자리
  function nearView(state) {
    const { south, east } = compass(state.up);
    const reach = state.size * 2.95 * Math.max(1, 0.9 / camera.aspect);
    return state.position.clone()
      .addScaledVector(state.up, reach * 0.35 - state.height * 0.35)
      .addScaledVector(south, reach * 0.95 * Math.cos(state.seat))
      .addScaledVector(east, reach * 0.95 * Math.sin(state.seat));
  }

  const pose = new THREE.Matrix4();
  const center = new THREE.Vector3();
  function placeCamera(state, spot, near, pull) {
    const farTarget = state.position.clone().multiplyScalar(pull);
    const farOffset = direction(spot.lat, spot.lon).multiplyScalar(spot.distance).sub(farTarget);
    const nearOffset = nearView(state).sub(state.position);
    const target = farTarget.lerp(state.position, 1 - (1 - near) ** 2);

    // 멀리서 보는 자세와 가까이서 보는 자세를 통째로 회전시켜 잇는다. 그래야 화면이 뒤집히지 않는다.
    const turned = new THREE.Quaternion().setFromRotationMatrix(pose.lookAt(farOffset, center, north));
    turned.slerp(new THREE.Quaternion().setFromRotationMatrix(pose.lookAt(nearOffset, center, state.up)), near);
    // 거리는 일정한 비율로 바꾼다.
    const reach = farOffset.length() ** (1 - near) * nearOffset.length() ** near;

    // 손으로 돌린 만큼 더한다.
    const axis = north.clone().lerp(state.up, near).normalize();
    turned.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, spin.x));
    turned.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), spin.y));

    const backward = new THREE.Vector3(0, 0, 1).applyQuaternion(turned);
    camera.position.copy(target).addScaledVector(backward, reach);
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
  function placePlane(state, near) {
    const { object } = plane;
    const side = state.up.clone().cross(state.forward);
    object.position.copy(state.position);
    object.quaternion.setFromRotationMatrix(basis.makeBasis(side, state.up, state.forward));
    const { degToRad } = THREE.MathUtils;
    object.quaternion.multiply(tilt.setFromEuler(new THREE.Euler(-degToRad(state.pitch), 0, degToRad(state.bank))));
    object.scale.setScalar(state.size);
    plane.setGear(state.gear);
    const landing = state.landing * (state.height > 0 ? 1 : near); // 멀리서 볼 땐 착륙등을 끈다.
    plane.setLights(clock, landing);

    uniforms.uGround.value.copy(state.up).multiplyScalar(radius);
    uniforms.uForward.value.copy(state.forward);
    uniforms.uUp.value.copy(state.up);
    uniforms.uSize.value = object.scale.x;
    uniforms.uHeight.value = state.height;
    uniforms.uLanding.value = landing;
  }

  // 지구본과 같은 쪽(화면 왼쪽 위)에서 비추고, 반대쪽 뒤에서 빨간 빛을 준다.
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
  const pins = PLACES.map(() => ({ x: 0, y: 0, visible: false, box: null }));
  function placeMarks(near) {
    const { route, at, to } = flight;
    marks.forEach((mark, i) => {
      toCamera.copy(camera.position).sub(mark.position).normalize();
      mark.visible = toCamera.dot(mark.position) / radius > 0.08;
      const main = route ? i === at || i === to : true;
      const size = (main ? 1 : 0.6) * (i === hovered ? 1.6 : 1) * (1 - near * 0.68); // 가까이 가면 너무 커 보이지 않게
      mark.scale.setScalar(size);
      mark.position.setLength(radius + (MARK_SIZE * size) / 2);
      const spot = mark.position.clone().multiplyScalar(1.01).project(camera);
      pins[i].x = ((spot.x + 1) / 2) * width;
      pins[i].y = ((1 - spot.y) / 2) * height;
      pins[i].visible = mark.visible && Math.abs(spot.x) < 0.98 && Math.abs(spot.y) < 0.96;
      pins[i].box = null;
    });

    // 이름표: 중요한 것부터 놓고, 겹치면 핀 아래로, 그래도 겹치면 숨긴다.
    const order = route ? [at, to] : [...new Set([hovered, at, ...pins.keys()])].filter((i) => i >= 0);
    const taken = [];
    labels.forEach((label) => { label.hidden = true; });
    order.filter((i) => pins[i].visible).forEach((i) => {
      const { x, y } = pins[i];
      const half = labelWidths[i] / 2;
      const box = [y - 40, y + 14]
        .map((top) => ({ left: x - half, right: x + half, top, bottom: top + 26 }))
        .find((b) => taken.every((t) => b.left > t.right || b.right < t.left || b.top > t.bottom || b.bottom < t.top));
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
    const { moveSeconds, restSeconds, leaveSeconds, groundSize, parkedSize } = SETTINGS;
    const here = { lat: view.lat, lon: view.lon, distance: farDistance * 1.1 };
    let near = 0;
    let state;
    if (!route) {
      state = resizeOnGround(parked, parkedSize);
      placeCamera(state, here, 0, 0);
    } else if (time < 0) {
      // 돌려보던 자리에서 비행기로 다가간다. 그동안 비행기는 떠날 방향으로 돌아선다.
      const k = 1 + time / moveSeconds;
      near = ease(0.25, 1, k);
      const first = flightAt(route, 0, radius);
      state = resizeOnGround(turnAround(parked, first, ease(0, 0.6, k)), mix(parkedSize, groundSize, near));
      if (k > 0.25 && !flight.laid) {
        layRoute(route);
        flight.laid = true;
      }
      placeCamera(state, blendSpot(here, farSpot(route, first), ease(0, 0.75, k)), near, FAR_PULL * ease(0, 1, k));
      trailUniforms.uDone.value = flight.laid ? 0 : 1;
      trailUniforms.uShow.value = (flight.laid ? ease(0.25, 0.5, k) : 1 - ease(0, 0.25, k)) * (1 - near * 0.88);
    } else {
      if (!flight.laid) {
        layRoute(route);
        flight.laid = true;
      }
      state = flightAt(route, time, radius);
      near = state.near;
      let spot = farSpot(route, state);
      let pull = FAR_PULL;
      const k = clamp01((time - route.end - restSeconds) / leaveSeconds);
      if (k > 0) {
        // 도착했으니 다시 지구본 전체가 보이게 멀어진다.
        near = 1 - ease(0, 0.9, k);
        spot = blendSpot(spot, homeSpot(route.place), ease(0.1, 1, k));
        pull *= 1 - ease(0, 1, k);
        state = resizeOnGround(state, mix(parkedSize, groundSize, near));
      }
      placeCamera(state, spot, near, pull);
      trailUniforms.uDone.value = trailDone(route, time);
      trailUniforms.uShow.value = 1 - near * 0.88;
    }
    placePlane(state, near);
    uniforms.uShow.value = clamp01(near * 1.6 - 0.3);
    let phase = '핀을 누르면 비행기가 날아가요';
    if (route) phase = time < 0 ? '출발 준비' : phaseName(route, time);
    if ($('phase').textContent !== phase) $('phase').textContent = phase;
    placeLights(plane.object.position);
    placeMarks(near);
    uniforms.uNear.value = near;
    uniforms.uPointScale.value = pointScale * (1 - near * 0.4);
    uniforms.uTime.value = clock;
    renderer.render(scene, camera);
  }

  function frame(now) {
    const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    if (!reducedMotion) clock += seconds;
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
      const keep = Math.exp(-3.5 * seconds);
      view.lon += view.speedX * seconds;
      view.lat = clampLat(view.lat + view.speedY * seconds);
      view.speedX *= keep;
      view.speedY *= keep;
      if (spinning && !pointerInside) view.lon -= SETTINGS.spinSpeed * seconds;
    }
    show();
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const slope = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
    farDistance = (radius / Math.sin(Math.atan(slope * Math.min(1, camera.aspect)))) * 1.02;
    // 점 하나의 실제 크기를 정해두고 화면 크기에 맞춘다.
    pointScale = (0.0031 * height * renderer.getPixelRatio()) / (2 * slope);
  }

  PLACES.forEach((place, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = place.name;
    button.addEventListener('click', () => fly(i));
    $('places').append(button);
  });
  // 비행을 건너뛰고 도착한 장면으로
  $('skip').addEventListener('click', () => {
    if (flight.route) flight.time = Math.max(flight.time, flight.route.end);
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
    let bestDistance = event.pointerType === 'touch' ? 30 : 20;
    pins.forEach((pin, i) => {
      const distance = Math.hypot(pin.x - x, pin.y - y);
      if (pin.visible && distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    });
    return best;
  }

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
    if (!event.isPrimary) return;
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
      view.lon -= x * 0.25;
      view.lat = clampLat(view.lat + y * 0.25);
      view.speedX = Math.min(Math.max((-x * 0.25) / seconds, -160), 160);
      view.speedY = Math.min(Math.max((y * 0.25) / seconds, -160), 160);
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
  new ResizeObserver(resize).observe(stage);
  // 셰이더를 로딩 화면 뒤에서 미리 준비한다. 첫 장면에서 하면 1초 가까이 화면이 굳는다.
  await renderer.compileAsync(scene, camera);
  show();
  last = performance.now();
  renderer.setAnimationLoop(frame);
  $('status').classList.add('done');
}

init().catch((error) => {
  console.error(error);
  document.getElementById('status').textContent = '지구본을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
});
