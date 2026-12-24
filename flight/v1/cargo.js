// 현대의 배: 컨테이너를 가득 실은 화물선. 길이 약 1, 앞쪽이 +Z, 물에 잠기는 선이 y=0. 선체 색은 나라마다 다르다.

const CARGO_HULLS = {
  대한민국: '#2b6cb8', 일본: '#c8202c', 중국: '#1f7a5c', 인도: '#e07b2c', 아랍에미리트: '#24485e', 러시아: '#34539b', 이탈리아: '#2f7d4c',
  프랑스: '#27407c', 영국: '#26304a', 이집트: '#8a6a2f', 미국: '#2d3f63', 페루: '#b03038', 호주: '#1f6f78',
};
const CONTAINERS = ['#d8443c', '#2f78c4', '#e9a63a', '#3f9a68', '#eef0f2', '#e0713a', '#7c8796', '#28a0a8'];

function cargoShape(kit, name) {
  const hull = CARGO_HULLS[name];
  shipHull(kit, {
    wide: 0.088, low: 0.04, bow: 0.118, waist: 0.082, stern: 0.09, blunt: 0.86, rake: 0.05, slim: 7,
    woods: ['#a83a32', '#a83a32', hull, hull, hull, hull], trim: '#f2f3f5', floor: '#8f9aa5',
  });
  // 컨테이너. 다리(선교) 앞뒤로 줄지어 쌓는다.
  const [long, tall, thin] = [0.066, 0.026, 0.0245];
  [0.3, 0.23, 0.16, 0.09, 0.02, -0.05, -0.12, -0.33].forEach((z, row) => {
    for (let k = 0; k < 6; k += 1) {
      const x = (k - 2.5) * (thin + 0.0008);
      if (row === 0 && (k === 0 || k === 5)) continue; // 뱃머리는 좁다.
      const high = 2 + Math.floor(scatter(row * 11 + k * 3 + name.length) * 3) - (row === 0 ? 1 : 0);
      for (let y = 0; y < high; y += 1) {
        const color = CONTAINERS[Math.floor(scatter(row * 37 + k * 13 + y * 7 + name.charCodeAt(0)) * CONTAINERS.length)];
        kit.box(thin, tall, long, x, 0.055 + y * (tall + 0.0008), z, color);
        kit.box(thin * 0.8, tall * 0.8, long + 0.001, x, 0.055 + y * (tall + 0.0008) + tall * 0.1, z, new THREE.Color(color).multiplyScalar(0.82).getStyle());
      }
    }
  });
  // 선교와 굴뚝
  kit.box(0.13, 0.15, 0.045, 0, 0.05, -0.215, '#f5f6f8');
  [0.09, 0.115, 0.14].forEach((y) => kit.box(0.11, 0.008, 0.0465, 0, y, -0.215, '#3b4a5c'));
  kit.box(0.17, 0.028, 0.036, 0, 0.19, -0.212, '#f5f6f8');
  kit.box(0.166, 0.013, 0.038, 0, 0.199, -0.211, '#27323f');
  kit.box(0.05, 0.02, 0.026, 0, 0.218, -0.215, '#f5f6f8');
  kit.tube(0.003, 0.004, 0.07, 0, 0.23, -0.215, '#c9ced6', 6);
  kit.box(0.045, 0.004, 0.006, 0, 0.272, -0.215, '#c9ced6');
  kit.box(0.045, 0.13, 0.036, 0, 0.05, -0.265, hull);
  kit.box(0.0455, 0.02, 0.0365, 0, 0.15, -0.265, '#f2f3f5');
  kit.box(0.04, 0.012, 0.03, 0, 0.18, -0.265, '#30353d');
  // 뱃머리 기둥과 닻줄 감개
  kit.tube(0.003, 0.004, 0.06, 0, 0.09, 0.42, '#f2f3f5', 6);
  [-0.02, 0.02].forEach((x) => kit.box(0.012, 0.012, 0.018, x, 0.085, 0.385, '#e9a63a'));
  // 주황색 구명정
  [-1, 1].forEach((side) => kit.box(0.014, 0.014, 0.036, side * 0.076, 0.105, -0.212, '#f07a2a'));
}

function buildCargo(THREE, mergeGeometries) {
  const object = new THREE.Group();
  const foam = buildFoam(THREE, { wide: 0.092, long: 0.46, pointed: 0.55 });
  const body = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
  object.add(body, foam.object);
  // 돛대등, 선교 불빛, 왼쪽 빨강·오른쪽 초록 뱃전등
  const lamps = [
    [0xffffff, 0.22, [0, 0.3, -0.215]], [0xffd9a0, 0.5, [0, 0.21, -0.17]], [0xffffff, 0.18, [0, 0.155, 0.42]],
    [0xff3b30, 0.2, [0.09, 0.2, -0.2]], [0x35e07a, 0.2, [-0.09, 0.2, -0.2]],
  ].map(([color, size, place]) => {
    const sprite = lightSprite(THREE, color, size);
    sprite.position.set(...place);
    object.add(sprite);
    return sprite;
  });
  const hulls = {}; // 나라마다 처음 탈 때 만든다.
  return {
    object,
    dress(name) {
      if (!hulls[name]) {
        const kit = countryKit(THREE);
        cargoShape(kit, name);
        hulls[name] = mergeGeometries(kit.parts);
      }
      body.geometry = hulls[name];
    },
    setWake: foam.setWake,
    setNight(seconds, night) {
      foam.setDay(1 - night);
      lamps.forEach((lamp) => {
        lamp.material.opacity = night;
        lamp.visible = night > 0.01;
      });
    },
  };
}
