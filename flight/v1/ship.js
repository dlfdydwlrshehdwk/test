// 중세의 탈것: 돛단배. 길이 약 1, 앞쪽이 +Z, 물에 잠기는 선이 y=0. 나라마다 배 모양(rig)과 돛 무늬가 다르다.
// rig: 'square'는 네모돛 범선, 'junk'는 부챗살 돛을 단 동아시아 배, 'lateen'은 세모돛을 단 다우선

// 돛 무늬. u는 왼쪽에서 오른쪽, v는 아래에서 위로 0~1
const isNear = (u, v, a, b, r) => Math.hypot(u - a, (v - b) * 0.85) < r;
const SAILS = {
  plain: () => 0,
  stripes: (u) => Math.floor(u * 7) % 2,
  bars: (u, v) => Math.floor(v * 5) % 2,
  band: (u, v) => (v > 0.62 && v < 0.82 ? 1 : 0),
  cross: (u, v) => (Math.abs(u - 0.5) < 0.09 || Math.abs(v - 0.52) < 0.1 ? 1 : 0),
  disc: (u, v) => (isNear(u, v, 0.5, 0.52, 0.27) ? 1 : 0),
  lilies: (u, v) => ([[0.25, 0.3], [0.75, 0.3], [0.5, 0.55], [0.25, 0.8], [0.75, 0.8]].some(([a, b]) => isNear(u, v, a, b, 0.1)) ? 1 : 0),
  steps: (u, v) => (Math.abs(v - 0.5) < 0.34 - Math.floor(Math.abs(u - 0.5) * 8) * 0.09 && Math.abs(v - 0.5) > 0.16 - Math.floor(Math.abs(u - 0.5) * 8) * 0.05 ? 1 : 0),
  dots: (u, v) => ([0.2, 0.5, 0.8].some((a) => [0.2, 0.5, 0.8].some((b) => isNear(u, v, a, b, 0.075))) ? 1 : 0),
};
// 나라별 배. cloth: 돛 바탕색, mark: 무늬 색, trim: 뱃전과 깃발 색
const SHIPS = {
  대한민국: { rig: 'junk', sail: 'plain', cloth: '#d9a441', mark: '#b9822c', trim: '#2f7a62' }, // 황포돛배
  일본: { rig: 'junk', sail: 'disc', cloth: '#f4efe4', mark: '#c8313a', trim: '#2c3344' },
  중국: { rig: 'junk', sail: 'plain', cloth: '#b8442f', mark: '#8c2f22', trim: '#e0b23f' },
  인도: { rig: 'lateen', sail: 'bars', cloth: '#f3ead6', mark: '#e08a35', trim: '#2f8f83' },
  아랍에미리트: { rig: 'lateen', sail: 'plain', cloth: '#f6f0e1', mark: '#dfd2b4', trim: '#2f7f9a' },
  러시아: { rig: 'square', sail: 'stripes', cloth: '#f3efe6', mark: '#b93a34', trim: '#3d6aa5' },
  이탈리아: { rig: 'square', sail: 'band', cloth: '#a92f33', mark: '#e8bd4a', trim: '#e0b23f' },
  프랑스: { rig: 'square', sail: 'lilies', cloth: '#2f56a0', mark: '#f0c64e', trim: '#f0c64e' },
  영국: { rig: 'square', sail: 'cross', cloth: '#f5f1e8', mark: '#c5303a', trim: '#24406e' },
  이집트: { rig: 'lateen', sail: 'stripes', cloth: '#f5ecd4', mark: '#cfb06a', trim: '#3a8a5a' },
  미국: { rig: 'square', sail: 'bars', cloth: '#efe3c8', mark: '#c9784a', trim: '#3f7f8f' },
  페루: { rig: 'square', sail: 'steps', cloth: '#ecd9a8', mark: '#c23b34', trim: '#e0a03a' },
  호주: { rig: 'lateen', sail: 'dots', cloth: '#c9713f', mark: '#f4ead2', trim: '#f0c24e' },
};

