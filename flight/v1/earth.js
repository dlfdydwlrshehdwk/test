// 장난감 지구: 각진 땅, 출렁이는 바다, 나무와 산, 별. 땅 모양은 earth-data.js, 구름은 clouds.js에 있다.

// 여기 숫자를 바꾸면 느낌이 달라진다. 길이는 지구 반지름(약 0.46)과 같은 단위
const EARTH_LOOK = {
  land: 0.0025, // 바다 위로 땅이 솟은 높이
  sea: 0.0012, // 바다 표면이 기준보다 낮은 정도
  wave: 0.0008, // 물결 높이
  waveSpeed: 1, // 물결과 거품이 움직이는 빠르기
  tree: 0.0085, // 나무 키
  mountain: 0.0135, // 산 높이
  trees: 1, // 나무가 많은 정도
  wildTrees: 1.1, // 자연 시대에 더 자라는 나무. 1이면 두 배가 된다.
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
  [0.6, [-37, 147.5], [-24, 148.5]], [0.7, [-44, 169.5]], [0.85, [62, 135], [67, 143]], [0.8, [36.3, 138]], [0.7, [57, 160]],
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

const seaFragment = (light, plane) => `
  uniform sampler2D uCoast;
  uniform float uTime;
  varying vec3 vWorld;
  varying float vCrest;
  ${light}
  ${plane}
  ${CLOUD_CHUNK}
  ${NIGHT_CHUNK}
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
    color *= 1.0 - planeShadow(vWorld) * 0.6;
    color = nightScreen(color, vWorld);
    color += vec3(1.0, 0.94, 0.82) * landingLight(vWorld) * 0.25;
    gl_FragColor = vec4(color, 1.0);
  }`;

// 땅과 나무·산에 비행기 그림자, 구름 그림자를 얹는다. 나무와 산은 그 자리에 나라 모형이 솟거나 비행기가 낮게 지나가면 땅으로 들어간다.
function shadeLand(THREE, material, uniforms, planeChunk, places, standing) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPlace;
        ${standing ? `attribute vec3 aUnder; // 여기를 덮는 나라 번호 둘(없으면 -1), 자연 시대에만 있는 나무면 1
        uniform float uWild;
        uniform float uGrown[${places}];
        uniform float uNear, uPlaneLow, uSmall;
        uniform vec3 uGround;` : ''}`)
      .replace('#include <begin_vertex>', standing ? `
        float hidden = aUnder.z * (1.0 - uWild);
        for (int i = 0; i < ${places}; i++) {
          if (abs(aUnder.x - float(i)) < 0.5 || abs(aUnder.y - float(i)) < 0.5) hidden = max(hidden, uGrown[i]);
        }
        vec3 rootAt = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        hidden = max(hidden, uPlaneLow * (1.0 - smoothstep(0.012, 0.03, distance(rootAt, uGround))));
        vec3 transformed = position * (1.0 - hidden) * (1.0 - uNear * uSmall);
        vPlace = (instanceMatrix * vec4(transformed, 1.0)).xyz;` : `
        vec3 transformed = position;
        vPlace = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPlace;
        ${planeChunk}
        ${CLOUD_CHUNK}
        ${NIGHT_CHUNK}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= (1.0 - planeShadow(vPlace) * 0.8) * (1.0 - 0.35 * cloudShadow(vPlace));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.94, 0.82) * landingLight(vPlace) * 0.8;`)
      .replace('#include <opaque_fragment>', `
        outgoingLight = nightGrade(outgoingLight, vPlace) + diffuseColor.rgb * vec3(1.0, 0.86, 0.62) * landingLight(vPlace) * nightAt(vPlace);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `earth-${standing}`;
  return material;
}

/* ---------- 만들기 ---------- */

const readNumbers = (text, Type) => new Type(Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0)).buffer);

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

