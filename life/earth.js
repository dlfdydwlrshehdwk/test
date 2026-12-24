// 장난감 지구: 각진 땅, 출렁이는 바다, 별, 그리고 땅의 높이를 알려주는 지도. 땅 모양은 earth-data.js, 구름은 clouds.js, 나무와 돌은 nature.js에 있다.

// 여기 숫자를 바꾸면 느낌이 달라진다. 길이는 지구 반지름(약 0.46)과 같은 단위
const EARTH_LOOK = {
  land: 0.0016, // 바다 위로 땅이 솟은 높이
  bumpy: 0.0009, // 안쪽 땅이 울퉁불퉁한 정도
  sea: 0.0012, // 바다 표면이 기준보다 낮은 정도
  wave: 0.0005, // 물결 높이
  waveSpeed: 1, // 물결과 거품이 움직이는 빠르기
};

/* ---------- 어디가 무슨 땅인지 ---------- */

const SNOW = '#edf2f4';
// [위도, 경도, 남북 반지름, 동서 반지름, 색]
const DESERTS = [
  [22, 10, 9, 27, '#e3c181'], [23, 46, 8, 11, '#e0b877'], [35, 60, 6, 10, '#d3b57c'], [41, 90, 6, 20, '#d2b27a'], [27, 71, 3, 4, '#d9bd85'],
  [-25, 130, 8, 14, '#cd7a48'], [-23, 20, 6, 6, '#d8a765'], [-23, -69, 8, 2.5, '#d9b27c'], [35, -111, 6, 7, '#d19a62'], [6, 46, 6, 5, '#d8b776'],
];
const JUNGLES = [[-4, -62, 9, 13], [0, 20, 6, 11], [0, 112, 12, 20], [13, -86, 6, 7], [6, -8, 4, 9], [17, 100, 7, 7]];
// [크기, [위도, 경도], …] 를 이은 산줄기
const RANGES = [
  [1.35, [35, 74], [30, 81], [28, 87], [28, 95]], [1, [36, 78], [35, 88], [34, 97]], [1, [41, 73], [43, 82], [46, 90]], [0.9, [50, 87], [52, 99]],
  [1.15, [8, -73], [0, -78], [-10, -76], [-17, -70], [-26, -68], [-36, -70], [-48, -73]], [1.1, [62, -140], [57, -128], [51, -117], [44, -110], [37, -106]],
  [0.8, [29, -107], [20, -102]], [0.6, [35, -83], [41, -77]], [0.9, [44.6, 6.8], [47, 12.5]], [0.6, [42.7, 0]], [0.6, [46, 25]], [0.85, [43, 42], [41, 47]],
  [0.7, [54, 58.5], [66, 62]], [0.8, [31, -7], [35, 3]], [0.8, [37, 44], [29, 53]], [0.8, [60.5, 8], [68, 17.5]], [0.85, [7, 38], [13, 38]], [0.7, [-31, 28], [-27, 30]],
  [0.5, [40.8, 127.5], [38.4, 128.2], [37, 128.8]], [0.6, [-37, 147.5], [-24, 148.5]], [0.7, [-44, 169.5]], [0.85, [62, 135], [67, 143]], [0.8, [36.3, 138]], [0.7, [57, 160]],
];
const insideOval = (lat, lon, [a, b, tall, wide]) => ((lat - a) / tall) ** 2 + ((lon - b) / wide) ** 2 < 1;