// 단면을 이어 만든 나무 선체. wide: 폭의 절반, low: 물에 잠긴 깊이, bow·waist·stern: 앞·가운데·뒤 뱃전 높이, blunt: 뒤가 뭉툭한 정도, rake: 뱃머리가 앞으로 뻗은 정도, slim: 클수록 옆구리가 곧다, floor: 갑판 색
function shipHull(kit, { wide, low, bow, waist, stern, blunt, rake, woods, trim, slim = 2.3, floor = '#d9b27c' }) {
  const steps = 18;
  const rows = 7;
  const rim = (s) => (s > 0 ? waist + (bow - waist) * s ** 2.4 : waist + (stern - waist) * Math.abs(s) ** 2.2);
  const half = (s) => wide * (s > 0 ? (1 - s ** slim) ** 0.75 : blunt + (1 - blunt) * (1 - Math.abs(s) ** 2.4));
  const point = (s, k, side) => {
    const up = k / rows;
    return [side * (half(s) * up ** 0.42 + 0.004), -low + (rim(s) + low) * up, s * 0.44 + rake * up * Math.max(s, 0) ** 3 - 0.03 * up * Math.max(-s, 0) ** 3];
  };
  const quad = (list, a, b, c, d) => list.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let k = 0; k < rows; k += 1) {
    const plank = [];
    [-1, 1].forEach((side) => {
      for (let i = 0; i < steps; i += 1) {
        const [s, t] = [(i / steps) * 2 - 1, ((i + 1) / steps) * 2 - 1];
        quad(plank, point(s, k, side), point(t, k, side), point(t, k + 1, side), point(s, k + 1, side));
      }
    });
    quad(plank, point(-1, k, -1), point(-1, k, 1), point(-1, k + 1, 1), point(-1, k + 1, -1)); // 배꼬리 판
    kit.triangles(plank, k === rows - 1 ? trim : woods[k % woods.length]);
  }
  // 갑판. 뱃전보다 조금 낮다.
  const deck = [];
  for (let i = 0; i < steps; i += 1) {
    const [s, t] = [(i / steps) * 2 - 1, ((i + 1) / steps) * 2 - 1];
    const at = (v, side) => [side * half(v) * 0.94, rim(v) - 0.028, v * 0.44 + (rake * 0.85) * Math.max(v, 0) ** 3];
    quad(deck, at(s, -1), at(s, 1), at(t, 1), at(t, -1));
  }
  kit.triangles(deck, floor);
  return { rim, half };
}

