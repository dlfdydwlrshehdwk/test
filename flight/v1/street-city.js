// 광화문 거리의 움직이지 않는 것: 땅과 길, 두 동상, 광화문과 경복궁, 건물, 나무, 가로등, 산
// 1이 1m. x는 동쪽, z는 남쪽. 이순신 동상이 z=-10, 광화문이 z=-455쯤이다. 실제 자리를 바탕으로 거리를 조금 줄였다.

const STREET = {
  plaza: [-46, 5], // 광장의 서쪽 끝과 동쪽 끝
  road: [8, 44], // 세종대로
  cross: [-412, -384], // 광화문 앞을 지나는 길
  corner: [60, 90], // 남쪽 네거리
  south: 420, // 길이 끝나는 곳
  gate: -462, // 광화문
};

const STONE = '#cfc8b8';

// 조각마다 밤에 빛나는 정도를 적어두는 도구 상자
function streetKit() {
  const kit = countryKit(THREE);
  const glows = [];
  kit.glow = (level, build) => {
    const first = kit.parts.length;
    build();
    for (let i = first; i < kit.parts.length; i += 1) glows[i] = level;
  };
  kit.finish = (mergeGeometries) => {
    kit.parts.forEach((part, i) => part.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(part.attributes.position.count).fill(glows[i] || 0), 1)));
    return mergeGeometries(kit.parts);
  };
  // 바닥에 까는 판. 멀리서 겹쳐 깜빡이지 않게 높이를 조금씩 다르게 준다.
  kit.floor = (x1, x2, z1, z2, y, color) => {
    kit.add(new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2), color, (x1 + x2) / 2, y, (z1 + z2) / 2);
  };
  return kit;
}

/* ---------- 땅과 길 ---------- */

function layGround(kit) {
  const { plaza, road, cross, corner, south } = STREET;
  kit.floor(-1500, 1500, -1500, 1500, -0.25, '#8f978a');
  // 세종대로와 가로지르는 길 두 개
  kit.floor(road[0], road[1], cross[0], south, 0.02, '#4b4f57');
  kit.floor(-600, 600, cross[0], cross[1], 0.03, '#4b4f57');
  kit.floor(-600, 600, corner[0], corner[1], 0.03, '#4b4f57');
  kit.floor(-42, road[0] + 1, corner[1], south, 0.02, '#4b4f57');
  // 광장과 양쪽 보도
  kit.box(plaza[1] - plaza[0], 0.2, corner[0] - cross[1], (plaza[0] + plaza[1]) / 2, -0.02, (corner[0] + cross[1]) / 2, '#c9c4b8');
  kit.box(16, 0.2, corner[0] - cross[1], -54.2, -0.02, (corner[0] + cross[1]) / 2, '#bdb8ad');
  kit.box(14, 0.2, corner[0] - cross[1], 51.5, -0.02, (corner[0] + cross[1]) / 2, '#bdb8ad');
  [[-54, 20], [53, 18]].forEach(([x, w]) => kit.box(w, 0.2, south - corner[1], x, -0.02, (south + corner[1]) / 2, '#bdb8ad'));
  // 광장 돌바닥 무늬
  for (let z = -376; z < 56; z += 8) kit.floor(-45.5, 4.4, z, z + 0.35, 0.19, '#b3ada0');
  for (let x = -42; x < 4; x += 6) kit.floor(x, x + 0.25, cross[1] + 2, corner[0] - 2, 0.192, '#b9b3a6');
  // 잔디밭과 물길
  [[-43, -34, -170, -40], [-43, -34, -350, -230]].forEach(([x1, x2, z1, z2]) => {
    kit.box(x2 - x1 + 0.8, 0.35, z2 - z1 + 0.8, (x1 + x2) / 2, 0.1, (z1 + z2) / 2, '#a8a294');
    kit.floor(x1, x2, z1, z2, 0.47, '#7fa559');
  });
  kit.floor(2.4, 3.6, -340, 30, 0.2, '#4f8fb0');
  // 차선
  const white = '#eceef0';
  const yellow = '#e7b93c';
  [25.8, 26.2].forEach((x) => kit.floor(x - 0.08, x + 0.08, cross[1] + 10, corner[0] - 8, 0.05, yellow));
  [11.6, 15.1, 18.6, 22.1, 29.8, 33.3, 36.8, 40.3].forEach((x) => {
    for (let z = cross[1] + 12; z < corner[0] - 10; z += 9) kit.floor(x - 0.07, x + 0.07, z, z + 4, 0.05, white);
    for (let z = corner[1] + 12; z < 300; z += 9) kit.floor(x - 0.07, x + 0.07, z, z + 4, 0.05, white);
  });
  for (let x = -300; x < 300; x += 9) {
    if (x < 6 || x > 46) [-391, -405].forEach((z) => kit.floor(x, x + 4, z - 0.07, z + 0.07, 0.06, white));
    kit.floor(x, x + 4, -398.1, -397.9, 0.06, yellow);
  }
  // 횡단보도
  [cross[1] + 5, corner[0] - 5, corner[1] + 6, -190].forEach((z) => {
    for (let x = road[0] + 0.8; x < road[1] - 0.6; x += 1.5) kit.floor(x, x + 0.75, z - 3, z + 3, 0.055, white);
  });
  for (let z = cross[0] + 1; z < cross[1] - 1; z += 1.5) kit.floor(-22, -16, z, z + 0.75, 0.065, white);
}

/* ---------- 동상 ---------- */