// 그 자리의 땅 색, 나무 종류, 나무가 빽빽한 정도
function biomeAt(lat, lon) {
  // 경계가 자로 그은 듯하지 않게 조금 흔든다.
  const a = lat + 1.6 * Math.sin(lon * 0.31) + 1.1 * Math.sin(lon * 0.83 + lat * 0.4);
  const b = lon + 1.8 * Math.sin(lat * 0.37) + 1.2 * Math.sin(lat * 0.9 + 2);
  const greenland = lat > 59 && lon > -73 && lon < -12 && !(lat < 67.5 && lon > -26);
  if (lat < -60 || a > 76 || greenland) return { color: SNOW };
  if (a > 67) return { color: '#c3d1c8', tree: 'snowy', many: 0.12 };
  const desert = DESERTS.find((oval) => insideOval(a, b, oval));
  if (desert) return { color: desert[4], tree: 'palm', many: 0.03 };
  if (JUNGLES.some((oval) => insideOval(a, b, oval))) return { color: '#4f9450', tree: 'round', many: 0.95 };
  if (a > 57 || (a > 49 && (b > 42 || b < -60))) return { color: '#6f9c66', tree: 'pine', many: 0.75 };
  if (Math.abs(a) < 18) return { color: '#aeb862', tree: 'round', many: 0.22 };
  if (a < -38) return { color: '#9caf6c', tree: 'pine', many: 0.2 };
  return { color: '#8ab65f', tree: b > -100 && b < -60 ? 'round' : 'mixed', many: 0.38 };
}

/* ---------- 셰이더 ---------- */

const LIGHT_CHUNK = `
  vec3 lightDirection() {
    vec3 v = normalize(cameraPosition);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), v));
    return normalize(v * 0.55 - right * 0.75 + cross(v, right) * 0.6);
  }`;

// 멀리 갈수록 하늘색에 묻히는 공기와, 밤에 캐릭터 둘레를 밝히는 횃불
const AIR_CHUNK = `
  uniform vec3 uAir, uWalker;
  uniform float uHaze;
  vec3 hazy(vec3 color, vec3 p) { return mix(color, uAir, uHaze * smoothstep(${bodies(16)}, ${bodies(137)}, distance(cameraPosition, p) - distance(cameraPosition, uWalker)) * 0.8); }
  float torchLight(vec3 p) {
    float far = distance(p, uWalker) / ${bodies(4.5)};
    return exp(-far * far) * nightAt(uWalker) * uHaze;
  }`;

// 계절. 북쪽과 남쪽이 반대이고, 적도 가까이에는 계절이 없다. uYear: 한 해가 지난 정도(0이면 1월 1일)
const SEASON_CHUNK = `
  uniform float uYear;
  // [봄, 가을, 겨울]이 깊은 정도
  vec3 seasonAt(vec3 p) {
    float high = normalize(p).y;
    float year = fract(uYear + (high < 0.0 ? 0.5 : 0.0));
    vec3 off = abs(fract(year - vec3(0.30, 0.83, 0.04) + 0.5) - 0.5);
    return (1.0 - smoothstep(vec3(0.05, 0.06, 0.06), vec3(0.11, 0.13, 0.13), off)) * smoothstep(0.40, 0.54, abs(high));
  }
  float speck(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float softNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec4 a = vec4(speck(i), speck(i + vec3(1, 0, 0)), speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)));
    vec4 b = vec4(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)));
    vec4 c = mix(a, b, f.z);
    vec2 d = mix(c.xy, c.zw, f.y);
    return mix(d.x, d.y, f.x);
  }`;

const CLOUDS = CLOUD_LOOK.count;
// 구름 그림자. uClouds: 구름이 있는 방향(xyz)과 크기(w)
const CLOUD_CHUNK = `
  uniform vec4 uClouds[${CLOUDS}];
  float cloudShadow(vec3 p) {
    vec3 n = normalize(p);
    float shade = 0.0;
    for (int i = 0; i < ${CLOUDS}; i++) shade = max(shade, 1.0 - smoothstep(uClouds[i].w * 0.75, uClouds[i].w, distance(n, uClouds[i].xyz)));
    return shade;
  }`;