// lands에 있는 나라는 그 나라 색으로 칠하고, 건물이 바로 서도록 땅을 고르게 편다.
function buildLand(THREE, { points, land }, radius, spotOf, lands) {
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
  const countryAt = (up, { lat, lon }) => lands.find((country) => country.up.dot(up) > country.edge && country.covers(lat, lon));
  const tops = points.map((p, i) => p.clone().multiplyScalar(radius + high + (onCoast.has(i) || countryAt(p, spotOf(p)) ? 0 : (scatter(i) - 1) * 0.0016)));
  land.forEach(({ corners, middle, lat, lon }, i) => {
    const country = countryAt(middle, { lat, lon });
    tint.set(country ? country.color(lat, lon) : biomeAt(lat, lon).color).offsetHSL(0, 0, (scatter(i + 0.5) - 0.5) * 0.05);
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
  return geometry;
}

// 나무와 산. 키 1, 바닥이 원점
function propModels(THREE, mergeGeometries) {
  const model = (make) => {
    const kit = landmarkKit(THREE);
    make(kit);
    return mergeGeometries(kit.parts);
  };
  const pine = (colors) => model((kit) => {
    kit.tube(0.06, 0.08, 0.25, 0, 0, 0, '#75543a', 5);
    kit.tube(0.001, 0.34, 0.55, 0, 0.18, 0, colors[0], 6);
    kit.tube(0.001, 0.25, 0.5, 0, 0.5, 0, colors[1], 6);
  });
  return {
    pine: pine(['#356b4a', '#43805a']),
    snowy: pine(['#4c7a66', '#eef3f5']),
    round: model((kit) => {
      kit.tube(0.06, 0.09, 0.4, 0, 0, 0, '#75543a', 5);
      kit.ball(0.34, 0, 0.64, 0, '#4f8f46', 7);
      kit.ball(0.22, 0.2, 0.5, 0.1, '#5fa050', 6);
    }),
    palm: model((kit) => {
      kit.tube(0.05, 0.08, 0.7, 0, 0, 0, '#9b7650', 5);
      for (let i = 0; i < 5; i += 1) {
        const [x, z] = [Math.cos(i * 1.257), Math.sin(i * 1.257)];
        kit.beam([0, 0.72, 0], [x * 0.4, 0.62, z * 0.4], 0.1, i % 2 ? '#4f9450' : '#418246');
      }
    }),
    mountain: model((kit) => {
      kit.tube(0.36, 0.85, 0.52, 0, 0, 0, '#93897a', 6);
      kit.tube(0.001, 0.36, 0.42, 0, 0.52, 0, '#f3f6f8', 6);
      kit.tube(0.001, 0.5, 0.55, 0.55, 0, 0.3, '#a1967f', 5);
    }),
  };
}

// 나무와 산이 설 자리
function plantProps(THREE, { land, points }, direction, spotOf) {
  const spots = { pine: [], snowy: [], round: [], palm: [], mountain: [] };
  RANGES.forEach(([size, ...line], r) => {
    line.forEach((to, i) => {
      const from = line[Math.max(i - 1, 0)];
      const steps = i ? Math.ceil(Math.hypot(to[0] - from[0], (to[1] - from[1]) * Math.cos((to[0] * Math.PI) / 180)) / 2.1) : 1;
      for (let k = 1; k <= steps; k += 1) {
        const seed = r * 100 + i * 20 + k;
        const at = [0, 1].map((n) => from[n] + ((to[n] - from[n]) * k) / steps + (scatter(seed + n * 0.5) - 0.5) * 1.3);
        spots.mountain.push({ up: direction(...at), size: size * (0.75 + 0.5 * scatter(seed + 0.3)) * EARTH_LOOK.mountain });
      }
    });
  });
  const side = new THREE.Vector3();
  const other = new THREE.Vector3();
  land.forEach(({ corners, lat, lon }, i) => {
    const { tree, many } = biomeAt(lat, lon);
    if (!tree) return;
    const [a, b, c] = corners.map((k) => points[k]);
    const area = side.subVectors(b, a).cross(other.subVectors(c, a)).length() / 2;
    const count = Math.floor(area * 1100 * many * EARTH_LOOK.trees * (1 + EARTH_LOOK.wildTrees) + scatter(i + 0.2));
    for (let k = 0; k < count; k += 1) {
      const seed = i * 7 + k * 1.37;
      const [u, v] = [Math.sqrt(scatter(seed)), scatter(seed + 0.4)];
      const up = a.clone().multiplyScalar(1 - u).addScaledVector(b, u * (1 - v)).addScaledVector(c, u * v).normalize();
      if (spots.mountain.some((peak) => peak.up.distanceTo(up) < 0.028)) continue;
      const kind = tree === 'mixed' ? ['round', 'pine'][Math.floor(scatter(seed + 0.7) * 2)] : tree;
      const wild = scatter(seed + 0.25) * (1 + EARTH_LOOK.wildTrees) > 1;
      spots[kind].push({ up, wild, size: (0.75 + 0.5 * scatter(seed + 0.9)) * EARTH_LOOK.tree });
    }
  });
  Object.values(spots).flat().forEach((spot) => Object.assign(spot, spotOf(spot.up)));
  return spots;
}

// lands: 나라 모형들의 [{ up, edge, covers(위도, 경도), color(위도, 경도) }]. 돌려주는 것: { grown: 나라마다 솟은 정도, clouds }
function buildEarth(THREE, { scene, mergeGeometries, radius, uniforms, light, planeChunk, direction, lands }) {
  const { radToDeg } = THREE.MathUtils;
  const spotOf = (up) => ({ lat: radToDeg(Math.asin(up.y)), lon: ((radToDeg(Math.atan2(up.z, -up.x)) + 360) % 360) - 180 });
  const map = readLand(direction, spotOf);
  const grown = lands.map(() => 0);
  const clouds = buildClouds(THREE, { scene, radius, uniforms, light, direction });
  const coast = new THREE.TextureLoader().load(EARTH.coast);
  coast.wrapS = THREE.RepeatWrapping;
  coast.generateMipmaps = false;
  coast.minFilter = THREE.LinearFilter;
  Object.assign(uniforms, { uCoast: { value: coast }, uWave: { value: EARTH_LOOK.wave }, uGrown: { value: grown }, uClouds: { value: clouds.spots }, uPlaneLow: { value: 0 }, uWild: { value: 0 }, uSmall: { value: 0.45 } });

  const sea = new THREE.Mesh(new THREE.IcosahedronGeometry(radius - EARTH_LOOK.sea, 56), new THREE.ShaderMaterial({
    uniforms, vertexShader: SEA_VERTEX, fragmentShader: seaFragment(light, planeChunk),
  }));
  const paint = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const ground = new THREE.Mesh(buildLand(THREE, map, radius, spotOf, lands), shadeLand(THREE, paint(), uniforms, planeChunk, lands.length, false));
  scene.add(sea, ground);

  const pose = new THREE.Object3D();
  const skyward = new THREE.Vector3(0, 1, 0);
  const models = propModels(THREE, mergeGeometries);
  const propPaint = shadeLand(THREE, paint(), uniforms, planeChunk, lands.length, true);
  Object.entries(plantProps(THREE, map, direction, spotOf)).forEach(([kind, spots]) => {
    const props = new THREE.InstancedMesh(models[kind], propPaint, spots.length);
    const under = new Float32Array(spots.length * 3).fill(-1);
    spots.forEach(({ up, size, lat, lon, wild }, i) => {
      pose.position.copy(up).multiplyScalar(radius + EARTH_LOOK.land - 0.0006);
      pose.quaternion.setFromUnitVectors(skyward, up);
      pose.rotateY(scatter(i + 0.1) * 6.28);
      pose.scale.setScalar(size);
      pose.updateMatrix();
      props.setMatrixAt(i, pose.matrix);
      const covering = lands.flatMap((country, n) => (country.up.dot(up) > country.edge && country.covers(lat, lon) ? [n] : []));
      under.set(covering.slice(0, 2), i * 3);
      under[i * 3 + 2] = wild ? 1 : 0;
    });
    props.geometry.setAttribute('aUnder', new THREE.InstancedBufferAttribute(under, 3));
    props.frustumCulled = false;
    scene.add(props);
  });

  // 별
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    const y = scatter(i) * 2 - 1;
    const angle = scatter(i + 0.5) * Math.PI * 2;
    const wide = Math.sqrt(1 - y * y);
    stars.push(Math.cos(angle) * wide * 6, y * 6, Math.sin(angle) * wide * 6);
  }
  const sky = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  scene.add(new THREE.Points(sky, new THREE.PointsMaterial({ color: 0xcfdcff, size: 0.02, transparent: true, opacity: 0.75 })));

  return { grown, clouds };
}