// 칼을 짚고 선 장군. 높이 약 17m
function buildAdmiral(kit) {
  const bronze = '#4f5b4c';
  const light = '#667462';
  kit.within([-14, 0.18, -10], 0, 1, () => {
    [[13, 0.4, 12], [11, 0.5, 10], [8.4, 0.6, 7.4]].forEach(([w, h, d], i) => kit.box(w, h, d, 0, i * 0.45, 0, i % 2 ? '#b9b2a2' : '#c9c2b2'));
    kit.glow(0.75, () => {
      // 위로 좁아지는 받침
      kit.add(new THREE.CylinderGeometry(2.9, 3.9, 8.4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.86).translate(0, 4.2, 0), '#a9a293', 0, 1.4, 0);
      kit.box(4.6, 0.5, 4.1, 0, 9.7, 0, '#beb7a6');
      kit.box(2.6, 1.6, 0.2, 0, 4.4, 2.62, '#6a5a3c');
    });
    // 앞에 놓인 거북선과 양쪽 북
    kit.within([0, 1.5, 4.6], 0, 1, () => {
      kit.blob([2, 0.85, 1], 0, 0.7, 0, bronze);
      kit.box(3.6, 0.5, 1.7, 0, 0.1, 0, '#5d4a34');
      kit.beam([1.9, 0.8, 0], [2.5, 1.6, 0], 0.4, light);
      kit.box(0.7, 0.35, 0.4, 2.65, 1.5, 0, light);
      for (let i = -3; i <= 3; i += 1) kit.beam([i * 0.45, 0.4, 0.8], [i * 0.5, 0.05, 1.7], 0.09, '#6d5638');
    });
    [-4.2, 4.2].forEach((x) => {
      kit.add(new THREE.CylinderGeometry(0.75, 0.75, 1, 14).rotateZ(Math.PI / 2), '#7c3a2a', x, 2.6, 2.6);
      kit.box(0.6, 1.2, 1.2, x, 1.2, 2.6, '#5d4a34');
    });
    kit.glow(0.6, () => kit.within([0, 10.2, 0], 0, 1, () => {
      [-0.55, 0.55].forEach((x) => {
        kit.box(0.72, 0.5, 1.25, x, 0, 0.2, bronze);
        kit.tube(0.44, 0.5, 2.1, x, 0.3, 0, bronze, 8);
      });
      kit.tube(1.02, 1.5, 2.1, 0, 1.6, 0, light, 10); // 갑옷 자락
      kit.tube(1.05, 1.0, 1.7, 0, 3.4, 0, bronze, 10);
      [2.0, 2.5, 3.0].forEach((y) => kit.tube(1.36 - (y - 2) * 0.18, 1.4 - (y - 2) * 0.18, 0.1, 0, y, 0, '#3f493d', 10));
      kit.tube(1.12, 1.12, 0.28, 0, 3.45, 0, '#7c6a3e', 10);
      kit.ball(0.62, -1.12, 4.8, 0, light, 8);
      kit.ball(0.62, 1.12, 4.8, 0, light, 8);
      kit.beam([-1.25, 4.8, 0], [-1.55, 3.1, 0.35], 0.52, bronze);
      kit.beam([1.25, 4.8, 0], [1.6, 3.2, 0.2], 0.52, bronze);
      // 오른손에 쥔 큰 칼
      kit.beam([-1.62, 0.2, 0.75], [-1.52, 4.0, 0.5], 0.16, '#39423a');
      kit.box(0.6, 0.12, 0.3, -1.53, 3.45, 0.52, '#7c6a3e');
      kit.tube(0.3, 0.34, 0.4, 0, 5.0, 0, bronze, 8);
      kit.ball(0.55, 0, 5.75, 0, light, 10);
      kit.box(0.42, 0.34, 0.3, 0, 5.2, 0.4, bronze); // 수염
      kit.tube(0.12, 0.66, 0.62, 0, 5.95, 0, bronze, 10); // 투구
      kit.tube(0.72, 0.72, 0.1, 0, 5.92, 0, '#3f493d', 10);
      kit.beam([0, 6.5, 0], [0, 7.2, 0], 0.09, '#7c6a3e');
      kit.triangles([-0.9, 5, -0.6, 0.9, 5, -0.6, 1.5, 0.9, -1.35, -0.9, 5, -0.6, 1.5, 0.9, -1.35, -1.5, 0.9, -1.35], '#435046'); // 망토
    }));
  });
}

// 책을 들고 앉은 임금. 높이 약 10m
function buildKing(kit) {
  const gold = '#b98b3a';
  const deep = '#94692a';
  kit.within([-14, 0.18, -205], 0, 1, () => {
    [[19, 0.4, 19], [16, 0.4, 16], [13, 0.4, 13]].forEach(([w, h, d], i) => kit.box(w, h, d, 0, i * 0.4, 0, i % 2 ? '#b9b2a2' : '#cbc4b4'));
    kit.glow(0.7, () => {
      kit.box(8.4, 3.2, 7.6, 0, 1.2, 0, '#bdb6a5');
      kit.box(9, 0.4, 8.2, 0, 4.4, 0, '#d0c9b8');
      kit.box(5.4, 1.1, 0.12, 0, 2.2, 3.84, '#8d7440');
    });
    // 앞에 놓인 해시계·측우기 같은 발명품
    [[-4.6, 6.6], [0, 7.4], [4.6, 6.6]].forEach(([x, z], i) => {
      kit.box(1.3, 0.9, 1.3, x, 0.8, z, STONE);
      if (i === 0) kit.add(new THREE.SphereGeometry(0.62, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), deep, x, 2.3, z);
      else if (i === 1) kit.tube(0.3, 0.3, 1, x, 1.7, z, deep, 12);
      else kit.ball(0.55, x, 2.3, z, deep, 12);
    });
    kit.glow(0.75, () => kit.within([0, 4.8, 0], 0, 1, () => {
      kit.box(4.4, 1.5, 3, 0, 0, -0.5, deep); // 의자
      kit.box(4.4, 4.4, 0.5, 0, 0, -1.9, deep);
      kit.tube(0.05, 1.3, 1.1, 0, 4.4, -1.9, deep, 4, Math.PI / 4);
      [-2, 2].forEach((x) => {
        kit.box(0.5, 2.5, 3, x, 0, -0.5, gold);
        kit.ball(0.36, x, 2.6, 0.9, gold, 8);
      });
      kit.box(3.1, 1.1, 2.6, 0, 1.4, 0.4, gold); // 무릎
      [-0.85, 0.85].forEach((x) => {
        kit.box(1.35, 1.9, 0.9, x, 0, 1.4, gold);
        kit.box(0.9, 0.35, 1.2, x, 0, 1.9, deep);
      });
      kit.tube(1.05, 1.5, 2.5, 0, 2.3, -0.4, gold, 12);
      kit.add(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 16).rotateX(Math.PI / 2), '#d9b254', 0, 3.8, 0.76); // 용 무늬
      kit.ball(0.66, -1.2, 4.3, -0.4, gold, 9);
      kit.ball(0.66, 1.2, 4.3, -0.4, gold, 9);
      kit.beam([1.4, 4.3, -0.3], [1.95, 5.3, 0.9], 0.68, gold); // 백성에게 내민 손
      kit.beam([1.95, 5.3, 0.9], [2.1, 5.9, 1.7], 0.5, gold);
      kit.beam([-1.4, 4.2, -0.3], [-1.5, 2.9, 1], 0.68, gold);
      kit.box(1.1, 0.2, 1.4, -1.35, 2.9, 1.4, '#e2cf95'); // 책
      kit.tube(0.36, 0.42, 0.4, 0, 4.7, -0.3, gold, 9);
      kit.ball(0.66, 0, 5.55, -0.25, gold, 12);
      kit.box(0.42, 0.5, 0.3, 0, 4.75, 0.25, deep);
      kit.tube(0.6, 0.7, 0.55, 0, 5.8, -0.25, deep, 12); // 익선관
      kit.tube(0.36, 0.42, 0.5, 0, 6.3, -0.5, deep, 10);
      [-0.3, 0.3].forEach((x) => kit.beam([x, 6.2, -0.8], [x, 7, -0.9], 0.2, deep));
    }));
  });
}