const SEA_VERTEX = `
  uniform float uTime, uWave;
  varying vec3 vWorld;
  varying float vCrest;
  void main() {
    vec3 n = normalize(position);
    float t = uTime * ${EARTH_LOOK.waveSpeed.toFixed(2)};
    vCrest = 0.45 * sin(dot(n, vec3(31.0, 12.0, 19.0)) + t * 1.1) + 0.33 * sin(dot(n, vec3(-22.0, 41.0, 13.0)) - t * 0.9) + 0.22 * sin(dot(n, vec3(37.0, -29.0, 52.0)) + t * 1.5);
    vWorld = position + n * vCrest * uWave;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`;

const seaFragment = (light) => `
  uniform sampler2D uCoast;
  uniform float uTime;
  varying vec3 vWorld;
  varying float vCrest;
  ${light}
  ${CLOUD_CHUNK}
  ${NIGHT_CHUNK}
  ${AIR_CHUNK}
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1) * 17.0;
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
  // 색이 뚝 끊기되 계단처럼 깨지지는 않게
  float cut(float edge, float v, float soft) { return smoothstep(edge - soft, edge + soft, v); }
  void main() {
    vec3 n = normalize(vWorld);
    float t = uTime * ${EARTH_LOOK.waveSpeed.toFixed(2)};
    // 해안에서 떨어진 거리(도)
    vec2 map = vec2(fract(atan(n.z, -n.x) / 6.2831853), asin(clamp(n.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    float coast = texture2D(uCoast, map).r * 2.0 - 1.0;
    float far = max(3.0 * coast / max(1.0 - coast, 0.05), 0.0);
    float soft = clamp(length(fwidth(n)) * 40.0, 0.01, 0.5); // 화면 한 칸이 덮는 거리(도)
    float wobble = noise(n * 26.0 + vec3(0.0, t * 0.15, 0.0));

    // 깊이에 따라 네 단계 색
    float depth = far + (wobble - 0.5) * 1.6;
    vec3 color = vec3(0.50, 0.87, 0.82);
    color = mix(color, vec3(0.27, 0.72, 0.80), cut(0.9, depth, soft));
    color = mix(color, vec3(0.17, 0.57, 0.75), cut(2.6, depth, soft));
    color = mix(color, vec3(0.13, 0.47, 0.68), cut(6.5, depth, soft));
    // 물마루는 조금 밝게
    color += vec3(0.035, 0.05, 0.05) * cut(0.35, vCrest + (wobble - 0.5) * 0.5, 0.06);

    // 각진 물결 면마다 다르게 받는 빛
    vec3 flatNormal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    vec3 normal = normalize(mix(n, flatNormal, 2.2));
    vec3 light = lightDirection();
    color *= mix(0.42, 1.08, smoothstep(-0.55, 0.75, dot(normal, light)));
    vec3 toEye = normalize(cameraPosition - vWorld);
    // 햇빛이 비치는 쪽에만 잘게 반짝이는 윤슬
    float shine = smoothstep(0.8, 1.0, dot(n, normalize(light + toEye)));
    float glint = noise(n * vec3(60.0, 150.0, 60.0) + vec3(t * 0.25, t * 0.1, -t * 0.2));
    color += vec3(0.32) * shine * cut(0.86 - 0.14 * shine, glint, 0.03) * smoothstep(1.5, 4.0, far);

    // 해안에 붙은 거품과, 해안으로 밀려오는 거품 두 줄
    float ragged = noise(n * 90.0 + vec3(t * 0.12));
    float foam = 1.0 - cut(0.22 + 0.3 * ragged, far, soft);
    for (int i = 0; i < 2; i++) {
      float way = fract(t * 0.055 + float(i) * 0.5 + wobble * 0.25);
      float line = abs(far - mix(2.3, 0.4, way) + (ragged - 0.5) * 0.35);
      foam = max(foam, (1.0 - cut(0.05 + 0.1 * way, line, soft)) * smoothstep(0.0, 0.35, way) * step(0.42, noise(n * 38.0 + float(i) * 7.0)));
    }
    float lit = mix(0.55, 1.0, smoothstep(-0.5, 0.6, dot(n, light)));
    color = mix(color, vec3(0.95, 0.99, 1.0) * lit, foam * 0.9);

    color *= 1.0 - 0.22 * cloudShadow(vWorld);
    color = nightScreen(color, vWorld);
    color += vec3(1.0, 0.62, 0.3) * torchLight(vWorld) * 0.25;
    gl_FragColor = vec4(pow(hazy(pow(max(color, 0.0), vec3(2.2)), vWorld), vec3(1.0 / 2.2)), 1.0);
  }`;

