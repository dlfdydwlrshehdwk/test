// 땅 위에 자라는 것: 나무, 바위, 옹달샘, 산. 멀리서 보이는 나무와 캐릭터가 베는 나무가 같은 나무라서, 베면 지구에서 사라진다.

// 여기 숫자를 바꾸면 느낌이 달라진다.
const NATURE_LOOK = {
  tree: 2.15 * BODY, // 나무 키
  rock: 0.9 * BODY, // 바위 크기
  spring: 1.1 * BODY, // 옹달샘 크기
  mountain: 0.0085, // 산 높이. 산은 땅의 일부라 사람 키를 따라가지 않는다.
  // 사람 키를 한 변으로 하는 네모 땅 하나에 몇 개씩 있는지
  trees: 0.075 / BODY ** 2,
  rocks: 0.0045 / BODY ** 2,
  springs: 0.00014 / BODY ** 2,
  chunks: 600, // 지구를 몇 조각으로 나눠 그릴지. 안 보이는 조각은 그리지 않는다.
  detail: 130 * BODY, // 이보다 멀리 있는 조각은 간단한 모형으로 그린다.
  dots: 0.24, // 이보다 높이 올라가면 나무를 몇 그루씩 뭉쳐 큰 나무 하나로 그린다.
  clump: 0.4, // 뭉쳤을 때 남기는 나무의 비율
};

// 모으는 것마다: 무엇이 나오는지, 몇 번 휘둘러야 하는지, 몇 개가 나오는지
const GATHER = {
  tree: { item: 'wood', name: '나무', verb: '나무 베기', hits: 5, amount: [2, 3], pose: 'chop' },
  rock: { item: 'stone', name: '돌', verb: '돌 캐기', hits: 6, amount: [2, 3], pose: 'dig' },
  spring: { item: 'water', name: '물', verb: '물 뜨기', hits: 2, amount: [1, 1], pose: 'scoop', endless: true },
};
const TREE_KINDS = ['pine', 'snowy', 'round', 'palm'];
const gatherOf = (node) => GATHER[TREE_KINDS.includes(node.kind) ? 'tree' : node.kind];

/* ---------- 모형. 키 1, 바닥이 원점 ---------- */