/* ---------- 광화문과 경복궁 ---------- */

function buildGate(kit) {
  const wall = '#c6bca8';
  const red = '#9e2f22';
  const green = '#2f7a62';
  const tile = '#454e5a';
  kit.within([-14, 0, STREET.gate], 0, 1, () => {
    // 월대와 어도
    kit.box(30, 0.7, 44, 0, 0, 30, '#cfc7b6');
    kit.floor(-3.4, 3.4, 8.5, 52, 0.73, '#ddd6c6');
    [-14.7, 14.7].forEach((x) => {
      for (let i = 0; i < 12; i += 1) kit.box(0.4, 1.2, 0.4, x, 0.7, 10 + i * 3.7, '#e3dccd');
      kit.box(0.24, 0.24, 41, x, 1.35, 30.4, '#e3dccd');
    });
    [0.45, 0.2].forEach((h, i) => kit.box(12, h, 1, 0, 0, 52.4 + i * 0.8, '#d8d1c1'));
    kit.glow(0.62, () => {
      // 돌로 쌓은 아래층. 무지개문 세 개
      const [w, h, d] = [36, 8.2, 13];
      kit.archWall(9.5, h, d, 5.4, 6.4, wall, '#3a2c24', 0, 0, -d / 2);
      [-1, 1].forEach((side) => {
        kit.archWall(8.2, h, d, 4.4, 5.2, wall, '#3a2c24', side * 8.85, 0, -d / 2);
        kit.box(5.05, h, d, side * 15.475, 0, -d / 2 + d / 2, wall);
      });
      for (let y = 1.1; y < h; y += 1.1) kit.box(w + 0.05, 0.06, d + 0.05, 0, y, 0, '#a89e8a');
      kit.box(w + 0.6, 0.5, d + 0.6, 0, h, 0, '#ddd4c2');
      for (let i = 0; i < 25; i += 1) [-1, 1].forEach((side) => kit.box(1.1, 0.9, 0.5, -17.3 + i * 1.44, h + 0.5, side * 6.3, '#b7a78f'));
    });
    kit.glow(0.85, () => {
      // 두 층짜리 나무 누각
      const floor = (y, w, d, tall, roofW, roofD, roofH) => {
        kit.box(w, tall, d, 0, y, 0, '#7f2a20');
        const count = 7;
        for (let i = 0; i <= count; i += 1) {
          const x = (i / count - 0.5) * (w + 0.4);
          [-1, 1].forEach((side) => kit.tube(0.32, 0.32, tall, x, y, side * (d / 2 + 0.2), red, 8));
          if (i < count) kit.box(w / count - 1.1, tall * 0.62, 0.12, x + (w + 0.4) / count / 2, y + tall * 0.14, d / 2 + 0.08, green);
        }
        [-1, 0, 1].forEach((k) => [-1, 1].forEach((side) => kit.tube(0.32, 0.32, tall, side * (w / 2 + 0.2), y, k * d * 0.35, red, 8)));
        kit.box(w + 1.6, 0.55, d + 1.6, 0, y + tall, 0, green);
        for (let i = 0; i < 16; i += 1) [-1, 1].forEach((side) => kit.box(0.5, 0.6, 0.9, (i / 15 - 0.5) * (w + 1), y + tall + 0.1, side * (d / 2 + 0.9), i % 2 ? '#d9a441' : '#3f78a8'));
        kit.box(w + 2.8, 0.25, d + 2.8, 0, y + tall + 0.6, 0, '#c9663a');
        return () => kit.within([0, y + tall + 0.8, 0], 0, 1, () => kit.tileRoof(roofW, roofD, roofH, roofW * 0.5, 1.5, 0, tile));
      };
      const roofs = [floor(8.9, 27, 8.4, 3.6, 36, 16.5, 4), floor(15.4, 21.5, 5.8, 2.9, 30, 13.5, 5.2)];
      kit.glow(0.3, () => roofs.forEach((roof) => roof()));
      kit.glow(0.6, () => {
        kit.box(15.5, 0.8, 0.8, 0, 24.1, 0, '#ece8dd');
        [-7.8, 7.8].forEach((x) => kit.box(0.9, 1.8, 1.1, x, 23.9, 0, '#ece8dd'));
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
          kit.beam([a * 7.6, 24, 0], [a * 13.8, 20, b * 6.1], 0.55, '#dcd7ca');
          kit.beam([a * 9, 15.8, b * 3.2], [a * 16.6, 13.7, b * 7.4], 0.55, '#dcd7ca');
        });
      });
    });
    // 해태 두 마리
    [-1, 1].forEach((side) => kit.within([side * 19, 0, 40], 0, 1, () => {
      kit.box(2.6, 1.7, 3.4, 0, 0, 0, '#cfc7b6');
      kit.glow(0.5, () => {
        kit.blob([0.85, 0.95, 1.35], 0, 2.7, -0.2, '#ddd6c6');
        kit.ball(0.82, 0, 3.9, 0.85, '#e3dccd', 10);
        kit.box(0.9, 0.42, 0.6, 0, 3.3, 1.45, '#ddd6c6');
        [-0.45, 0.45].forEach((x) => {
          kit.box(0.42, 1.4, 0.5, x, 1.7, 0.75, '#d5cebe');
          kit.ball(0.17, x * 0.8, 4.15, 1.5, '#4a453c', 6);
          kit.ball(0.24, x * 1.5, 4.55, 0.6, '#d5cebe', 6);
        });
      });
    }));
    // 궁궐 담장
    kit.glow(0.35, () => [-1, 1].forEach((side) => {
      kit.box(150, 4.4, 2, side * 93, 0, 0, '#c2b49a');
      for (let y = 1; y < 4; y += 0.85) kit.box(150.05, 0.09, 2.05, side * 93, y, 0, '#a5977d');
      kit.gable(150, 1.3, 3.2, 4.4, tile);
    }));
  });
  [-1, 1].forEach((side) => kit.within([-14 + side * 93, 0, STREET.gate], 0, 1, () => kit.gable(150, 1.3, 3.2, 4.4, tile)));
  // 동쪽 모서리의 망루와 담장 너머 전각들
  kit.within([152, 0, STREET.gate + 2], 0, 1, () => {
    kit.box(10, 5, 10, 0, 0, 0, '#c6bca8');
    kit.box(6.4, 3, 6.4, 0, 5, 0, red);
    kit.within([0, 8, 0], 0, 1, () => kit.tileRoof(11.5, 11.5, 4, 1.6, 1, 0, tile));
  });
  kit.within([-14, 0, -560], 0, 1, () => {
    kit.box(34, 5.5, 9, 0, 0, 0, '#8d2d22');
    kit.within([0, 5.6, 0], 0, 1, () => kit.tileRoof(44, 17, 6, 26, 1.6, 0, tile));
    [-1, 1].forEach((side) => {
      kit.box(80, 4, 6, side * 62, 0, 0, '#94392b');
      kit.within([side * 62, 4, 0], 0, 1, () => kit.tileRoof(84, 11, 3.6, 78, 0.5, 0, tile));
    });
  });
  kit.glow(0.35, () => kit.within([-14, 0.6, -680], 0, 66, () => {
    kit.ground = () => {};
    LANDMARKS.경복궁(kit);
  }));
  [[-92, -640, 0.3], [70, -650, 0], [104, -600, 0.1], [-130, -590, 0], [-70, -730, 0], [48, -740, 0]].forEach(([x, z, turn]) => kit.within([x, 0, z], turn, 1, () => {
    kit.box(26, 4.4, 10, 0, 0, 0, '#94392b');
    kit.within([0, 4.6, 0], 0, 1, () => kit.tileRoof(34, 17, 5.4, 18, 1.3, 0, tile));
  }));
}