// 땅과 땅 위의 것에 구름 그림자, 계절, 밤, 공기를 얹는다. kind: 'ground' 땅, 'leafy' 단풍이 드는 것, 'green' 늘 푸른 것, 'stone' 나머지
function shadeWorld(material, uniforms, kind) {
  const ground = kind === 'ground';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPlace;
        varying float vRise; // 위를 보는 면일수록 1`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${ground ? 'vPlace = position; vRise = 1.0;' : `
        vPlace = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        vRise = dot(normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal), normalize(vPlace));`}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPlace;
        varying float vRise;
        ${CLOUD_CHUNK}
        ${NIGHT_CHUNK}
        ${AIR_CHUNK}
        ${SEASON_CHUNK}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${ground ? '' : `
        // 카메라와 사람 사이를 가리는 것은 방충망처럼 성기게 비운다.
        vec3 sight = uWalker + normalize(uWalker) * ${bodies(0.53)} - cameraPosition;
        float reach = length(sight);
        vec3 seen = vPlace - cameraPosition;
        float along = dot(seen, sight) / reach;
        float aside = length(seen - sight / reach * along);
        float veil = uHaze * step(along, reach - ${bodies(0.84)}) * (1.0 - smoothstep(${bodies(0.47)}, ${bodies(1.1)}, aside));
        if (veil * 1.05 > fract(dot(floor(gl_FragCoord.xy), vec2(0.75, 0.5)) + 0.125)) discard;`}
        vec3 season = seasonAt(vPlace);
        vec3 paint = diffuseColor.rgb;
        float green = smoothstep(0.01, 0.08, paint.g - max(paint.r, paint.b));
        ${ground ? `
        // 풀밭의 얼룩. 가까이서만 보이는 잔무늬는 멀어지면 지운다.
        float close = 1.0 - smoothstep(${bodies(16)}, ${bodies(105)}, distance(cameraPosition, vPlace));
        vec3 spot = vPlace / ${bodies(1)};
        float patches = softNoise(spot * 0.4);
        paint *= 0.94 + 0.12 * patches;
        paint = mix(paint, paint * vec3(0.72, 0.86, 0.62), smoothstep(0.55, 0.72, softNoise(spot * 1.7 + 9.0)) * 0.55 * close);
        paint = mix(paint, paint * vec3(1.12, 1.08, 0.86), smoothstep(0.6, 0.7, softNoise(spot * 4.9)) * 0.6 * close * close);
        paint = mix(paint, vec3(0.60, 0.42, 0.16) * (0.8 + 0.3 * patches), green * season.y * 0.45);
        paint = mix(paint, vec3(0.80, 0.86, 0.94), season.z * smoothstep(0.25, 0.5, patches + 0.25 * season.z) * 0.92);` : `
        ${kind === 'leafy' ? `
        float each = fract(sin(dot(instanceRoot, vec3(912.9, 478.2, 637.7))) * 43758.5);
        vec3 autumn = mix(vec3(0.85, 0.30, 0.04), vec3(0.88, 0.55, 0.05), each);
        paint = mix(paint, autumn * (0.75 + paint.g), green * season.y * 0.92);
        paint = mix(paint, vec3(0.92, 0.52, 0.62), green * step(0.62, each) * smoothstep(0.0, 0.12, season.x - fract(each * 17.0) * 0.8) * 0.85);` : ''}
        paint = mix(paint, vec3(0.86, 0.91, 0.97), season.z * smoothstep(0.25, 0.6, vRise) * 0.9);`}
        diffuseColor.rgb = paint * (1.0 - 0.3 * cloudShadow(vPlace));`)
      .replace('#include <opaque_fragment>', `
        outgoingLight = nightGrade(outgoingLight, vPlace) + diffuseColor.rgb * vec3(1.0, 0.6, 0.28) * torchLight(vPlace) * 1.1;
        outgoingLight = hazy(outgoingLight, vPlace);
        #include <opaque_fragment>`);
    if (kind === 'leafy') {
      shader.vertexShader = shader.vertexShader.replace('varying float vRise;', 'varying float vRise;\n        varying vec3 instanceRoot;')
        .replace('#include <project_vertex>', 'instanceRoot = floor(instanceMatrix[3].xyz * 9000.0);\n        #include <project_vertex>');
      shader.fragmentShader = shader.fragmentShader.replace('varying float vRise;', 'varying float vRise;\n        varying vec3 instanceRoot;');
    }
  };
  material.customProgramCacheKey = () => `world-${kind}`;
  return material;
}