function natureModels(mergeGeometries) {
  const model = (make) => {
    const kit = landmarkKit(THREE);
    make(kit);
    return mergeGeometries(kit.parts);
  };
  // 울퉁불퉁한 덩어리
  const lump = (kit, r, x, y, z, color, seed, squash = 1) => {
    const geometry = new THREE.IcosahedronGeometry(r, 1);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const [a, b, c] = [position.getX(i), position.getY(i), position.getZ(i)];
      const k = 0.86 + 0.28 * scatter(Math.round(a * 97 / r) + Math.round(b * 57 / r) * 3 + Math.round(c * 31 / r) * 7 + seed);
      position.setXYZ(i, a * k, b * k * squash, c * k);
    }
    geometry.deleteAttribute('normal');
    geometry.computeVertexNormals();
    kit.add(geometry, color, x, y, z);
  };
  const pine = (colors) => model((kit) => {
    kit.tube(0.05, 0.08, 0.3, 0, 0, 0, '#75543a', 6);
    [[0.32, 0.42, 0.2, 0], [0.26, 0.38, 0.42, 1], [0.18, 0.36, 0.64, 2]].forEach(([r, h, y, i]) => kit.tube(0.001, r, h, 0, y, 0, colors[i], 7, i * 0.5));
  });
  return {
    pine: pine(['#2f6444', '#3a7450', '#46855c']),
    snowy: pine(['#4c7a66', '#7fa396', '#eef3f5']),
    round: model((kit) => {
      kit.tube(0.05, 0.085, 0.42, 0, 0, 0, '#75543a', 6);
      kit.beam([0, 0.3, 0], [0.16, 0.5, 0.06], 0.045, '#75543a');
      lump(kit, 0.29, 0, 0.68, 0, '#4f8f46', 1);
      lump(kit, 0.2, 0.2, 0.55, 0.08, '#5fa050', 2);
      lump(kit, 0.18, -0.18, 0.58, -0.08, '#468540', 3);
    }),
    palm: model((kit) => {
      kit.beam([0, 0, 0], [0.05, 0.4, 0], 0.08, '#9b7650');
      kit.beam([0.05, 0.4, 0], [0.14, 0.76, 0], 0.065, '#a98458');
      for (let i = 0; i < 6; i += 1) {
        const [x, z] = [Math.cos(i * 1.047), Math.sin(i * 1.047)];
        kit.beam([0.14, 0.77, 0], [0.14 + x * 0.24, 0.84, z * 0.24], 0.07, i % 2 ? '#4f9450' : '#418246');
        kit.beam([0.14 + x * 0.23, 0.845, z * 0.23], [0.14 + x * 0.42, 0.68, z * 0.42], 0.05, i % 2 ? '#4f9450' : '#418246');
      }
    }),
    rock: model((kit) => {
      lump(kit, 0.55, 0, 0.3, 0, '#9a9a98', 5, 0.85);
      lump(kit, 0.32, 0.5, 0.15, 0.2, '#8a8b8c', 8, 0.8);
      lump(kit, 0.22, -0.42, 0.1, 0.34, '#adaca7', 11, 0.8);
    }),
    spring: model((kit) => {
      kit.tube(0.62, 0.62, 0.05, 0, 0, 0, '#4fb4d8', 14);
      kit.tube(0.4, 0.4, 0.054, 0.05, 0, 0.03, '#7fd0e8', 12);
      for (let i = 0; i < 9; i += 1) lump(kit, 0.17 + 0.05 * scatter(i), Math.cos(i * 0.698) * 0.7, 0.05, Math.sin(i * 0.698) * 0.7, i % 2 ? '#9a9a98' : '#87898b', i + 20, 0.75);
    }),
    mountain: model((kit) => {
      kit.tube(0.36, 0.85, 0.52, 0, 0, 0, '#93897a', 7);
      kit.tube(0.001, 0.36, 0.42, 0, 0.52, 0, '#f3f6f8', 7);
      kit.tube(0.001, 0.5, 0.55, 0.55, 0, 0.3, '#a1967f', 6);
      kit.tube(0.001, 0.42, 0.4, -0.5, 0, 0.35, '#8a806f', 6);
    }),
    stump: model((kit) => {
      kit.tube(0.075, 0.1, 0.13, 0, 0, 0, '#6b4c34', 7);
      kit.tube(0.066, 0.066, 0.006, 0, 0.128, 0, '#e0bd86', 7);
    }),
  };
}

// 멀리서 쓰는 간단한 모형
function farModels(mergeGeometries) {
  const model = (make) => {
    const kit = landmarkKit(THREE);
    make(kit);
    return mergeGeometries(kit.parts);
  };
  return {
    pine: model((kit) => kit.tube(0.001, 0.3, 0.86, 0, 0.14, 0, '#3a7450', 5)),
    snowy: model((kit) => {
      kit.tube(0.14, 0.3, 0.5, 0, 0.14, 0, '#5f8a78', 5);
      kit.tube(0.001, 0.16, 0.38, 0, 0.62, 0, '#eef3f5', 5);
    }),
    round: model((kit) => {
      kit.tube(0.06, 0.08, 0.4, 0, 0, 0, '#75543a', 3);
      kit.add(new THREE.IcosahedronGeometry(0.34, 0), '#4f8f46', 0, 0.64, 0);
    }),
    rock: model((kit) => kit.add(new THREE.OctahedronGeometry(0.62, 0), '#98989a', 0, 0.2, 0)),
    spring: model((kit) => kit.tube(0.7, 0.8, 0.08, 0, 0, 0, '#5fbcdc', 6)),
  };
}

// 지구 전체를 볼 때 여러 그루를 대신하는 큰 나무
function dotModels(mergeGeometries) {
  const model = (color, wide, high) => {
    const kit = landmarkKit(THREE);
    kit.tube(0.001, wide, high, 0, 0, 0, color, 4);
    return mergeGeometries(kit.parts);
  };
  return { pine: model('#35704a', 0.62, 1.9), snowy: model('#a9c2b8', 0.62, 1.9), round: model('#4b8a43', 0.8, 1.5), palm: model('#478c4b', 0.8, 1.3) };
}

/* ---------- 심을 자리 ---------- */