/* ---------- 이름 있는 건물 ---------- */

function buildHalls(kit) {
  // 세종문화회관: 넓은 계단과 여덟 기둥
  kit.within([-90, 0, -95], Math.PI / 2, 1, () => {
    const stone = '#ded7c8';
    for (let i = 0; i < 9; i += 1) kit.box(64 - i * 0.4, 0.42, 1, 0, i * 0.42, 27 - i * 0.95, i % 2 ? '#cfc8b8' : '#d8d1c1');
    kit.box(74, 3.8, 40, 0, 0, -2, '#cbc4b4');
    kit.box(66, 17, 32, 0, 3.8, -6, '#b9b0a0');
    kit.glow(2, () => { for (let i = 0; i < 7; i += 1) kit.box(6.2, 10, 0.3, -24 + i * 8, 5, 10.1, '#e9c483'); });
    kit.glow(0.8, () => {
      for (let i = 0; i < 8; i += 1) {
        kit.box(1.9, 17, 1.9, -30.4 + i * 8.7, 3.8, 16, stone);
        kit.box(2.6, 1, 2.6, -30.4 + i * 8.7, 19.4, 16, '#ece6d8');
      }
      kit.box(72, 3.4, 42, 0, 20.6, -2, stone);
      kit.box(75, 1, 45, 0, 24, -2, '#a99f8c');
      kit.box(60, 3, 30, 0, 25, -4, '#cfc6b4');
    });
  });
  // 대한민국역사박물관 자리의 유리 건물과, 그 북쪽의 낮은 관공서
  kit.within([88, 0, -262], 0, 1, () => {
    kit.box(56, 1, 58, 0, 0, 0, '#d8d3c8');
    kit.box(50, 3, 52, 2, 32, 0, '#f0eee8');
    kit.box(3, 32, 52, -20, 1, 0, '#e8e5dd');
  });
}

/* ---------- 산 ---------- */

// 북악산과 인왕산. 위로 갈수록 화강암이 드러난다.
function buildMountains(mergeGeometries, uniforms) {
  const peaks = [
    [20, -1420, 470, 330, 1.25], [-260, -1560, 420, 210, 1.1], [330, -1600, 460, 190, 1.1],
    [-880, -900, 420, 290, 1.15], [-760, -1230, 360, 200, 1], [-1050, -560, 380, 180, 1],
    [-300, -2150, 620, 420, 1.3], [260, -2300, 700, 470, 1.35], [900, -2100, 800, 260, 1], [-1300, -1900, 900, 300, 1.1],
  ];
  const heightAt = (x, z) => {
    let high = 0;
    peaks.forEach(([px, pz, wide, tall, sharp]) => {
      const far = Math.hypot(x - px, (z - pz) * 1.05) / wide;
      high = Math.max(high, tall * Math.max(1 - far, 0) ** sharp);
    });
    return high ? high * (1 + 0.16 * Math.sin(x * 0.021 + z * 0.013) * Math.sin(z * 0.031 - x * 0.017)) + 6 * Math.sin(x * 0.07) * Math.cos(z * 0.06) - 6 : -14;
  };
  const geometry = new THREE.PlaneGeometry(4200, 2300, 104, 58).rotateX(-Math.PI / 2).translate(-100, 0, -1880);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const [x, z] = [position.getX(i) + 14 * Math.sin(i * 12.9), position.getZ(i) + 14 * Math.sin(i * 7.3)];
    position.setXYZ(i, x, z > -760 && Math.abs(x) < 560 ? -14 : heightAt(x, z), z);
  }
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  const rough = new Float32Array(flat.attributes.position.count * 3).fill(1);
  flat.setAttribute('color', new THREE.BufferAttribute(rough, 3));
  const mesh = new THREE.Mesh(flat, streetMaterial(uniforms, {
    color: `
      float grain = hash(floor(vSpot.xz / 22.0));
      vec3 woods = uWoods * (0.8 + 0.4 * grain);
      vec3 granite = vec3(0.66, 0.62, 0.55) * (0.85 + 0.3 * grain);
      float bare = smoothstep(195.0, 300.0, vSpot.y + 70.0 * smoothNoise(vSpot.xz / 60.0) + (1.0 - vFace.y) * 80.0);
      diffuseColor.rgb = mix(woods, granite, bare * 0.85);`,
    snow: '0.8',
  }));
  return mesh;
}

