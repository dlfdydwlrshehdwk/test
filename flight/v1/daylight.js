// 낮과 밤: 지금 시각의 해와 달 위치, 나라별 시각, 밤을 칠하는 셰이더, 도시 불빛

// 여기 숫자를 바꾸면 느낌이 달라진다.
const NIGHT_LOOK = {
  dark: 0.17, // 밤의 밝기. 1이면 낮과 같다.
  dusk: 0.6, // 해가 뜨고 지는 곳의 노을 세기
  edge: 0.15, // 낮과 밤의 경계가 번지는 폭
  city: 0.0075, // 도시 불빛 하나의 크기
  lamp: 1, // 건물 조명의 세기
  planeKm: 900, // 비행기가 한 시간에 가는 거리(km)
  seaTurns: 3, // 배가 며칠을 가든, 가는 동안 해가 도는 최대 바퀴 수
};

const HOUR = 3600000;
const DAY = 24 * HOUR;

const TIME_ZONES = {
  대한민국: 'Asia/Seoul',
  일본: 'Asia/Tokyo',
  이탈리아: 'Europe/Rome',
  영국: 'Europe/London',
  인도: 'Asia/Kolkata',
  캄보디아: 'Asia/Phnom_Penh',
  중국: 'Asia/Shanghai',
  우즈베키스탄: 'Asia/Tashkent',
  아랍에미리트: 'Asia/Dubai',
  러시아: 'Europe/Moscow',
  프랑스: 'Europe/Paris',
  이집트: 'Africa/Cairo',
  미국: 'America/New_York',
  페루: 'America/Lima',
  호주: 'Australia/Sydney',
};

/* ---------- 해와 달의 자리 ---------- */

const wrapDegrees = (v) => ((((v + 180) % 360) + 360) % 360) - 180;

// 하늘의 한 점(황경·황위)이 그 시각에 바로 머리 위에 오는 자리의 위도·경도
function overheadSpot(ms, longitude, latitude) {
  const rad = Math.PI / 180;
  const days = ms / DAY - 10957.5; // 2000년 1월 1일 정오부터 지난 날
  const tilt = (23.439 - 0.0000004 * days) * rad;
  const [l, b] = [longitude * rad, latitude * rad];
  const lat = Math.asin(Math.sin(b) * Math.cos(tilt) + Math.cos(b) * Math.sin(tilt) * Math.sin(l)) / rad;
  const right = Math.atan2(Math.sin(l) * Math.cos(tilt) - Math.tan(b) * Math.sin(tilt), Math.cos(l)) / rad;
  return { lat, lon: wrapDegrees(right - (280.46062 + 360.98564737 * days)) };
}

function sunSpot(ms) {
  const rad = Math.PI / 180;
  const days = ms / DAY - 10957.5;
  const around = (357.529 + 0.98560028 * days) * rad;
  return overheadSpot(ms, 280.459 + 0.98564736 * days + 1.915 * Math.sin(around) + 0.02 * Math.sin(2 * around), 0);
}

function moonSpot(ms) {
  const rad = Math.PI / 180;
  const days = ms / DAY - 10957.5;
  return overheadSpot(ms, 218.316 + 13.176396 * days + 6.289 * Math.sin((134.963 + 13.064993 * days) * rad), 5.128 * Math.sin((93.272 + 13.22935 * days) * rad));
}

// 그 자리에서 해가 떠 있는 높이. 1이면 머리 위, 0이면 지평선, 음수면 밤
function sunHeight(ms, [lat, lon]) {
  const rad = Math.PI / 180;
  const sun = sunSpot(ms);
  return Math.sin(lat * rad) * Math.sin(sun.lat * rad) + Math.cos(lat * rad) * Math.cos(sun.lat * rad) * Math.cos((lon - sun.lon) * rad);
}

/* ---------- 나라별 시각 ---------- */

const zoneFormats = {};
// { minutes: 자정부터 지난 분, time: '오후 3:24', date: '12월 24일' }
function localTime(ms, name) {
  zoneFormats[name] ||= new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONES[name], hourCycle: 'h23', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const part = Object.fromEntries(zoneFormats[name].formatToParts(ms).map(({ type, value }) => [type, Number(value)]));
  return {
    minutes: part.hour * 60 + part.minute,
    time: clockText(part.hour * 60 + part.minute),
    date: `${part.month}월 ${part.day}일`,
  };
}

function clockText(minutes) {
  const hour = Math.floor(minutes / 60);
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')}`;
}

// 실제로 가면 걸리는 시간(밀리초). 비행기는 이착륙에 30분을 더하고, 배는 밤낮으로 떠간다.
function travelTime(km, { sea, kmPerDay }) {
  if (sea) return Math.max(Math.round((km / kmPerDay) * 24), 12) * HOUR;
  return Math.max(Math.round((km / NIGHT_LOOK.planeKm + 0.5) * 6), 6) * (HOUR / 6);
}

function travelText(ms) {
  if (ms >= 2 * DAY) return `약 ${Math.round(ms / DAY)}일`;
  const minutes = Math.round(ms / 60000);
  return `약 ${Math.floor(minutes / 60)}시간${minutes % 60 ? ` ${minutes % 60}분` : ''}`;
}

/* ---------- 밤을 칠하는 셰이더 ---------- */

