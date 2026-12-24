// 뭉게구름. 큰 덩어리 위에 작은 덩어리를 잔뜩 얹고, 겉면을 하나로 녹여 붙인다(메타볼). 바닥은 평평하다.

const CLOUD_LOOK = {
  count: 18, // 구름 수
  shapes: 4, // 서로 다른 모양 수
  size: [0.085, 0.15], // 구름 너비. 지구 반지름이 약 0.46
  height: 0.045, // 땅에서 구름 바닥까지
  speed: 0.6, // 흐르는 속도 (초당 각도)
  melt: 0.016, // 덩어리끼리 녹아 붙는 정도. 0에 가까우면 공을 겹친 것처럼 골이 깊다.
};

// 구름 하나를 이루는 공들 [x, y, z, 반지름]. 너비가 약 1
function cloudPuffs(seed) {
  const pick = (n) => scatter(seed * 31.7 + n);
  const puffs = [];
  const heap = 6;
  for (let i = 0; i < heap; i += 1) {
    const x = (i / (heap - 1) - 0.5) * 0.66;
    const middle = 1 - (Math.abs(x + (pick(1) - 0.5) * 0.2) / 0.5) ** 1.6; // 가운데가 높다.
    const r = 0.1 + 0.09 * middle + 0.03 * pick(i + 10);
    puffs.push([x, r * 0.55 + 0.1 * middle * pick(i + 20), (pick(i + 30) - 0.5) * 0.2, r]);
    puffs.push([x + (pick(i + 40) - 0.5) * 0.1, r * 0.35, (i % 2 ? 1 : -1) * (0.09 + 0.08 * middle), r * 0.8]);
  }
  // 가장 높이 솟은 탑
  puffs.push([(pick(2) - 0.5) * 0.2, 0.27, 0, 0.15], [(pick(3) - 0.5) * 0.36, 0.21, 0.04, 0.12]);
  // 큰 덩어리 겉에 몽글몽글한 작은 덩어리
  const bumps = puffs.flatMap(([x, y, z, r], n) => Array.from({ length: 11 }, (_, k) => {
    // 공 겉면에 고르게 퍼진 자리
    const up = Math.min((k + 0.3 + 0.6 * pick(n * 11 + k + 200)) / 11, 1);
    const turn = k * 2.4 + pick(n + 50) * 6.28;
    const flat = Math.sqrt(1 - up * up);
    return [x + Math.cos(turn) * flat * r * 0.8, y + up * r * 0.8, z + Math.sin(turn) * flat * r * 0.8, r * (0.36 + 0.16 * pick(n * 11 + k + 400))];
  }));
  // 옆에 떨어진 조각구름
  const side = pick(4) > 0.5 ? 1 : -1;
  const crumbs = [[side * 0.62, 0.045, 0.1, 0.055], [side * 0.68, 0.035, 0.08, 0.04], [side * 0.61, 0.035, 0.15, 0.042]];
  return [...puffs, ...bumps, ...crumbs];
}