/* ---------- 만들기 ---------- */

// 땅 삼각형 목록: 세 꼭짓점과 가운데의 위도·경도
function readLand(direction, spotOf) {
  const spots = readNumbers(EARTH.spots, Int16Array);
  const faces = readNumbers(EARTH.faces, Uint16Array);
  const points = Array.from({ length: spots.length / 2 }, (_, i) => direction(spots[i * 2] / 150, spots[i * 2 + 1] / 150));
  const land = [];
  for (let i = 0; i < faces.length; i += 3) {
    const corners = [faces[i], faces[i + 1], faces[i + 2]];
    const middle = corners.reduce((sum, k) => sum.add(points[k]), points[0].clone().set(0, 0, 0)).normalize();
    land.push({ corners, middle, ...spotOf(middle) });
  }
  return { points, land };
}

function buildLand(THREE, { points, land }, radius) {
  const { land: high, sea } = EARTH_LOOK;
  const positions = [];
  const colors = [];
  const tint = new THREE.Color();
  const put = (corners, color) => corners.forEach((p) => {
    positions.push(p.x, p.y, p.z);
    colors.push(color.r, color.g, color.b);
  });
  // 안쪽 꼭짓점은 높이를 조금씩 다르게 해서 각진 면이 보이게 한다. 해안은 가지런히 둔다.
  const edges = new Map();
  land.forEach(({ corners: [a, b, c] }) => [[a, b], [b, c], [c, a]].forEach(([p, q]) => {
    const key = p < q ? `${p},${q}` : `${q},${p}`;
    edges.set(key, edges.has(key) ? null : [p, q]);
  }));
  const coast = [...edges.values()].filter(Boolean);
  const onCoast = new Set(coast.flat());
  const tops = points.map((p, i) => p.clone().multiplyScalar(radius + high + (onCoast.has(i) ? 0 : (scatter(i) - 0.3) * EARTH_LOOK.bumpy)));
  land.forEach(({ corners, lat, lon }, i) => {
    tint.set(biomeAt(lat, lon).color).offsetHSL(0, 0, (scatter(i + 0.5) - 0.5) * 0.05);
    put(corners.map((k) => tops[k]), tint);
  });
  // 해안 절벽: 위는 모래, 아래는 바닷속까지
  const deep = points.map((p) => p.clone().multiplyScalar(radius - sea - 0.003));
  coast.forEach(([a, b]) => {
    tint.set(points[a].y < -0.86 || points[a].y > 0.95 ? '#cfdde3' : '#e8d3a0');
    put([tops[b], tops[a], deep[a]], tint);
    put([tops[b], deep[a], deep[b]], tint);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return { geometry, tops };
}

// 땅의 높이를 알려주는 지도. 삼각형을 공간 칸마다 나눠 담아두고, 그 칸에 있는 것만 살펴본다.
function buildAtlas({ land }, tops) {
  const cells = new Map();
  const wide = 1 / 14;
  const keyOf = (x, y, z) => (Math.floor(x / wide) + 40) * 10000 + (Math.floor(y / wide) + 40) * 100 + Math.floor(z / wide) + 40;
  const matrix = new THREE.Matrix3();
  const [low, high] = [new THREE.Vector3(), new THREE.Vector3()];
  land.forEach(({ corners }) => {
    const [a, b, c] = corners.map((k) => tops[k]);
    const inverse = matrix.set(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z).invert().elements.slice();
    low.set(Infinity, Infinity, Infinity);
    high.set(-Infinity, -Infinity, -Infinity);
    [a, b, c].forEach((p) => {
      const q = p.clone().normalize();
      low.min(q);
      high.max(q);
    });
    // 지구가 둥글어서 삼각형 가운데가 꼭짓점들보다 불룩하다. 그만큼 넉넉하게 담는다.
    const spare = low.distanceTo(high) ** 2 / 6 + 0.001;
    const steps = ['x', 'y', 'z'].map((axis) => [Math.floor((low[axis] - spare) / wide), Math.floor((high[axis] + spare) / wide)]);
    for (let x = steps[0][0]; x <= steps[0][1]; x += 1) {
      for (let y = steps[1][0]; y <= steps[1][1]; y += 1) {
        for (let z = steps[2][0]; z <= steps[2][1]; z += 1) {
          const key = (x + 40) * 10000 + (y + 40) * 100 + z + 40;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(inverse);
        }
      }
    }
  });
  // 그 방향의 땅이 지구 중심에서 얼마나 떨어져 있는지. 바다면 0
  return ({ x, y, z }) => {
    const list = cells.get(keyOf(x, y, z));
    if (!list) return 0;
    for (let i = 0; i < list.length; i += 1) {
      const e = list[i];
      const u = e[0] * x + e[3] * y + e[6] * z;
      const v = e[1] * x + e[4] * y + e[7] * z;
      const w = e[2] * x + e[5] * y + e[8] * z;
      if (u >= -1e-7 && v >= -1e-7 && w >= -1e-7) return 1 / (u + v + w);
    }
    return 0;
  };
}

// 돌려주는 것: { map: 땅 삼각형, heightAt(방향), clouds, stars }
function buildEarth({ scene, radius, uniforms }) {
  const map = readLand(direction, spotOf);
  const clouds = buildClouds(THREE, { scene, radius, uniforms, light: LIGHT_CHUNK, direction });
  const coast = new THREE.TextureLoader().load(EARTH.coast);
  coast.wrapS = THREE.RepeatWrapping;
  coast.generateMipmaps = false;
  coast.minFilter = THREE.LinearFilter;
  Object.assign(uniforms, { uCoast: { value: coast }, uWave: { value: EARTH_LOOK.wave }, uClouds: { value: clouds.spots } });

  const sea = new THREE.Mesh(new THREE.IcosahedronGeometry(radius - EARTH_LOOK.sea, 72), new THREE.ShaderMaterial({
    uniforms, vertexShader: SEA_VERTEX, fragmentShader: seaFragment(LIGHT_CHUNK),
  }));
  const { geometry, tops } = buildLand(THREE, map, radius);
  const ground = new THREE.Mesh(geometry, shadeWorld(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), uniforms, 'ground'));
  ground.receiveShadow = true;
  scene.add(sea, ground);

  const spots = [];
  for (let i = 0; i < 420; i += 1) {
    const y = scatter(i) * 2 - 1;
    const angle = scatter(i + 0.5) * Math.PI * 2;
    const wide = Math.sqrt(1 - y * y);
    spots.push(Math.cos(angle) * wide * 6, y * 6, Math.sin(angle) * wide * 6);
  }
  const sky = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  const stars = new THREE.Points(sky, new THREE.PointsMaterial({ color: 0xcfdcff, size: 0.02, transparent: true, opacity: 0.75 }));
  scene.add(stars);
  return { map, heightAt: buildAtlas(map, tops), clouds, stars };
}