// uSun: 해가 머리 위에 있는 방향. nightGrade는 밝기에 비례하는 색(리니어)을, nightScreen은 화면 색(sRGB)을 받는다.
const NIGHT_CHUNK = `
  uniform vec3 uSun;
  uniform float uLamps; // 건물 불빛이 켜지는 정도. 자연 시대에는 0
  float sunAt(vec3 p) { return dot(normalize(p), uSun); }
  float nightAt(vec3 p) { return 1.0 - smoothstep(-${NIGHT_LOOK.edge.toFixed(3)}, ${(NIGHT_LOOK.edge * 0.8).toFixed(3)}, sunAt(p)); }
  vec3 nightGrade(vec3 color, vec3 p) {
    float grey = dot(color, vec3(0.3, 0.59, 0.11));
    vec3 night = mix(color, vec3(grey), 0.35) * vec3(0.55, 0.85, 1.75) * ${NIGHT_LOOK.dark.toFixed(3)} + vec3(0.001, 0.002, 0.006);
    vec3 shaded = mix(color, night, nightAt(p));
    float low = (sunAt(p) - 0.03) / 0.1;
    return shaded * mix(vec3(1.0), vec3(1.5, 0.86, 0.6), exp(-low * low) * ${NIGHT_LOOK.dusk.toFixed(3)});
  }
  vec3 nightScreen(vec3 color, vec3 p) {
    return pow(nightGrade(pow(max(color, 0.0), vec3(2.2)), p), vec3(1.0 / 2.2));
  }`;

// 비행기·뗏목처럼 통째로 움직이는 것. 자기 자리의 낮밤을 따르되, 밤에도 알아볼 만큼은 밝다.
function shadeVehicle(object, uniforms) {
  object.traverse(({ material, isSprite }) => {
    if (!material || isSprite || material.isShaderMaterial || material.userData.night) return;
    material.userData.night = true;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uSun: uniforms.uSun, uLamps: uniforms.uLamps, uUp: uniforms.uUp });
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${NIGHT_CHUNK}\nuniform vec3 uUp;`)
        .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, nightGrade(outgoingLight, uUp), 0.8);
          #include <opaque_fragment>`);
    };
  });
}

/* ---------- 도시 불빛, 해, 달 ---------- */

const CITY_VERTEX = `
  attribute float aBright;
  uniform float uPixels, uTime, uCities;
  varying float vBright;
  ${NIGHT_CHUNK}
  void main() {
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * seen;
    float wide = ${NIGHT_LOOK.city.toFixed(4)} * (0.5 + aBright) * uPixels / -seen.z;
    gl_PointSize = clamp(wide, 2.0, uPixels * 0.012);
    // 해가 지면 저마다 조금씩 다른 때에 켜지고, 아주 살짝 반짝인다.
    float turn = fract(sin(dot(position, vec3(127.1, 311.7, 74.7))) * 4375.5);
    float on = smoothstep(0.35 + turn * 0.3, 0.6 + turn * 0.4, nightAt(position));
    vBright = on * uCities * (0.45 + 0.75 * aBright) * (0.92 + 0.08 * sin(uTime * (1.0 + turn * 2.0) + turn * 40.0));
    if (vBright < 0.01) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }`;
const CITY_FRAGMENT = `
  varying float vBright;
  void main() {
    float far = length(gl_PointCoord - 0.5) * 2.0;
    float core = 1.0 - smoothstep(0.12, 0.42, far);
    float halo = (1.0 - smoothstep(0.0, 1.0, far)) * 0.4;
    gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.24), vec3(1.0, 0.93, 0.72), core) * (core + halo) * vBright, 1.0);
  }`;

// 돌려주는 것: { point(해 {위도, 경도}, 달 {위도, 경도}) }
function buildDaylight(THREE, { scene, radius, uniforms, direction }) {
  const list = readNumbers(CITY_LIGHTS, Int16Array);
  const spots = [];
  const bright = [];
  for (let i = 0; i < list.length; i += 3) {
    const up = direction(list[i] / 150, list[i + 1] / 150).multiplyScalar(radius + EARTH_LOOK.land + 0.0012);
    spots.push(up.x, up.y, up.z);
    bright.push(list[i + 2] / 100);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute('aBright', new THREE.Float32BufferAttribute(bright, 1));
  const cities = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader: CITY_VERTEX, fragmentShader: CITY_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  cities.frustumCulled = false;
  scene.add(cities);

  // 지구 너머 하늘에 떠 있는 장난감 해와 달
  const ball = (size, colors, glow) => {
    const shape = new THREE.IcosahedronGeometry(size, 2);
    const tints = [];
    const tint = new THREE.Color();
    for (let i = 0; i < shape.attributes.position.count; i += 3) {
      tint.set(colors[Math.floor(scatter(i) * colors.length)]);
      for (let k = 0; k < 3; k += 1) tints.push(tint.r, tint.g, tint.b);
    }
    shape.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true }));
    const halo = lightSprite(THREE, glow, size * 7);
    halo.renderOrder = -1;
    halo.material.opacity = 0.8;
    mesh.add(halo);
    scene.add(mesh);
    return mesh;
  };
  const sun = ball(0.17, ['#ffd45e', '#ffc93f', '#ffdf83'], 0xffa53a);
  const moon = ball(0.085, ['#e9ecf4', '#d5dae8', '#c3cadd', '#f4f6fb'], 0x7f93d6);
  return {
    point(sunAt, moonAt) {
      uniforms.uSun.value.copy(direction(sunAt.lat, sunAt.lon));
      sun.position.copy(uniforms.uSun.value).multiplyScalar(3.2);
      moon.position.copy(direction(moonAt.lat, moonAt.lon)).multiplyScalar(2.6);
    },
  };
}