// 바다로 막힌 나라에서도 물을 뜰 수 있게 꼭 두는 옹달샘
const FIRST_SPRINGS = [[36.1, 127.3], [37.3, 127.2], [35.1, 135.9], [36.6, 140], [33.8, 113.2]];

// 가까이 있는 것을 빨리 찾는 칸
function buildBuckets(wide) {
  const cells = new Map();
  const giants = []; // 산은 칸보다 커서 따로 두고 언제나 살핀다.
  const index = (v) => Math.floor(v / wide) + 512;
  const keyOf = (a, b, c) => (a * 1024 + b) * 1024 + c;
  return {
    cells,
    giants,
    add(node) {
      if (node.kind === 'mountain') {
        giants.push(node);
        return;
      }
      const key = keyOf(index(node.up.x), index(node.up.y), index(node.up.z));
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(node);
    },
    // up에서 wide 안쪽에 있을 만한 것들
    each(up, visit) {
      giants.forEach(visit);
      const [x, y, z] = [index(up.x), index(up.y), index(up.z)];
      for (let a = x - 1; a <= x + 1; a += 1) for (let b = y - 1; b <= y + 1; b += 1) for (let c = z - 1; c <= z + 1; c += 1) cells.get(keyOf(a, b, c))?.forEach(visit);
    },
  };
}

// 숲이 우거진 곳과 트인 풀밭이 번갈아 나오게 하는 무늬. 0.15~1
function groveAt({ x, y, z }) {
  const k = RADIUS / (9 * BODY);
  const wave = Math.sin(x * k + 1.7 * Math.sin(y * k * 0.6)) + Math.sin(y * k * 0.9 + 1.3 * Math.sin(z * k * 0.7)) + Math.sin(z * k * 1.1 + 1.5 * Math.sin(x * k * 0.5));
  return 0.15 + 0.85 * ease(-0.7, 0.9, wave);
}

// 언제나 같은 순서로 만들어서, 번호만 저장해도 어느 나무를 벴는지 알 수 있다.
function plantNodes({ land, points }, radius) {
  const nodes = [];
  const buckets = buildBuckets(0.02);
  const room = { tree: 0.62 * NATURE_LOOK.tree, rock: 0.7 * NATURE_LOOK.tree, spring: 1.1 * NATURE_LOOK.tree };
  const put = (kind, up, size, wide) => {
    let free = true;
    buckets.each(up, (other) => { free &&= other.up.distanceTo(up) * radius > (wide + other.wide) / 2; });
    if (!free) return;
    const node = { id: nodes.length, kind, up, size, wide };
    nodes.push(node);
    buckets.add(node);
  };
  RANGES.forEach(([size, ...line], r) => line.forEach((to, i) => {
    const from = line[Math.max(i - 1, 0)];
    const steps = i ? Math.ceil(Math.hypot(to[0] - from[0], (to[1] - from[1]) * Math.cos((to[0] * Math.PI) / 180)) / 1.4) : 1;
    for (let k = 1; k <= steps; k += 1) {
      const seed = r * 100 + i * 20 + k;
      const at = [0, 1].map((n) => from[n] + ((to[n] - from[n]) * k) / steps + (scatter(seed + n * 0.5) - 0.5) * 1.3 * Math.min(size, 1));
      const high = size * (0.75 + 0.5 * scatter(seed + 0.3)) * NATURE_LOOK.mountain;
      const node = { id: nodes.length, kind: 'mountain', up: direction(...at), size: high, wide: high * 1.9 };
      nodes.push(node);
      buckets.add(node);
    }
  }));
  FIRST_SPRINGS.forEach((spot) => put('spring', direction(...spot), NATURE_LOOK.spring, room.spring));
  const [side, other] = [new THREE.Vector3(), new THREE.Vector3()];
  land.forEach(({ corners, lat, lon }, i) => {
    const { tree, many = 0, color } = biomeAt(lat, lon);
    const [a, b, c] = corners.map((k) => points[k]);
    const area = side.subVectors(b, a).cross(other.subVectors(c, a)).length() / 2;
    const sow = (much, salt, plant) => {
      const count = Math.floor(area * much + scatter(i + salt));
      for (let k = 0; k < count; k += 1) {
        const seed = i * 7 + k * 1.37 + salt;
        // 해안 절벽에 걸치지 않게 삼각형 가장자리는 조금 비운다.
        const [u, v] = [Math.sqrt(scatter(seed)) * 0.94, 0.04 + 0.92 * scatter(seed + 0.4)];
        plant(a.clone().multiplyScalar(1 - u).addScaledVector(b, u * (1 - v)).addScaledVector(c, u * v).normalize(), seed);
      }
    };
    const icy = color === SNOW;
    sow(icy ? 0 : NATURE_LOOK.springs, 0.31, (up) => put('spring', up, NATURE_LOOK.spring, room.spring));
    sow(NATURE_LOOK.rocks * (tree === 'palm' ? 1.4 : 1), 0.62, (up, seed) => put('rock', up, NATURE_LOOK.rock * (0.75 + 0.6 * scatter(seed + 0.9)), room.rock));
    if (tree) {
      sow(NATURE_LOOK.trees * Math.min(many, 0.55), 0.2, (up, seed) => {
        if (scatter(seed + 0.5) > groveAt(up)) return;
        const kind = tree === 'mixed' ? ['round', 'round', 'pine'][Math.floor(scatter(seed + 0.7) * 3)] : tree;
        const size = 0.75 + 0.5 * scatter(seed + 0.9);
        put(kind, up, size * NATURE_LOOK.tree, room.tree * size);
      });
    }
  });
  return { nodes, buckets };
}