/* ---------- 빌딩 ---------- */

// 이름 있는 건물 [x, z, 폭, 깊이, 높이, 벽 색, 창 모양]. 창 모양 0: 네모 창, 1: 가로로 긴 창, 2: 유리벽
const TOWERS = [
  [90, 22, 62, 46, 92, '#a5694c', 0], // 네거리의 붉은 벽돌빛 건물
  [87, -45, 50, 44, 66, '#dfe3e6', 1],
  [87, -100, 50, 44, 60, '#8fa6b5', 2],
  [87, -152, 50, 34, 78, '#c9c4b8', 0],
  [87, -205, 52, 40, 34, '#d9d2c2', 1],
  [90, -262, 44, 46, 30, '#7fa3b8', 2],
  [84, -322, 46, 46, 27, '#cfc9bc', 1],
  [-90, 24, 50, 44, 74, '#c2c7cc', 1],
  [-90, -28, 48, 34, 56, '#9fb2bf', 2],
  [-94, -172, 54, 40, 62, '#d6cdbb', 0],
  [-92, -228, 50, 44, 48, '#b7a894', 0],
  [-98, -304, 66, 62, 84, '#e6e4dd', 1], // 관청
  [-84, 128, 60, 48, 88, '#8c9fae', 2],
  [84, 128, 56, 48, 82, '#d9d5cb', 1],
  [-82, 192, 54, 52, 70, '#cbb79d', 0],
  [86, 192, 58, 52, 96, '#96aab8', 2],
];