// 겉면까지의 거리(안쪽은 음수). 가까운 덩어리끼리는 부드럽게 이어진다.
function cloudDistance(puffs, x, y, z) {
  const { melt } = CLOUD_LOOK;
  let d = 1;
  for (let i = 0; i < puffs.length; i += 1) {
    const [a, b, c, r] = puffs[i];
    const next = Math.sqrt((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) - r;
    if (next < d + melt) {
      const k = Math.max(melt - Math.abs(d - next), 0) / melt;
      d = Math.min(d, next) - k * k * melt * 0.25;
    }
  }
  // 평평한 바닥
  const floor = -y;
  const k = Math.max(0.05 - Math.abs(d - floor), 0) / 0.05;
  return Math.max(d, floor) + k * k * 0.0125;
}

// 거리 값이 0인 겉면을 칸마다 점 하나로 이어 붙인다(서피스 네트).
function cloudGeometry(THREE, seed) {
  const puffs = cloudPuffs(seed);
  const cell = 0.02;
  const low = [-0.76, -0.06, -0.4];
  const many = [77, 31, 41];
  const [nx, ny, nz] = many;
  const at = (i, j, k) => i + nx * (j + ny * k);
  // 칸마다 가까이 있는 덩어리만 골라 계산한다.
  const reach = 0.08;
  const nearby = Array.from({ length: nx * ny * nz }, () => null);
  puffs.forEach((puff) => {
    const r = puff[3] + reach;
    const [from, to] = [-r, r].map((far) => low.map((v, m) => Math.min(Math.max(Math.round((puff[m] + far - v) / cell), 0), many[m] - 1)));
    for (let k = from[2]; k <= to[2]; k += 1) {
      for (let j = from[1]; j <= to[1]; j += 1) {
        for (let i = from[0]; i <= to[0]; i += 1) (nearby[at(i, j, k)] ||= []).push(puff);
      }
    }
  });
  const values = Float32Array.from(nearby, (list, n) => {
    if (!list) return 1;
    return cloudDistance(list, low[0] + (n % nx) * cell, low[1] + (Math.floor(n / nx) % ny) * cell, low[2] + Math.floor(n / nx / ny) * cell);
  });
  const positions = [];
  const normals = [];
  const shades = [];
  const pointOf = new Int32Array(values.length).fill(-1);
  const corners = Array.from({ length: 8 }, (_, n) => [n & 1, (n >> 1) & 1, n >> 2]);
  const normal = new THREE.Vector3();
  for (let k = 0; k < nz - 1; k += 1) {
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        const near = corners.map(([a, b, c]) => values[at(i + a, j + b, k + c)]);
        if (near.every((v) => v > 0) || near.every((v) => v <= 0)) continue;
        const sum = [0, 0, 0];
        let hits = 0;
        corners.forEach((from, n) => [1, 2, 4].forEach((bit, axis) => {
          if (n & bit || near[n] > 0 === near[n | bit] > 0) return;
          const cut = near[n] / (near[n] - near[n | bit]);
          from.forEach((v, m) => { sum[m] += v + (m === axis ? cut : 0); });
          hits += 1;
        }));
        const p = [i, j, k].map((v, m) => low[m] + (v + sum[m] / hits) * cell);
        const e = 0.012;
        const around = nearby[at(i, j, k)] || puffs;
        const slope = [0, 1, 2].map((m) => {
          const [a, b] = [[...p], [...p]];
          a[m] += e;
          b[m] -= e;
          return cloudDistance(around, ...a) - cloudDistance(around, ...b);
        });
        normal.set(...slope).normalize();
        pointOf[at(i, j, k)] = positions.length / 3;
        positions.push(...p);
        normals.push(normal.x, normal.y, normal.z);
        // 덩어리 사이의 골은 어둡게
        const open = cloudDistance(around, p[0] + normal.x * 0.05, p[1] + normal.y * 0.05, p[2] + normal.z * 0.05) / 0.05;
        shades.push(Math.min(Math.max(open, 0), 1));
      }
    }
  }
  const faces = [];
  const steps = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k += 1) {
    for (let j = 1; j < ny - 1; j += 1) {
      for (let i = 1; i < nx - 1; i += 1) {
        const n = at(i, j, k);
        steps.forEach((step, axis) => {
          const inside = values[n] <= 0;
          if (inside === values[n + step] <= 0) return;
          const [u, v] = [steps[(axis + 1) % 3], steps[(axis + 2) % 3]];
          const [a, b, c, d] = [n - u - v, n - v, n, n - u].map((m) => pointOf[m]);
          faces.push(...(inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
        });
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aOpen', new THREE.Float32BufferAttribute(shades, 1));
  geometry.setIndex(faces);
  return geometry;
}

const CLOUD_VERTEX = `
  attribute float aOpen;
  uniform float uTime;
  varying vec3 vNormalOut, vUpward, vWorld;
  varying float vOpen;
  void main() {
    // 천천히 부풀었다 가라앉는다.
    vec3 seed = instanceMatrix[3].xyz * 40.0;
    float puff = sin(dot(position, vec3(11.0, 9.0, 13.0)) + uTime * 0.7 + seed.x) * 0.5 + sin(dot(position, vec3(-17.0, 6.0, 8.0)) + uTime * 0.5 + seed.y) * 0.5;
    vec3 place = position + normal * puff * 0.012 * smoothstep(0.0, 0.08, position.y);
    vNormalOut = mat3(instanceMatrix) * normal;
    vUpward = mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0);
    vOpen = aOpen;
    vWorld = (instanceMatrix * vec4(place, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`;

const cloudFragment = (light) => `
  varying vec3 vNormalOut, vUpward, vWorld;
  varying float vOpen;
  ${light}
  ${NIGHT_CHUNK}
  void main() {
    vec3 n = normalize(vNormalOut);
    float toLight = dot(n, lightDirection()) * 0.5 + 0.5;
    float toSky = dot(n, normalize(vUpward));
    float lit = smoothstep(0.3, 0.88, toLight * 0.75 + toSky * 0.16 + 0.1);
    vec3 color = mix(vec3(0.60, 0.70, 0.87), vec3(1.0, 0.995, 0.98), lit);
    color *= mix(vec3(0.66, 0.76, 0.91), vec3(1.0), smoothstep(0.15, 0.95, vOpen));
    color *= mix(vec3(0.80, 0.86, 0.95), vec3(1.0), smoothstep(-0.7, 0.1, toSky)); // 바닥은 그늘
    gl_FragColor = vec4(nightScreen(color, vWorld), 1.0);
  }`;

// 돌려주는 것: { spots: 그림자를 드리울 자리들(xyz 방향, w 크기), update(초, 비켜줄 자리들, 보이는 정도 0~1) }
function buildClouds(THREE, { scene, radius, uniforms, light, direction }) {
  const { count, shapes, size: [least, most], height, speed } = CLOUD_LOOK;
  const spots = Array.from({ length: count }, () => new THREE.Vector4(0, 1, 0, 0));
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: CLOUD_VERTEX, fragmentShader: cloudFragment(light) });
  const meshes = Array.from({ length: shapes }, (_, i) => {
    const mesh = new THREE.InstancedMesh(cloudGeometry(THREE, i + 1), material, Math.ceil(count / shapes));
    mesh.frustumCulled = false;
    mesh.count = Array.from({ length: count }, (__, n) => n % shapes).filter((n) => n === i).length;
    scene.add(mesh);
    return mesh;
  });
  // 위도별로 흩어놓고, 저마다 다른 속도로 서쪽에서 동쪽으로 흐른다.
  const drifts = spots.map((_, i) => ({
    lat: (Math.asin(((i + 0.5) / count) * 1.7 - 0.85) * 180) / Math.PI, lon: i * 137.5,
    pace: speed * (0.7 + 0.6 * scatter(i)), size: least + (most - least) * scatter(i + 0.5) ** 1.5, tilt: (scatter(i + 0.2) - 0.5) * 0.7,
  }));
  const pose = new THREE.Object3D();
  const turn = new THREE.Matrix4();
  const side = new THREE.Vector3();
  return {
    spots,
    // clearings: 구름이 가리면 안 되는 자리 [{ up, wide: 비켜줄 넓이 }]
    update(seconds, clearings, shown) {
      meshes.forEach((mesh) => { mesh.visible = shown > 0; });
      drifts.forEach(({ lat, lon, pace, size, tilt }, i) => {
        const up = direction(lat, lon + seconds * pace);
        const open = clearings.reduce((small, { up: at, wide }) => Math.min(small, THREE.MathUtils.smoothstep(at.distanceTo(up), wide, wide + 0.14)), shown);
        // 길쭉한 쪽이 동서로 눕게
        const east = direction(0, lon + seconds * pace + 90);
        pose.position.copy(up).multiplyScalar(radius + height);
        pose.quaternion.setFromRotationMatrix(turn.makeBasis(east, up, side.crossVectors(east, up)));
        pose.rotateY(tilt);
        pose.scale.setScalar(Math.max(size * open, 0.00001));
        pose.updateMatrix();
        meshes[i % shapes].setMatrixAt(Math.floor(i / shapes), pose.matrix);
        spots[i].set(up.x, up.y, up.z, Math.max(((size * open) / radius) * 0.42, 0.00001));
      });
      meshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
    },
  };
}