/* ---------- 그리기 ---------- */

// 돌려주는 것: { nodes, near(자리, 거리) → 가까운 것들, remove(번호), show/hide, update }
function buildNature({ scene, mergeGeometries, radius, uniforms, map, heightAt }) {
  const models = natureModels(mergeGeometries);
  const simple = farModels(mergeGeometries);
  const dots = dotModels(mergeGeometries);
  const paints = Object.fromEntries(['leafy', 'green', 'stone'].map((kind) => [kind, shadeWorld(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), uniforms, kind)]));
  const paintOf = { round: paints.leafy, pine: paints.green, snowy: paints.green, palm: paints.green, stump: paints.stone, rock: paints.stone, spring: paints.stone, mountain: paints.stone };
  const { nodes, buckets } = plantNodes(map, radius);
  const skyward = new THREE.Vector3(0, 1, 0);
  const pose = new THREE.Object3D();
  const nothing = new THREE.Matrix4().makeScale(0, 0, 0);
  // shake: 기울어진 정도, way: 기우는 쪽
  const matrixOf = ({ id, up, size }, out, lean) => {
    pose.position.copy(up).multiplyScalar((heightAt(up) || radius) - size * 0.02);
    pose.quaternion.setFromUnitVectors(skyward, up);
    pose.rotateY(scatter(id + 0.1) * 6.28);
    if (lean) pose.quaternion.premultiply(lean);
    pose.scale.setScalar(size);
    pose.updateMatrix();
    return out.copy(pose.matrix);
  };

  // 가까운 것끼리 한 조각으로 묶는다.
  const hubs = Array.from({ length: NATURE_LOOK.chunks }, (_, i) => {
    const y = 1 - ((i + 0.5) / NATURE_LOOK.chunks) * 2;
    const wide = Math.sqrt(1 - y * y);
    return { up: new THREE.Vector3(Math.cos(i * 2.39996) * wide, y, Math.sin(i * 2.39996) * wide), lists: {}, meshes: [] };
  });
  const matrix = new THREE.Matrix4();
  const sortInto = (list) => {
    let best = null;
    let closest = -2;
    hubs.forEach((hub) => {
      const dot = hub.up.dot(list[0].up);
      if (dot > closest) [best, closest] = [hub, dot];
    });
    list.forEach((node) => (best.lists[node.kind] ||= []).push(node));
  };
  buckets.cells.forEach(sortInto);
  buckets.giants.forEach((node) => sortInto([node]));
  hubs.forEach((hub) => Object.entries(hub.lists).forEach(([kind, list]) => {
    list.sort((a, b) => scatter(a.id + 0.4) - scatter(b.id + 0.4)); // 앞에서부터 일부만 그려도 고루 남게 섞는다.
    const mesh = new THREE.InstancedMesh(models[kind], paintOf[kind], list.length);
    list.forEach((node, i) => {
      Object.assign(node, { mesh, slot: i });
      mesh.setMatrixAt(i, matrixOf(node, matrix));
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hub.meshes.push({ mesh, near: models[kind], far: simple[kind] || models[kind], dot: dots[kind], many: list.length, kind });
    scene.add(mesh);
  }));

  // 지금 손대고 있는 것은 따로 그려서 흔들고 쓰러뜨린다.
  const actors = Object.fromEntries([...TREE_KINDS, 'rock'].map((kind) => {
    const mesh = new THREE.InstancedMesh(models[kind], paintOf[kind], 1);
    Object.assign(mesh, { castShadow: true, frustumCulled: false, visible: false });
    scene.add(mesh);
    return [kind, mesh];
  }));
  const stumps = new THREE.InstancedMesh(models.stump, paintOf.stump, 1200);
  Object.assign(stumps, { count: 0, frustumCulled: false, castShadow: true, receiveShadow: true });
  scene.add(stumps);
  const place = (node, value) => {
    node.mesh.setMatrixAt(node.slot, value);
    node.mesh.instanceMatrix.needsUpdate = true;
  };
  const lean = new THREE.Quaternion();
  const squash = new THREE.Vector3();
  const spot = new THREE.Vector3();

  const nature = {
    nodes,
    // up에서 far 안쪽에 있는 것을 하나씩 살핀다.
    around(up, far, visit) {
      buckets.each(up, (node) => {
        if (node.gone) return;
        const distance = node.up.distanceTo(up) * radius;
        if (distance < far) visit(node, distance);
      });
    },
    // 따로 그리기 시작하거나 끝낸다.
    pick(node) {
      if (!actors[node.kind]) return;
      place(node, nothing);
      actors[node.kind].visible = true;
      nature.bend(node, skyward, 0, 1);
    },
    drop(node) {
      if (!actors[node.kind]) return;
      actors[node.kind].visible = false;
      place(node, node.gone ? nothing : matrixOf(node, matrix));
    },
    // axis를 축으로 angle만큼 기울이고, 크기를 big배로
    bend(node, axis, angle, big) {
      const actor = actors[node.kind];
      if (!actor) return;
      matrixOf(node, matrix, lean.setFromAxisAngle(axis, angle)).scale(squash.setScalar(Math.max(big, 0.0001)));
      actor.setMatrixAt(0, matrix);
      actor.instanceMatrix.needsUpdate = true;
    },
    remove(node) {
      node.gone = true;
      place(node, nothing);
      if (!TREE_KINDS.includes(node.kind) || stumps.count === 1200) return;
      stumps.setMatrixAt(stumps.count, matrixOf(node, matrix));
      stumps.count += 1;
      stumps.instanceMatrix.needsUpdate = true;
    },
    restore() {
      stumps.count = 0;
      nodes.filter(({ gone }) => gone).forEach((node) => {
        node.gone = false;
        place(node, matrixOf(node, matrix));
      });
    },
    // 지구 뒤쪽에 있는 조각은 그리지 않고, 멀리 있는 조각은 간단하게 그린다. high: 카메라가 얼마나 높은지
    update(eye, high) {
      const far = eye.length();
      spot.copy(eye).normalize();
      const small = high > NATURE_LOOK.dots;
      const horizon = Math.acos(Math.min(radius / far, 1)) + 0.26;
      hubs.forEach(({ up, meshes }) => {
        const visible = up.dot(eye) / far > Math.cos(Math.min(horizon, Math.PI));
        const close = high < NATURE_LOOK.detail && up.distanceTo(spot) * radius < NATURE_LOOK.detail + 0.05;
        meshes.forEach(({ mesh, near, far: rough, dot, many, kind }) => {
          // 지구 전체를 볼 때 바위와 샘은 점보다 작아서 뺀다.
          mesh.visible = visible && (!small || Boolean(dot) || kind === 'mountain');
          mesh.geometry = close ? near : (small && dot) || rough;
          mesh.count = small && dot ? Math.ceil(many * NATURE_LOOK.clump) : many;
        });
      });
    },
  };
  return nature;
}