function buildTowers(uniforms) {
  const list = TOWERS.map(([x, z, w, d, h, color, look]) => ({ x, z, w, d, h, color, look }));
  // 그 뒤로 도심을 채운다. 광장 양옆은 높고, 궁궐 쪽으로 갈수록 낮아진다.
  const walls = ['#d4cfc4', '#b9c3ca', '#c8b8a2', '#a9b8c2', '#dcdcd8', '#b08f78', '#8fa3b0'];
  let seed = 1;
  for (let x = -640; x <= 640; x += 50) {
    for (let z = -370; z <= 700; z += 52) {
      if (Math.abs(x) < 130 && z < 222) continue;
      if (Math.abs(x - 5) < 66) continue;
      if (z > 40 && z < 112) continue;
      seed += 3;
      if (scatter(seed) < 0.1) continue;
      const north = ease(60, -330, z);
      const h = mix(26 + 80 * scatter(seed + 1) ** 1.6, 9 + 14 * scatter(seed + 1), north * 0.9) * (z > 220 ? 1.15 : 1);
      list.push({
        x: x + 9 * (scatter(seed + 2) - 0.5), z: z + 9 * (scatter(seed + 5) - 0.5), w: 27 + 14 * scatter(seed + 7), d: 27 + 14 * scatter(seed + 8), h,
        color: walls[Math.floor(scatter(seed + 4) * walls.length)], look: Math.floor(scatter(seed + 6) * 3),
      });
    }
  }
  // 옥상 구조물도 같은 상자로 얹는다.
  const boxes = list.flatMap((tower, i) => {
    const { x, z, w, d, h, color } = tower;
    const top = { x: x + w * 0.16 * (scatter(i + 50) - 0.5), z: z - d * 0.1, w: w * 0.45, d: d * 0.4, h: 4 + 3 * scatter(i + 70), y: h, color, look: 3 };
    return [{ ...tower, y: 0 }, top, { x, z, w: w + 0.8, d: d + 0.8, h: 1.1, y: h - 0.5, color, look: 3 }];
  });
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
  box.setAttribute('color', new THREE.BufferAttribute(new Float32Array(box.attributes.position.count * 3).fill(1), 3));
  box.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(boxes.flatMap(({ w, h, d }) => [w, h, d])), 3));
  box.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(boxes.flatMap(({ look }, i) => [look, scatter(i * 7 + 3)])), 2));
  const mesh = new THREE.InstancedMesh(box, streetMaterial(uniforms, {
    vertexHead: 'attribute vec3 aSize; attribute vec2 aLook; varying vec3 vMetre; varying vec3 vWall; varying vec2 vLook; varying vec3 vHalf;',
    vertex: 'vMetre = position * aSize; vWall = normal; vLook = aLook; vHalf = aSize;',
    head: 'varying vec3 vMetre; varying vec3 vWall; varying vec2 vLook; varying vec3 vHalf;',
    color: `
      vec3 lamp = vec3(0.0);
      if (vLook.x < 2.5 && abs(vWall.y) < 0.5) {
        float along = abs(vWall.x) > 0.5 ? vMetre.z + vHalf.z * 0.5 : vMetre.x + vHalf.x * 0.5;
        vec2 cell = vLook.x < 0.5 ? vec2(3.1, 3.7) : vLook.x < 1.5 ? vec2(5.2, 3.8) : vec2(2.1, 3.9);
        vec2 at = vec2(along, vMetre.y - 4.6) / cell;
        vec2 id = floor(at), spot = fract(at);
        vec2 soft = fwidth(at) * 0.8 + 0.001;
        vec2 low = vLook.x < 0.5 ? vec2(0.2, 0.24) : vLook.x < 1.5 ? vec2(0.03, 0.34) : vec2(0.05, 0.1);
        vec2 high = 1.0 - (vLook.x < 0.5 ? vec2(0.2, 0.16) : vLook.x < 1.5 ? vec2(0.03, 0.12) : vec2(0.05, 0.06));
        vec2 open = smoothstep(low - soft, low + soft, spot) * (1.0 - smoothstep(high - soft, high + soft, spot));
        float average = (high.x - low.x) * (high.y - low.y);
        float pane = mix(open.x * open.y, average, smoothstep(0.35, 0.9, max(soft.x, soft.y)));
        pane *= step(4.6, vMetre.y) * step(vMetre.y, vHalf.y - 2.2);
        float seed = hash(id + vLook.yy * 91.0 + (abs(vWall.x) > 0.5 ? 17.0 : 0.0) + sign(vWall.x + vWall.z) * 5.0);
        // 창문에는 하늘이 비친다.
        vec3 glass = mix(vec3(0.12, 0.17, 0.23), mix(uSkyLow, uSkyTop, 0.5 + 0.4 * sin(vMetre.y * 0.05 + along * 0.03)), 0.34 + 0.2 * seed) * (0.8 + 0.3 * seed);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, pane);
        // 사무실은 층마다 몰려서 켜지고, 자정이 넘으면 거의 꺼진다.
        float busy = 0.25 + 0.5 * hash(vec2(id.y, vLook.y * 37.0));
        float on = step(seed, mix(busy, 0.07, uLate));
        vec3 warm = mix(vec3(1.0, 0.72, 0.38), vec3(0.86, 0.92, 1.0), step(0.6, hash(vec2(vLook.y, id.y * 0.37))));
        lamp = warm * pane * on * (0.55 + 0.5 * fract(seed * 17.0));
        // 1층 가게의 유리문
        if (vMetre.y < 4.2) {
          float shop = step(0.35, vMetre.y) * step(0.08, fract(along / 5.0)) * step(fract(along / 5.0), 0.92);
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.8, vec3(0.2, 0.25, 0.3), shop);
          lamp = vec3(1.0, 0.8, 0.52) * shop * mix(1.0, 0.35, uLate) * (0.7 + 0.5 * hash(vec2(floor(along / 5.0), vLook.y)));
        }
      }`,
    light: 'shine += lamp * uNight * 0.95;',
  }), boxes.length);
  const [matrix, tint] = [new THREE.Matrix4(), new THREE.Color()];
  boxes.forEach(({ x, y, z, w, h, d, color }, i) => {
    mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, tint.set(color));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/* ---------- 간판과 전광판 ---------- */

const SIGNS = [
  ['책방', '#1f5a48', '#fff'], ['커피', '#5b3a29', '#ffe9c4'], ['약국', '#f4f6f4', '#17803d'], ['김밥', '#e4572e', '#fff'],
  ['꽃집', '#f7d9e1', '#a8325a'], ['국수', '#f3e2b8', '#8a2f1d'], ['문구', '#2f63b8', '#fff'], ['빵', '#e9b04a', '#4a2d14'],
];

function buildSigns(uniforms) {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const c = canvas.getContext('2d');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '700 74px "Pretendard Variable", "Malgun Gothic", sans-serif';
  SIGNS.forEach(([text, back, ink], i) => {
    const [x, y] = [(i % 2) * 256, Math.floor(i / 2) * 128];
    c.fillStyle = back;
    c.fillRect(x, y, 256, 128);
    c.fillStyle = ink;
    c.fillText(text, x + 128, y + 68);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const [places, uvs, faces] = [[], [], []];
  const put = (x, y, z, w, h, side, k) => {
    const from = places.length / 3;
    // side가 1이면 동쪽을, -1이면 서쪽을 본다.
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
      places.push(x, y + (b * h) / 2, z - (side * a * w) / 2);
      uvs.push(((k % 2) + (a + 1) / 2) / 2, 1 - (Math.floor(k / 2) + (1 - b) / 2) / 4);
    });
    faces.push(from, from + 1, from + 2, from, from + 2, from + 3);
  };
  let k = 0;
  [-1, 1].forEach((side) => {
    TOWERS.filter(([tx, tz]) => Math.sign(tx) === -side && tz > -240 && tz < 40).forEach(([tx, tz, w, d]) => {
      const front = tx + (side * w) / 2 + side * 0.25;
      for (let z = tz - d / 2 + 6; z < tz + d / 2 - 4; z += 10) {
        put(front, 4.9, z, 5.2, 1.5, side, k % SIGNS.length);
        k += 3;
      }
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const plate = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', side: THREE.DoubleSide });
  group.add(new THREE.Mesh(geometry, plate));

  // 커다란 전광판: 색이 흐르는 화면
  const screen = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, fogColor: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime, uNight;
      varying vec2 vUv;
      void main() {
        vec2 at = vUv * vec2(4.0, 6.0);
        float t = uTime * 0.25;
        float scene = mod(floor(uTime / 7.0), 3.0);
        vec3 color;
        if (scene < 0.5) {
          float wave = sin(at.x * 1.6 + t * 5.0) + sin(at.y * 1.3 - t * 4.0) + sin((at.x + at.y) * 1.1 + t * 3.0);
          color = mix(vec3(0.09, 0.2, 0.62), vec3(0.2, 0.78, 0.82), 0.5 + 0.5 * sin(wave * 1.5 + t));
          color = mix(color, vec3(1.0, 0.72, 0.5), smoothstep(0.55, 0.95, sin(wave * 1.1 - t * 2.0)));
        } else if (scene < 1.5) {
          vec2 p = vec2(vUv.x - 0.5, (vUv.y - 0.5) * 1.5);
          float ring = sin(length(p) * 26.0 - uTime * 3.0);
          color = mix(vec3(0.05, 0.12, 0.45), vec3(1.0, 0.42, 0.55), smoothstep(-0.2, 0.2, ring));
        } else {
          float bar = floor(vUv.y * 9.0);
          float slide = fract(vUv.x + sin(bar * 1.7) * 0.4 + uTime * 0.12 * (mod(bar, 2.0) * 2.0 - 1.0));
          color = mix(vec3(0.98, 0.8, 0.25), vec3(0.1, 0.55, 0.5), step(0.5, slide));
        }
        // 가까이서만 전구 알갱이가 보인다. 멀면 무늬가 어른거려서 지운다.
        vec2 grid = vUv * vec2(80.0, 120.0);
        vec2 dots = abs(fract(grid) - 0.5);
        color *= mix(0.85 + 0.25 * step(max(dots.x, dots.y), 0.4), 1.0, smoothstep(0.12, 0.35, max(fwidth(grid.x), fwidth(grid.y))));
        gl_FragColor = vec4(color * mix(0.75, 1.15, uNight), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
  });
  [[58.6, 52, 30, 22, 40, -1], [-64.8, 44, 30, 26, 36, 1], [61.7, 36, -45, 24, 34, -1]].forEach(([x, y, z, w, h, side]) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY((side * Math.PI) / 2), screen);
    panel.position.set(x, y, z);
    group.add(panel);
  });

  // 광화문 현판: 검은 바탕에 금빛 글자
  const board = document.createElement('canvas');
  board.width = 512;
  board.height = 160;
  const b = board.getContext('2d');
  b.fillStyle = '#17150f';
  b.fillRect(0, 0, 512, 160);
  b.strokeStyle = '#7d3428';
  b.lineWidth = 14;
  b.strokeRect(7, 7, 498, 146);
  b.fillStyle = '#e8bf5a';
  b.font = '700 112px "Batang", "Nanum Myeongjo", "Noto Serif KR", serif';
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  ['門', '化', '光'].reverse().forEach((letter, i) => b.fillText(letter, 412 - i * 156, 86));
  const boardMap = new THREE.CanvasTexture(board);
  boardMap.colorSpace = THREE.SRGBColorSpace;
  boardMap.anisotropy = 8;
  const name = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.5), new THREE.MeshLambertMaterial({ map: boardMap, emissiveMap: boardMap, emissive: '#ffffff' }));
  name.position.set(-14, 17.1, STREET.gate + 4.3);
  name.rotation.x = 0.1;
  group.add(name);
  return { group, setNight(night) { plate.emissiveIntensity = 0.15 + night * 0.85; name.material.emissiveIntensity = night * 0.7; } };
}

/* ---------- 나무와 가로등 ---------- */

function buildTrees(mergeGeometries, uniforms) {
  const kit = streetKit();
  const bark = '#6e5a49';
  kit.tube(0.16, 0.26, 2.9, 0, 0, 0, bark, 6);
  const twigs = [[0.2, 2.5, 1.3, 4.6, 0.5], [2.2, 2.7, 1.2, 4.9, 0.42], [4.1, 2.4, 1.4, 4.4, 0.45], [5.4, 2.9, 0.7, 5.8, 0.4], [1.2, 3.0, 0.3, 6.3, 0.36]];
  twigs.forEach(([a, y, far, top, thick]) => {
    const tip = [Math.cos(a) * far, top, Math.sin(a) * far];
    kit.beam([0, y, 0], tip, thick * 0.32, bark);
    [-0.7, 0.7].forEach((bend) => kit.beam(tip.map((n, i) => n * (i === 1 ? 0.86 : 0.6)), [tip[0] + Math.cos(a + bend) * 0.9, top + 0.75, tip[2] + Math.sin(a + bend) * 0.9], 0.07, bark));
  });
  const first = kit.parts.length;
  // 잔가지는 겨울에만 보인다. 잎이 달리면 잎 덩어리 밖으로 삐져나와서 접어 넣는다.
  const isTwig = (i) => i > 0 && i < first && (i - 1) % 3 > 0;
  [[0, 5.4, 0, 1.75], [1.15, 4.5, 0.35, 1.25], [-0.95, 4.7, 0.75, 1.3], [-0.25, 4.35, -1.15, 1.25], [0.35, 6.6, 0.1, 1.15]].forEach(([x, y, z, r]) => {
    kit.add(new THREE.IcosahedronGeometry(r, 1), '#ffffff', x, y, z);
  });
  kit.parts.forEach((part, i) => {
    part.computeBoundingSphere();
    const { count } = part.attributes.position;
    const leaf = new Float32Array(count * 4); // [잎 1, 잔가지 -1, 나머지 0], 그 덩어리의 가운데
    if (i >= first || isTwig(i)) for (let k = 0; k < count; k += 1) leaf.set([i >= first ? 1 : -1, ...part.boundingSphere.center], k * 4);
    part.setAttribute('aLeaf', new THREE.BufferAttribute(leaf, 4));
  });
  const geometry = kit.finish(mergeGeometries);

  const { road, corner, cross } = STREET;
  const spots = [];
  for (let z = cross[1] + 16; z < corner[0] - 8; z += 13) {
    if (Math.abs(z + 190) < 8) continue;
    spots.push([47.4, z], [-48.6, z + 5]);
    if (Math.abs(z + 205) > 22 && Math.abs(z + 10) > 18) spots.push([0.2, z + 3]);
  }
  for (let z = corner[1] + 14; z < 330; z += 13) spots.push([road[1] + 3.2, z], [-46.5, z]);
  for (let i = 0; i < 46; i += 1) spots.push([-42.4 + 8 * scatter(i * 3 + 1), (i % 2 ? -168 : -348) + 118 * scatter(i * 3 + 2)]);
  for (let i = 0; i < 90; i += 1) spots.push([(i % 2 ? 1 : -1) * (24 + 150 * scatter(i * 5 + 1)) - 14, -480 - 260 * scatter(i * 5 + 2)]);
  const mesh = new THREE.InstancedMesh(geometry, streetMaterial(uniforms, {
    vertexHead: 'attribute vec4 aLeaf; varying float vLeaf;',
    vertex: `
      vLeaf = max(aLeaf.x, 0.0);
      transformed = mix(transformed, aLeaf.yzw, vLeaf * (1.0 - uLeafy) + max(-aLeaf.x, 0.0) * uLeafy);
      transformed.xz += vLeaf * 0.09 * vec2(sin(uTime * 1.3 + instanceMatrix[3].x), cos(uTime * 1.1 + instanceMatrix[3].z));`,
    head: 'varying float vLeaf;',
    color: 'if (vLeaf > 0.5) diffuseColor.rgb *= uLeaf * (0.8 + 0.05 * vSpot.y);',
    light: 'shine += vLeaf * diffuseColor.rgb * vec3(1.0, 0.72, 0.4) * uNight * 0.16;',
  }), spots.length);
  const [matrix, turn, tint] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Color()];
  const up = new THREE.Vector3(0, 1, 0);
  const lights = [];
  spots.forEach(([x, z], i) => {
    const size = 0.95 + 0.4 * scatter(i + 11);
    matrix.compose(new THREE.Vector3(x, 0.15, z), turn.setFromAxisAngle(up, scatter(i) * 6.3), new THREE.Vector3(size, size * (0.92 + 0.2 * scatter(i + 31)), size));
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, tint.setScalar(0.88 + 0.24 * scatter(i + 71)));
    // 겨울밤 가지에 감는 꼬마전구
    if (z > cross[1]) for (let k = 0; k < 44; k += 1) {
      const [angle, y, far, top] = twigs[k % twigs.length];
      const along = scatter(i * 41 + k);
      const bulb = k % 4 ? new THREE.Vector3(Math.cos(angle) * far * along, mix(y, top, along) + 0.24, Math.sin(angle) * far * along)
        : new THREE.Vector3(0.24 * Math.cos(k), 0.6 + 2 * along, 0.24 * Math.sin(k));
      lights.push(bulb.applyMatrix4(matrix));
    }
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, lights };
}