// spot(u, v) → [x, y, z]인 천 조각. 무늬 색마다 한 덩어리로 모은다.
function shipSail(kit, spot, { sail, cloth, mark }) {
  const pattern = SAILS[sail];
  const [columns, rows] = sail === 'plain' ? [10, 8] : [30, 26]; // 무늬가 있으면 둥근 모양이 살게 잘게 나눈다.
  const pieces = [[], []];
  for (let i = 0; i < columns; i += 1) {
    for (let k = 0; k < rows; k += 1) {
      const [a, b, c, d] = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([m, n]) => spot(m / columns, n / rows));
      pieces[pattern((i + 0.5) / columns, (k + 0.5) / rows)].push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  pieces.forEach((list, i) => { if (list.length) kit.triangles(list, i ? mark : cloth); });
}

const RIGS = {
  // 돛대 세 개짜리 네모돛 범선
  square(kit, look) {
    const plain = { ...look, sail: 'plain' };
    const wood = '#7a4f30';
    const { half } = shipHull(kit, { wide: 0.125, low: 0.05, bow: 0.17, waist: 0.095, stern: 0.2, blunt: 0.62, rake: 0.07, woods: ['#5a3a26', '#6d4629', '#8a5a34', '#9c6a3e'], trim: look.trim });
    // 앞뒤로 솟은 성루
    kit.box(half(-0.86) * 1.9, 0.055, 0.15, 0, 0.165, -0.375, '#a8733f');
    kit.box(half(-0.86) * 2.05, 0.012, 0.17, 0, 0.22, -0.378, look.trim);
    [-0.05, 0, 0.05].forEach((x) => kit.box(0.022, 0.026, 0.006, x, 0.176, -0.45, '#3a2a20'));
    kit.box(0.1, 0.035, 0.1, 0, 0.12, 0.34, '#a8733f');
    kit.box(0.115, 0.01, 0.115, 0, 0.155, 0.34, look.trim);
    [-0.13, -0.05, 0.03, 0.11].forEach((z) => [-1, 1].forEach((side) => kit.box(0.008, 0.02, 0.026, side * 0.119, 0.045, z, '#3a2a20'))); // 옆구리 창
    kit.beam([0, 0.16, 0.42], [0, 0.3, 0.64], 0.016, wood);
    const square = (z, y, w, h, belly, cloth) => {
      kit.add(new THREE.CylinderGeometry(0.008, 0.008, w * 1.08, 6).rotateZ(Math.PI / 2), wood, 0, y + h, z);
      shipSail(kit, (u, v) => [(u - 0.5) * w * (1 - 0.1 * v), y + h * v + 0.03 * h * Math.sin(Math.PI * u) * (1 - v), z + 0.012 + belly * Math.sin(Math.PI * u) ** 0.8 * Math.sin(Math.PI * (0.1 + v * 0.82))], cloth);
    };
    kit.tube(0.008, 0.015, 0.85, 0, 0.06, 0.02, wood, 8);
    square(0.03, 0.24, 0.42, 0.34, 0.1, look);
    square(0.03, 0.62, 0.3, 0.18, 0.06, plain);
    kit.tube(0.007, 0.013, 0.62, 0, 0.12, 0.27, wood, 8);
    square(0.28, 0.27, 0.3, 0.24, 0.075, plain);
    square(0.28, 0.54, 0.21, 0.13, 0.045, plain);
    kit.tube(0.006, 0.011, 0.5, 0, 0.18, -0.27, wood, 8);
    kit.beam([0, 0.3, -0.1], [0, 0.66, -0.4], 0.01, wood);
    shipSail(kit, (u, v) => [0.045 * Math.sin(Math.PI * u) * (1 - v), 0.27 + (0.03 + 0.36 * u) * v, -0.1 - 0.3 * u], plain);
    kit.tube(0.026, 0.018, 0.03, 0, 0.86, 0.02, '#a8733f', 10); // 망루
    [[0, 0.93, 0.02], [0, 0.75, 0.27], [0, 0.69, -0.27]].forEach(([x, y, z]) => kit.triangles([x, y, z, x, y - 0.035, z, x + 0.02, y - 0.012, z + 0.12], look.trim));
    [[0.02, 0.8], [0.27, 0.66]].forEach(([z, y]) => [-1, 1].forEach((side) => [0, -0.05].forEach((back) => kit.beam([0, y, z], [side * 0.112, 0.1, z - 0.04 + back], 0.004, '#e9d9b0'))));
    return [0, 0.29, -0.46];
  },
  // 돛에 대나무 살을 댄 배
  junk(kit, look) {
    const wood = '#7a4f30';
    shipHull(kit, { wide: 0.135, low: 0.045, bow: 0.155, waist: 0.08, stern: 0.2, blunt: 0.72, rake: 0.04, woods: ['#6b4529', '#8a5a34', '#a8733f', '#b98a4c'], trim: look.trim });
    kit.box(0.17, 0.06, 0.13, 0, 0.13, -0.33, '#c08a50');
    kit.gable(0.2, 0.035, 0.16, 0.19, look.trim);
    kit.within([0, 0, -0.33], 0, 1, () => kit.box(0.21, 0.014, 0.17, 0, 0.19, 0, look.trim));
    kit.box(0.07, 0.03, 0.09, 0, 0.055, -0.13, '#b98a4c');
    const fan = (z, y, w, h, turn, cloth) => kit.within([0, 0, z], turn, 1, () => {
      kit.tube(0.007, 0.014, y + h * 1.02 - 0.04, 0, 0.04, 0, wood, 8);
      // 위로 갈수록 한쪽으로 부채처럼 펴진다.
      const spot = (u, v) => [(u - 0.4) * w * (1 - 0.22 * v * v) - 0.03 * v, y + h * v * (0.86 + 0.16 * u), 0.016 + 0.05 * Math.sin(Math.PI * u) * (0.5 + 0.5 * Math.sin(Math.PI * v))];
      shipSail(kit, spot, cloth);
      for (let i = 0; i <= 6; i += 1) {
        for (let k = 0; k < 4; k += 1) kit.beam(spot(k / 4, i / 6).map((n, c) => (c === 2 ? n + 0.004 : n)), spot((k + 1) / 4, i / 6).map((n, c) => (c === 2 ? n + 0.004 : n)), i % 6 ? 0.007 : 0.011, look.mark === '#c8313a' ? '#a58a5e' : look.mark);
      }
    });
    fan(0.03, 0.2, 0.46, 0.58, -0.35, look);
    fan(0.31, 0.21, 0.3, 0.38, -0.5, { ...look, sail: 'plain' });
    fan(-0.24, 0.26, 0.2, 0.26, -0.2, { ...look, sail: 'plain' });
    kit.triangles([0, 0.86, 0.03, 0, 0.82, 0.03, 0.02, 0.845, 0.16], look.trim);
    kit.tube(0.003, 0.004, 0.08, 0, 0.79, 0.03, wood, 6);
    return [0, 0.27, -0.45];
  },
  // 커다란 세모돛 두 장
  lateen(kit, look) {
    const wood = '#7a4f30';
    shipHull(kit, { wide: 0.12, low: 0.045, bow: 0.19, waist: 0.08, stern: 0.185, blunt: 0.5, rake: 0.13, woods: ['#5f3d27', '#8a5a34', '#a06c3c', '#b27c46'], trim: look.trim });
    kit.box(0.15, 0.04, 0.12, 0, 0.135, -0.35, '#b98a4c');
    kit.box(0.165, 0.01, 0.14, 0, 0.175, -0.35, look.trim);
    [[-0.035, -0.12, '#c98d4e'], [0.03, -0.09, '#8f6b42'], [0.025, -0.17, '#d9c08a']].forEach(([x, z, color]) => kit.tube(0.018, 0.022, 0.035, x, 0.055, z, color, 9)); // 항아리
    const wing = (z, y, long, tall, turn, cloth) => kit.within([0, 0, z], turn, 1, () => {
      kit.beam([0, 0.05, 0], [0, y + tall * 0.72, 0.03], 0.018, wood);
      const [tack, peak, clew] = [[0, y, long * 0.5], [0, y + tall, -long * 0.34], [0.03, y + tall * 0.03, -long * 0.5]];
      kit.beam(tack.map((n, c) => n - (peak[c] - n) * 0.05), peak.map((n, c) => n + (n - tack[c]) * 0.04), 0.012, wood);
      shipSail(kit, (u, v) => {
        // v는 아랫변에서 활대까지, u는 앞에서 뒤로
        const foot = tack.map((n, c) => mix(n, clew[c], u));
        const yard = tack.map((n, c) => mix(n, peak[c], u));
        const belly = 0.1 * Math.sin(Math.PI * Math.min(u, 0.999)) * Math.sin(Math.PI * (0.06 + v * 0.88));
        return foot.map((n, c) => mix(n, yard[c], v) + (c === 0 ? belly : 0));
      }, cloth);
    });
    wing(0.08, 0.2, 0.62, 0.68, -1.1, look);
    wing(-0.25, 0.24, 0.36, 0.4, -1.1, { ...look, sail: 'plain' });
    kit.triangles([0, 0.22, -0.46, 0, 0.29, -0.46, 0.015, 0.25, -0.58], look.trim);
    kit.tube(0.003, 0.004, 0.13, 0, 0.17, -0.46, wood, 6);
    return [0, 0.26, -0.43];
  },
};

// 배 모양만 만든다. 항구에 띄우는 소품으로도 쓴다. 돌려주는 값은 등불 자리
const shipShape = (kit, name) => RIGS[SHIPS[name].rig](kit, SHIPS[name]);

function buildShip(THREE, mergeGeometries) {
  const object = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const foam = buildFoam(THREE, { wide: 0.13, long: 0.46, pointed: 0.75 });
  const lantern = lightSprite(THREE, 0xffb35a, 1);
  const hulls = {}; // 나라마다 처음 탈 때 만든다.
  const holder = new THREE.Mesh(new THREE.BufferGeometry(), paint);
  object.add(holder, foam.object, lantern);
  return {
    object,
    // 그 나라 배로 바꾼다.
    dress(name) {
      if (!hulls[name]) {
        const kit = countryKit(THREE);
        const lamp = shipShape(kit, name);
        hulls[name] = { geometry: mergeGeometries(kit.parts), lamp };
      }
      holder.geometry = hulls[name].geometry;
      lantern.position.set(...hulls[name].lamp);
    },
    setWake: foam.setWake,
    setNight(seconds, night) {
      foam.setDay(1 - night);
      lantern.material.opacity = night * (0.85 + 0.1 * Math.sin(seconds * 7) + 0.05 * Math.sin(seconds * 17));
      lantern.visible = night > 0.01;
    },
  };
}