function buildLamps(mergeGeometries, uniforms) {
  const { corner, cross, road } = STREET;
  const spots = [];
  for (let z = cross[1] + 10; z < corner[0]; z += 27) spots.push([road[0] - 1.4, z, 1], [road[1] + 1.6, z, -1]);
  for (let z = corner[1] + 16; z < 320; z += 27) spots.push([road[1] + 1.6, z, -1], [-44, z, 1]);
  for (let z = -350; z < 40; z += 36) spots.push([-30, z, 0]);
  const kit = streetKit();
  const halos = [];
  spots.forEach(([x, z, side]) => {
    const tall = side ? 9.5 : 4.2;
    kit.tube(0.08, 0.13, tall, x, 0.1, z, '#4b525c', 6);
    if (side) {
      kit.beam([x, tall, z], [x + side * 2.4, tall + 0.5, z], 0.12, '#4b525c');
      kit.glow(2, () => kit.box(1.1, 0.14, 0.36, x + side * 2.6, tall + 0.36, z, '#ffe3b0'));
      halos.push([x + side * 2.6, tall + 0.3, z, 1]);
    } else {
      kit.glow(2, () => kit.box(0.42, 0.7, 0.42, x, tall, z, '#ffdca0'));
      kit.box(0.6, 0.1, 0.6, x, tall + 0.7, z, '#4b525c');
      halos.push([x, tall + 0.35, z, 0.7]);
    }
  });
  const poles = new THREE.Mesh(kit.finish(mergeGeometries), streetMaterial(uniforms));
  poles.castShadow = true;
  // 가로등 아래 바닥에 번지는 빛
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowPaint(uniforms, '#ffb866', 0.5), spots.length);
  const matrix = new THREE.Matrix4();
  halos.forEach(([x, , z, big], i) => pool.setMatrixAt(i, matrix.makeScale(19 * big, 1, 23 * big).setPosition(x, 0.26, z)));
  pool.frustumCulled = false;
  return { poles, pool, halos };
}

// 가운데가 밝고 가장자리로 갈수록 사라지는 빛 자국. 밤에만 보인다.
function glowPaint(uniforms, color, strength) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uColor: { value: new THREE.Color(color) } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uNight;
      varying vec2 vUv;
      void main() {
        float far = length(vUv - 0.5) * 2.0;
        float soft = pow(max(1.0 - far, 0.0), 1.8);
        gl_FragColor = vec4(uColor * soft * uNight * ${strength.toFixed(2)}, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

// 떠 있는 불빛 점들. places: [x, y, z, 크기]
function buildHalos(uniforms, places, color, { size = 3.4, twinkle = 0, winter = false } = {}) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places.flatMap(([x, y, z]) => [x, y, z]), 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(places.map(([, , , big = 1]) => big), 1));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uColor: { value: new THREE.Color(color) }, uPixels: uniforms.uPixels },
    vertexShader: `
      attribute float aSize;
      uniform float uPixels, uTime, uNight, uLeafy;
      varying float vBright;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(${size.toFixed(2)} * aSize * uPixels / -seen.z, 1.5, 220.0);
        float beat = fract(sin(dot(position, vec3(12.9, 78.2, 37.7))) * 4375.5);
        vBright = uNight * mix(1.0, 0.55 + 0.45 * sin(uTime * (1.5 + beat * 2.0) + beat * 40.0), ${twinkle.toFixed(2)}) * exp(seen.z / 420.0)${winter ? ' * (1.0 - uLeafy)' : ''};
        if (vBright < 0.01) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vBright;
      void main() {
        float far = length(gl_PointCoord - 0.5) * 2.0;
        float soft = pow(max(1.0 - far, 0.0), 2.4) * 0.55 + (1.0 - smoothstep(0.08, 0.2, far)) * 0.7;
        gl_FragColor = vec4(uColor * soft * vBright, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  points.frustumCulled = false;
  points.renderOrder = 4;
  return points;
}

/* ---------- 모두 세우기 ---------- */

function buildCity(scene, uniforms, mergeGeometries) {
  const ground = streetKit();
  layGround(ground);
  // 차가 다니는 길에는 눈이 거의 쌓이지 않는다.
  const { road, cross, corner } = STREET;
  const between = (axis, [from, to]) => `(vSpot.${axis} > ${from.toFixed(1)} && vSpot.${axis} < ${to.toFixed(1)})`;
  const floor = new THREE.Mesh(ground.finish(mergeGeometries), streetMaterial(uniforms, { snow: `(vSpot.y < 0.1 && (${between('z', cross)} || ${between('z', corner)} || (${between('x', road)} && vSpot.z > ${cross[0].toFixed(1)})) ? 0.12 : 0.85)` }));
  floor.receiveShadow = true;

  const kit = streetKit();
  buildAdmiral(kit);
  buildKing(kit);
  buildGate(kit);
  buildHalls(kit);
  const works = new THREE.Mesh(kit.finish(mergeGeometries), streetMaterial(uniforms));
  works.castShadow = true;
  works.receiveShadow = true;

  const signs = buildSigns(uniforms);
  const trees = buildTrees(mergeGeometries, uniforms);
  const lamps = buildLamps(mergeGeometries, uniforms);
  const bulbs = trees.lights.map(({ x, y, z }) => [x, y, z]);
  scene.add(
    floor, works, buildTowers(uniforms), buildMountains(mergeGeometries, uniforms), signs.group, trees.mesh, lamps.poles, lamps.pool,
    buildHalos(uniforms, lamps.halos, '#ffb35c'), buildHalos(uniforms, bulbs, '#ffcf7a', { size: 1, twinkle: 1, winter: true }),
  );
  return { setNight: signs.setNight };
}
