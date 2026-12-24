// 일본·이탈리아·영국·인도의 랜드마크. 규칙은 landmarks-more.js와 같다: 바닥은 y=0, 정면은 +Z, 폭은 약 1

Object.assign(MORE_LANDMARKS, {
  /* ---------- 일본 ---------- */

  // 아래로 갈수록 완만해지는 능선과, 들쭉날쭉 흘러내린 눈
  후지산(kit) {
    const height = (x, z) => {
      const far = Math.min(Math.hypot(x, z) / 0.52, 1);
      const ridge = 1 + 0.05 * Math.sin(Math.atan2(z, x) * 9) * far;
      return Math.min(0.66 * (1 - far) ** 1.75 * ridge, 0.52 + 0.012 * Math.sin(Math.atan2(z, x) * 5));
    };
    kit.land(0.52, height, (x, y, z) => {
      const turn = Math.atan2(z, x);
      if (y > 0.27 + 0.05 * Math.sin(turn * 7) + 0.035 * Math.sin(turn * 13 + 1)) return '#f7f9fb';
      return y > 0.09 ? '#5b6f92' : '#5f8f58';
    });
  },

  도쿄타워(kit) {
    const red = '#e8502e';
    const white = '#f7f5f0';
    const half = (y) => 0.3 * (1 - y / 1.25) ** 1.7 + 0.022;
    const rows = 11;
    for (let i = 0; i < rows; i += 1) {
      const [a, b] = [(i / rows) * 1.12, ((i + 1) / rows) * 1.12];
      const [p, q] = [half(a), half(b)];
      const color = i % 4 === 3 ? white : red;
      SHAPES.corners((x, z) => kit.beam([x * p, a, z * p], [x * q, b, z * q], 0.05 - i * 0.0028, color));
      [[1, 0], [0, 1]].forEach(([u, v]) => [-1, 1].forEach((s) => {
        const at = (side, r, y) => [u ? side * r : s * r, y, v ? side * r : s * r];
        kit.beam(at(-1, p, a), at(1, q, b), 0.014, color);
        kit.beam(at(1, p, a), at(-1, q, b), 0.014, color);
        kit.beam(at(-1, q, b), at(1, q, b), 0.016, color);
      }));
    }
    kit.box(0.34, 0.1, 0.34, 0, 0, 0, '#d9d4ca');
    kit.box(0.26, 0.085, 0.26, 0, 0.5, 0, white);
    kit.box(0.264, 0.03, 0.264, 0, 0.53, 0, '#3f5a70');
    kit.tube(0.075, 0.06, 0.05, 0, 0.93, 0, white, 10);
    kit.tube(0.02, 0.028, 0.16, 0, 1.12, 0, white, 8);
    kit.tube(0.006, 0.016, 0.24, 0, 1.28, 0, red, 6);
  },

  오사카성(kit) {
    const wall = '#f6f2e8';
    const tile = '#4f8a78';
    const gold = '#e0b04a';
    kit.box(1, 0.02, 0.92, 0, 0, 0, '#8fae6a');
    kit.tube(0.5, 0.62, 0.2, 0, 0.02, 0, (x, y, z) => (Math.sin(x * 47 + y * 60) * Math.sin(z * 43 + y * 60) > 0 ? '#a49c8c' : '#8f8779'), 4, Math.PI / 4);
    [[0.6, 0.15], [0.48, 0.14], [0.36, 0.13], [0.26, 0.12]].reduce((y, [w, h], i) => {
      kit.box(w, h, w * 0.86, 0, y, 0, i === 3 ? '#2f3338' : wall);
      for (let k = -2; k <= 2; k += 1) kit.box(w * 0.08, h * 0.3, 0.008, k * w * 0.17, y + h * 0.3, w * 0.43, i === 3 ? gold : '#4a4f55');
      kit.within([0, y + h, 0], 0, 1, () => kit.tileRoof(w * 1.32, w * 1.18, i === 3 ? 0.17 : 0.1, w * 0.6, 0.035, -0.012, tile));
      if (i < 3) kit.within([0, y + h + 0.012, w * 0.36], 0, 1, () => {
        kit.gable(w * 0.46, 0.085, 0.16, 0, tile);
        kit.box(w * 0.1, 0.02, 0.006, 0, 0.01, 0.08, gold);
      });
      return y + h + 0.035;
    }, 0.22);
    [-1, 1].forEach((s) => kit.beam([s * 0.075, 1.0, 0], [s * 0.1, 1.07, 0], 0.022, gold));
  },

  금각사(kit) {
    const gold = '#e9b93c';
    const roof = '#5f4b3a';
    kit.tube(0.52, 0.52, 0.014, 0, 0, 0, '#4c8f9c', 24);
    kit.tube(0.52, 0.54, 0.024, 0, 0, -0.03, (x, y, z) => (z < -0.12 ? '#7fa45c' : '#4c8f9c'), 24);
    kit.box(0.52, 0.05, 0.4, 0, 0.014, 0, '#b9b2a2');
    kit.box(0.42, 0.13, 0.3, 0, 0.064, 0, '#f0e8d8');
    for (let i = 0; i <= 5; i += 1) [-1, 1].forEach((s) => kit.box(0.014, 0.13, 0.014, -0.22 + i * 0.088, 0.064, s * 0.17, '#6b4a33'));
    kit.box(0.5, 0.018, 0.38, 0, 0.194, 0, roof);
    kit.box(0.44, 0.17, 0.32, 0, 0.212, 0, gold);
    for (let i = -2; i <= 2; i += 1) kit.box(0.05, 0.1, 0.006, i * 0.08, 0.235, 0.161, '#b9862a');
    kit.tileRoof(0.54, 0.42, 0.08, 0.2, 0.03, 0.376, roof);
    kit.box(0.25, 0.18, 0.23, 0, 0.42, 0, gold);
    kit.box(0.07, 0.1, 0.006, 0, 0.47, 0.116, '#b9862a');
    kit.tileRoof(0.34, 0.32, 0.11, 0.02, 0.03, 0.592, roof);
    kit.beam([0, 0.69, 0], [0, 0.78, 0], 0.016, gold);
    kit.beam([-0.04, 0.81, 0], [0.05, 0.77, 0], 0.02, gold);
    [[-0.38, -0.28, 0.13], [0.4, -0.22, 0.12], [0.3, -0.36, 0.14], [-0.2, -0.4, 0.12]].forEach(([x, z, r]) => {
      kit.tube(0.014, 0.02, 0.16, x, 0, z, '#75543a', 6);
      kit.blob([r, r * 0.6, r], x, 0.21, z, '#3f7a52');
    });
  },

  // 바다에 서 있는 붉은 문
  '이쓰쿠시마 도리이'(kit) {
    const red = '#e2482b';
    [-1, 1].forEach((s) => {
      kit.tube(0.042, 0.058, 0.68, s * 0.31, 0, 0, red, 10);
      kit.tube(0.075, 0.08, 0.05, s * 0.31, 0, 0, '#5c5148', 10);
      [-1, 1].forEach((t) => {
        kit.tube(0.024, 0.03, 0.36, s * 0.31, 0, t * 0.17, red, 8);
        kit.box(0.07, 0.02, 0.07, s * 0.31, 0.36, t * 0.17, '#4a4f55');
      });
      kit.box(0.022, 0.03, 0.36, s * 0.31, 0.25, 0, red);
      kit.beam([0, 0.72, 0], [s * 0.54, 0.78, 0], 0.075, red);
      kit.beam([0, 0.775, 0], [s * 0.58, 0.845, 0], 0.05, '#4a4038');
    });
    kit.box(0.84, 0.05, 0.05, 0, 0.55, 0, red);
    kit.box(0.09, 0.12, 0.035, 0, 0.59, 0, '#3d6f62');
  },

  '삿포로 시계탑'(kit) {
    const wall = '#f4f3ee';
    const roof = '#c2473a';
    kit.box(1, 0.03, 0.8, 0, 0, 0, '#eef3f6');
    kit.box(0.72, 0.3, 0.44, 0, 0.03, 0, wall);
    kit.within([0, 0.33, 0], 0, 1, () => kit.gable(0.78, 0.17, 0.52, 0, roof));
    for (let i = -2; i <= 2; i += 1) [0.08, 0.21].forEach((y) => kit.box(0.06, 0.08, 0.008, i * 0.14, y, 0.221, '#4d6a5e'));
    kit.box(0.2, 0.66, 0.2, 0, 0.03, 0.2, wall);
    kit.box(0.09, 0.14, 0.01, 0, 0.03, 0.302, '#6b4a33');
    kit.box(0.24, 0.02, 0.24, 0, 0.69, 0.2, roof);
    kit.box(0.17, 0.15, 0.17, 0, 0.71, 0.2, wall);
    [[0, 0.086, 0], [0.086, 0, Math.PI / 2], [-0.086, 0, Math.PI / 2]].forEach(([x, z, turn]) => {
      kit.box(0.12, 0.12, 0.006, x, 0.725, 0.2 + z, '#fdfcf6', turn);
      kit.box(0.012, 0.05, 0.01, x, 0.785, 0.2 + z, '#23262b', turn);
      kit.box(0.04, 0.012, 0.01, x, 0.779, 0.2 + z, '#23262b', turn);
    });
    kit.tube(0.002, 0.15, 0.17, 0, 0.86, 0.2, roof, 4, Math.PI / 4);
    kit.box(0.5, 0.03, 0.14, 0, 0.03, 0.34, '#ffffff');
  },

  신칸센(kit) {
    const white = '#f7f8fa';
    const blue = '#2a62b8';
    kit.box(1.16, 0.03, 0.26, 0, 0, 0, '#a9a596');
    for (let i = 0; i < 14; i += 1) kit.box(0.03, 0.012, 0.22, -0.54 + i * 0.083, 0.03, 0, '#7d6a55');
    [-0.07, 0.07].forEach((z) => kit.box(1.16, 0.014, 0.014, 0, 0.042, z, '#6b7078'));
    [-0.34, 0.02].forEach((x) => {
      kit.box(0.35, 0.17, 0.18, x, 0.075, 0, white);
      kit.box(0.35, 0.03, 0.14, x, 0.245, 0, white);
      [-1, 1].forEach((s) => {
        kit.box(0.35, 0.026, 0.004, x, 0.115, s * 0.091, blue);
        for (let i = 0; i < 6; i += 1) kit.box(0.034, 0.04, 0.004, x - 0.135 + i * 0.054, 0.165, s * 0.091, '#2b3442');
      });
    });
    // 길게 뻗은 코
    kit.blob([0.36, 0.105, 0.09], 0.2, 0.165, 0, (x, y) => (y < 0.12 ? blue : white));
    kit.blob([0.12, 0.05, 0.062], 0.28, 0.232, 0, '#2b3442');
    kit.box(0.7, 0.04, 0.15, 0.02, 0.05, 0, '#3a3f47');
  },

  // 눈 쌓인 노천탕에 몸을 담근 원숭이들
  '온천 원숭이'(kit) {
    kit.tube(0.42, 0.42, 0.06, 0, 0, 0, '#7fc4c9', 20);
    SHAPES.around(15, (x, z, turn, i) => {
      const r = 0.09 + 0.035 * scatter(i + 3);
      kit.blob([r, r * 0.75, r], x * 0.45, 0.03, z * 0.45, i % 2 ? '#86827a' : '#736f69');
      if (z < 0.6) kit.blob([r * 0.8, r * 0.3, r * 0.8], x * 0.45, 0.03 + r * 0.62, z * 0.45, '#f7fafc');
    });
    [[-0.13, 0.06, 1, 0.2], [0.17, 0.0, 0.8, -0.3], [0.02, -0.2, 0.72, 0]].forEach(([x, z, size, turn]) => {
      kit.within([x, 0.04, z], turn, size, () => {
        const fur = '#a89a88';
        kit.blob([0.13, 0.15, 0.11], 0, 0.06, 0, fur);
        kit.blob([0.115, 0.115, 0.105], 0, 0.28, 0.01, fur);
        kit.blob([0.078, 0.078, 0.04], 0, 0.27, 0.095, '#e0705c');
        [-1, 1].forEach((s) => {
          kit.ball(0.013, s * 0.03, 0.29, 0.132, '#22252b', 8);
          kit.ball(0.026, s * 0.115, 0.29, 0.01, '#e0705c', 8);
          kit.beam([s * 0.12, 0.12, 0.04], [s * 0.07, 0.03, 0.14], 0.045, fur);
        });
        kit.blob([0.075, 0.03, 0.07], 0, 0.385, 0, '#f7fafc');
      });
    });
  },

  /* ---------- 이탈리아 ---------- */

  // 한쪽은 네 층, 무너진 쪽은 두 층
  콜로세움(kit) {
    const stone = '#dcc29a';
    const shade = '#6e543c';
    kit.tube(0.36, 0.36, 0.012, 0, 0, 0, '#cbb185', 28);
    const ring = (rx, rz, n, floorsAt, tall, deep) => SHAPES.around(n, (x, z, turn, i) => {
      const levels = floorsAt(i / n);
      const wide = ((Math.PI * 2) / n) * Math.max(rx, rz) * 1.03;
      kit.within([x * rx, 0, z * rz], Math.atan2(x / rx, z / rz), 1, () => {
        for (let k = 0; k < levels; k += 1) {
          kit.box(wide, tall, deep, 0, k * tall, 0, k % 2 ? '#e4cda8' : stone);
          kit.box(wide * 0.5, tall * (k === 3 ? 0.35 : 0.62), 0.008, 0, k * tall + tall * (k === 3 ? 0.35 : 0.1), deep / 2, shade);
          kit.box(wide, tall * 0.1, deep + 0.022, 0, (k + 1) * tall - tall * 0.1, 0, '#efdcbc');
        }
      });
    });
    ring(0.52, 0.44, 36, (at) => (at > 0.32 && at < 0.86 ? 4 : at > 0.28 && at < 0.9 ? 3 : 2), 0.105, 0.05);
    ring(0.42, 0.34, 28, (at) => (at > 0.3 && at < 0.88 ? 3 : 2), 0.09, 0.05);
    ring(0.32, 0.25, 22, () => 1, 0.1, 0.05);
    for (let i = -3; i <= 3; i += 1) kit.box(0.025, 0.05, 0.36 - Math.abs(i) * 0.05, i * 0.065, 0.012, 0, '#a98d66');
  },

  '피사의 사탑'(kit) {
    const marble = '#f3ede0';
    const lean = 0.085; // 한 층 올라갈 때마다 옆으로 밀리는 비율
    kit.box(1, 0.02, 0.74, 0, 0, 0, '#86b85c');
    const tower = (level, make) => kit.within([0.2 + level * lean, level, 0], 0, 1, make);
    tower(0.02, () => kit.tube(0.15, 0.155, 0.17, 0, 0, 0, marble, 18));
    for (let i = 0; i < 6; i += 1) {
      tower(0.19 + i * 0.125, () => {
        kit.tube(0.172, 0.172, 0.018, 0, 0, 0, '#d9d0bd', 18);
        kit.tube(0.122, 0.122, 0.112, 0, 0.018, 0, '#cfc4ae', 14);
        SHAPES.around(14, (x, z) => kit.tube(0.011, 0.011, 0.107, x * 0.155, 0.018, z * 0.155, '#fbf7ee', 5));
      });
    }
    tower(0.94, () => {
      kit.tube(0.172, 0.172, 0.02, 0, 0, 0, '#d9d0bd', 18);
      kit.tube(0.112, 0.115, 0.13, 0, 0.02, 0, marble, 14);
      SHAPES.around(6, (x, z, turn) => kit.box(0.045, 0.08, 0.01, x * 0.112, 0.035, z * 0.112, '#6e6252', turn));
      kit.tube(0.122, 0.122, 0.016, 0, 0.15, 0, '#d9d0bd', 14);
    });
    // 옆의 둥근 세례당
    kit.tube(0.19, 0.19, 0.2, -0.26, 0.02, 0, marble, 16);
    SHAPES.around(12, (x, z, turn) => kit.box(0.045, 0.11, 0.008, -0.26 + x * 0.19, 0.05, z * 0.19, '#b8ab93', turn));
    kit.tube(0.2, 0.2, 0.02, -0.26, 0.22, 0, '#d9d0bd', 16);
    kit.spun([[0.18, 0], [0.165, 0.09], [0.08, 0.19], [0.02, 0.25]], -0.26, 0.24, 0, '#b9583f', 16, 9);
    kit.ball(0.022, -0.26, 0.5, 0, '#e2b04a', 8);
  },

  '피렌체 두오모'(kit) {
    const wall = (x, y) => (Math.floor(y * 22) % 3 === 0 ? '#7f9a86' : '#f4eee2');
    const roof = '#c65f3c';
    kit.box(1.02, 0.02, 0.72, 0, 0, 0, '#d8cbb2');
    kit.floors(0.52, 0.26, 0.26, -0.2, 0.02, 0, wall);
    kit.within([-0.2, 0.28, 0], 0, 1, () => kit.gable(0.54, 0.08, 0.28, 0, roof));
    kit.floors(0.54, 0.16, 0.36, -0.2, 0.02, 0, wall);
    kit.tube(0.3, 0.31, 0.24, 0.22, 0.02, 0, wall, 8, Math.PI / 8);
    [[0.22, 0.3], [0.22, -0.3], [0.52, 0]].forEach(([x, z]) => {
      kit.tube(0.13, 0.13, 0.17, x, 0.02, z, wall, 8);
      kit.spun([[0.13, 0], [0.11, 0.06], [0.001, 0.13]], x, 0.19, z, roof, 8, 6);
    });
    kit.tube(0.235, 0.24, 0.15, 0.22, 0.26, 0, '#f4eee2', 8, Math.PI / 8);
    SHAPES.around(8, (x, z, turn) => kit.tube(0.035, 0.035, 0.01, 0.22 + x * 0.21, 0.33, z * 0.21, '#54606a', 8, turn));
    kit.spun([[0.25, 0], [0.24, 0.11], [0.18, 0.25], [0.09, 0.34], [0.035, 0.37]], 0.22, 0.41, 0, roof, 8, 12);
    SHAPES.around(8, (x, z) => [[0.25, 0, 0.24, 0.11], [0.24, 0.11, 0.18, 0.25], [0.18, 0.25, 0.09, 0.34], [0.09, 0.34, 0.035, 0.37]].forEach(([a, h, b, k]) => {
      kit.beam([0.22 + x * a, 0.41 + h, z * a], [0.22 + x * b, 0.41 + k, z * b], 0.016, '#f7f1e4');
    }));
    kit.tube(0.035, 0.045, 0.09, 0.22, 0.78, 0, '#f7f1e4', 8);
    kit.tube(0.002, 0.04, 0.07, 0.22, 0.87, 0, '#f7f1e4', 8);
    kit.ball(0.018, 0.22, 0.95, 0, '#e2b04a', 8);
    // 조토의 종탑
    kit.floors(0.13, 0.76, 0.13, -0.4, 0.02, 0.25, wall);
    [0.3, 0.46, 0.62].forEach((y) => kit.box(0.05, 0.09, 0.006, -0.4, y, 0.316, '#54606a'));
    kit.box(0.155, 0.025, 0.155, -0.4, 0.78, 0.25, '#f7f1e4');
  },

  // 바다 위의 집들, 리알토 다리, 곤돌라
  베네치아(kit) {
    kit.box(1.04, 0.01, 0.26, 0, 0.01, 0.02, '#3f9fae');
    [-1, 1].forEach((s) => {
      kit.box(0.36, 0.05, 0.84, s * 0.34, 0, -0.04, '#cdbf9f');
      [['#e08a5c', 0.24, -0.34], ['#e9c46a', 0.3, -0.17], ['#d96c5f', 0.22, 0.0], ['#efe0c4', 0.27, 0.17], ['#c98f8a', 0.2, 0.31]].forEach(([color, h, z], i) => {
        const tall = h + (s > 0 ? 0.04 * Math.sin(i * 3) : 0);
        kit.box(0.2, tall, 0.145, s * 0.38, 0.05, z, color);
        kit.within([s * 0.38, 0.05 + tall, z], 0, 1, () => kit.gable(0.22, 0.05, 0.16, 0, '#b4573d'));
        [0.05, 0.14].forEach((y) => [-0.035, 0.035].forEach((d) => kit.box(0.006, 0.05, 0.03, s * 0.278, 0.05 + y, z + d, '#4b5a52')));
      });
      kit.tube(0.008, 0.008, 0.2, s * 0.13, 0, 0.38, '#d8463c', 6);
    });
    // 다리: 가운데가 높은 아치와 지붕 덮인 가게
    for (let i = 0; i < 12; i += 1) {
      const x = -0.22 + (i + 0.5) * (0.44 / 12);
      const y = 0.13 + 0.12 * (1 - (x / 0.24) ** 2);
      kit.box(0.039, 0.05, 0.2, x, y - 0.02, 0, '#f3ece0');
      [-1, 1].forEach((s) => kit.box(0.039, 0.035, 0.014, x, y + 0.03, s * 0.095, '#fbf7ef'));
      if (i > 1 && i < 10) {
        kit.box(0.036, 0.075, 0.1, x, y + 0.03, 0, i % 2 ? '#efe5d2' : '#8a6a4a');
        kit.box(0.04, 0.018, 0.13, x, y + 0.105, 0, '#a7553d');
      }
    }
    [[-0.03, 0.27, 0.35], [0.05, 0.42, -0.2]].forEach(([x, z, turn]) => {
      kit.within([x, 0.02, z], turn, 1, () => {
        kit.blob([0.03, 0.022, 0.13], 0, 0.012, 0, '#22252b');
        kit.beam([0, 0.015, 0.11], [0, 0.075, 0.155], 0.012, '#22252b');
        kit.beam([0, 0.015, -0.11], [0, 0.055, -0.15], 0.012, '#22252b');
        kit.box(0.03, 0.016, 0.05, 0, 0.028, 0, '#c8413b');
        kit.box(0.016, 0.055, 0.014, 0, 0.03, -0.085, '#f1f1ee');
        kit.ball(0.012, 0, 0.095, -0.085, '#e8b88c', 6);
        kit.beam([0.01, 0.07, -0.085], [0.06, -0.01, -0.12], 0.005, '#8a5f34');
      });
    });
  },

  '밀라노 대성당'(kit) {
    const white = '#f6efe6';
    const trim = '#e3d6c8';
    kit.box(1, 0.03, 0.9, 0, 0, 0, '#cfc6b8');
    // 가운데가 높은 다섯 단 정면
    [[0.13, 0.5], [0.33, 0.4], [0.53, 0.32]].forEach(([w, h], i) => kit.box(w, h, 0.66 - i * 0.02, 0, 0.03, -0.06, i % 2 ? trim : white));
    kit.box(0.76, 0.22, 0.24, 0, 0.03, -0.14, white);
    const spire = (x, z, y, h) => {
      kit.box(0.032, h * 0.45, 0.032, x, y, z, trim);
      kit.tube(0.001, 0.024, h * 0.62, x, y + h * 0.45, z, white, 6);
    };
    [[-0.26, 0.35, 0.2], [-0.16, 0.42, 0.22], [-0.06, 0.52, 0.22], [0.06, 0.52, 0.22], [0.16, 0.42, 0.22], [0.26, 0.35, 0.2]].forEach(([x, y, h]) => {
      kit.box(0.034, y - 0.03, 0.05, x, 0.03, 0.27, trim);
      spire(x, 0.27, y, h);
    });
    for (let i = 0; i < 5; i += 1) [-1, 1].forEach((s) => {
      spire(s * 0.26, 0.15 - i * 0.12, 0.34, 0.17);
      spire(s * 0.16, 0.15 - i * 0.12, 0.42, 0.18);
      kit.box(0.006, 0.17, 0.05, s * 0.266, 0.1, 0.1 - i * 0.1, '#5d6a7a');
    });
    [[0, 0.16, 0.07], [-0.11, 0.12, 0.05], [0.11, 0.12, 0.05]].forEach(([x, h, w]) => kit.box(w, h, 0.008, x, 0.03, 0.276, '#6b5444'));
    kit.box(0.07, 0.1, 0.008, 0, 0.28, 0.272, '#5d6a7a');
    kit.tube(0.075, 0.1, 0.14, 0, 0.5, -0.14, white, 8);
    kit.tube(0.002, 0.06, 0.34, 0, 0.64, -0.14, white, 8);
    kit.ball(0.02, 0, 0.99, -0.14, '#e8bb4d', 8);
  },

  // 꼭대기가 파이고 용암이 고인 화산
  베수비오산(kit) {
    const height = (x, z) => {
      const far = Math.min(Math.hypot(x, z) / 0.52, 1);
      const turn = Math.atan2(z, x);
      const cone = 0.6 * (1 - far) ** 1.35 * (1 + 0.07 * Math.sin(turn * 7 + far * 6) * far * 2);
      return far < 0.17 ? 0.4 - (0.17 - far) * 0.9 : cone;
    };
    kit.land(0.52, height, (x, y, z) => {
      const [far, turn] = [Math.hypot(x, z), Math.atan2(z, x)];
      if (far < 0.062) return '#ff6a2a';
      if (far < 0.4 && Math.abs(Math.sin(turn * 1.5 + 0.6 + far * 1.5)) < 0.075) return '#f0572a';
      if (y > 0.2) return '#6d5a50';
      return y > 0.09 ? '#7e7058' : '#76994f';
    });
    [[0.02, 0.46, 0.05], [0.06, 0.54, 0.065], [0.13, 0.63, 0.08]].forEach(([x, y, r]) => kit.ball(r, x, y, 0, '#d9d6d2', 9));
  },

  트룰리(kit) {
    kit.box(0.94, 0.018, 0.7, 0, 0, 0, '#cbbb90');
    [[-0.24, 0.04, 0.21, 0.2], [0.13, 0.1, 0.19, 0.18], [-0.02, -0.18, 0.18, 0.21], [0.34, -0.12, 0.16, 0.17]].forEach(([x, z, r, h], i) => {
      kit.tube(r * 0.95, r, h, x, 0.018, z, '#fbf9f3', 14);
      kit.tube(0.02, r * 1.08, h * 1.5, x, h, z, (a, y) => (Math.floor(y * 40) % 2 ? '#8d8a85' : '#77746f'), 14);
      kit.ball(0.026, x, h * 2.5 + 0.02, z, '#fbf9f3', 8);
      if (i < 2) kit.box(0.075, 0.12, 0.01, x, 0.018, z + r * 0.98, '#5f7f8c');
    });
    [[-0.42, 0.24], [0.42, 0.22]].forEach(([x, z]) => {
      kit.tube(0.012, 0.016, 0.1, x, 0, z, '#75543a', 6);
      kit.ball(0.07, x, 0.15, z, '#7f9a5c', 8);
    });
  },

  /* ---------- 영국 ---------- */

  빅벤(kit) {
    const stone = '#d9b778';
    const dark = '#b8935a';
    const roof = '#4a5a62';
    kit.box(1, 0.03, 0.62, 0, 0, 0, '#9fb27c');
    kit.floors(0.17, 0.78, 0.17, -0.3, 0.03, 0.08, (x, y) => (Math.floor(y * 26) % 4 === 0 ? dark : stone));
    [-0.05, 0, 0.05].forEach((d) => [[d, 0.086, 0], [0.086, d, Math.PI / 2], [-0.086, d, Math.PI / 2]].forEach(([x, z, turn]) => kit.box(0.02, 0.56, 0.006, -0.3 + x, 0.12, 0.08 + z, '#8f6f45', turn)));
    kit.box(0.215, 0.21, 0.215, -0.3, 0.81, 0.08, stone);
    SHAPES.around(4, (x, z, turn) => {
      kit.within([-0.3 + x * 0.109, 0.915, 0.08 + z * 0.109], turn, 1, () => {
        kit.add(new THREE.CylinderGeometry(0.086, 0.086, 0.008, 20).rotateX(Math.PI / 2), '#e2b04a');
        kit.add(new THREE.CylinderGeometry(0.074, 0.074, 0.012, 20).rotateX(Math.PI / 2), '#fdfbf2');
        kit.box(0.012, 0.055, 0.006, 0, 0, 0.007, '#23262b');
        kit.beam([0, 0, 0.009], [0.036, 0.02, 0.009], 0.011, '#23262b');
      });
    });
    kit.box(0.235, 0.02, 0.235, -0.3, 1.02, 0.08, '#e2b04a');
    kit.tube(0.1, 0.16, 0.11, -0.3, 1.04, 0.08, roof, 4, Math.PI / 4);
    kit.box(0.13, 0.06, 0.13, -0.3, 1.15, 0.08, stone);
    kit.tube(0.002, 0.1, 0.24, -0.3, 1.21, 0.08, roof, 4, Math.PI / 4);
    kit.ball(0.014, -0.3, 1.46, 0.08, '#e2b04a', 8);
    // 옆으로 길게 붙은 국회의사당
    kit.box(0.62, 0.24, 0.24, 0.14, 0.03, 0, stone);
    kit.within([0.14, 0.27, 0], 0, 1, () => kit.gable(0.62, 0.08, 0.24, 0, roof));
    for (let i = 0; i < 8; i += 1) {
      const x = -0.13 + i * 0.077;
      kit.box(0.032, 0.14, 0.006, x, 0.08, 0.121, '#5b4a33');
      kit.box(0.018, 0.28, 0.02, x + 0.038, 0.03, 0.125, dark);
      kit.tube(0.001, 0.014, 0.06, x + 0.038, 0.31, 0.125, dark, 5);
    }
    kit.box(0.15, 0.46, 0.17, 0.44, 0.03, 0, stone);
    SHAPES.corners((x, z) => kit.tube(0.001, 0.022, 0.12, 0.44 + x * 0.065, 0.49, z * 0.075, roof, 6));
  },

  타워브리지(kit) {
    const stone = '#d6c8ab';
    const blue = '#5fa3cf';
    const roof = '#5a6872';
    kit.box(1.04, 0.012, 0.42, 0, 0, 0, '#4a93b0');
    [-1, 1].forEach((s) => {
      kit.box(0.24, 0.09, 0.3, s * 0.22, 0.01, 0, '#a89c86');
      kit.box(0.16, 0.5, 0.18, s * 0.22, 0.1, 0, stone);
      [0.24, 0.36, 0.47].forEach((y) => {
        kit.box(0.17, 0.014, 0.19, s * 0.22, y, 0, '#bfae8d');
        [-0.035, 0.035].forEach((x) => [-1, 1].forEach((t) => kit.box(0.028, 0.06, 0.006, s * 0.22 + x, y + 0.025, t * 0.091, '#4d5a66')));
      });
      kit.box(0.1, 0.1, 0.006, s * 0.22, 0.12, 0.091, '#5b5348');
      SHAPES.corners((x, z) => {
        kit.tube(0.024, 0.026, 0.54, s * 0.22 + x * 0.08, 0.1, z * 0.09, stone, 8);
        kit.tube(0.001, 0.03, 0.1, s * 0.22 + x * 0.08, 0.64, z * 0.09, roof, 8);
      });
      kit.tube(0.02, 0.12, 0.17, s * 0.22, 0.6, 0, roof, 4, Math.PI / 4);
      kit.tube(0.002, 0.012, 0.08, s * 0.22, 0.77, 0, '#e2b04a', 6);
      // 강둑 쪽 작은 탑과 늘어진 줄
      kit.box(0.09, 0.27, 0.16, s * 0.48, 0.01, 0, stone);
      kit.tube(0.01, 0.07, 0.07, s * 0.48, 0.28, 0, roof, 4, Math.PI / 4);
      [-0.075, 0.075].forEach((z) => {
        const line = (k) => [s * (0.3 + 0.15 * k), 0.47 - 0.26 * Math.sin((k * Math.PI) / 2) + 0.06 * k * k, z];
        for (let i = 0; i < 5; i += 1) {
          kit.beam(line(i / 5), line((i + 1) / 5), 0.02, blue);
          kit.beam([line(i / 5)[0], 0.15, z], line(i / 5), 0.007, '#e9f1f5');
        }
      });
      // 살짝 들린 도개교
      kit.beam([s * 0.14, 0.145, 0], [s * 0.012, 0.2, 0], 0.03, blue);
      [-0.05, 0.05].forEach((z) => kit.beam([s * 0.14, 0.15, z], [s * 0.012, 0.205, z], 0.028, '#e9f1f5'));
    });
    kit.box(0.24, 0.024, 0.15, -0.4, 0.135, 0, '#8a8f94');
    kit.box(0.24, 0.024, 0.15, 0.4, 0.135, 0, '#8a8f94');
    [-0.05, 0.05].forEach((z) => {
      kit.box(0.3, 0.035, 0.028, 0, 0.5, z, blue);
      kit.box(0.3, 0.012, 0.034, 0, 0.535, z, '#e9f1f5');
    });
  },

  스톤헨지(kit) {
    const stone = (i) => ['#a5a39b', '#96948c', '#b1aea4'][i % 3];
    kit.tube(0.5, 0.52, 0.012, 0, 0, 0, '#93bd62', 26);
    const slab = (r, turn, h, w, color) => kit.box(w, h, 0.07, Math.sin(turn) * r, 0.01, Math.cos(turn) * r, color, turn);
    const n = 16;
    for (let i = 0; i < n; i += 1) {
      const turn = (i / n) * Math.PI * 2;
      if (i === 2 || i === 3 || i === 12) continue;
      slab(0.42, turn, 0.24, 0.085, stone(i));
      if (![1, 2, 3, 6, 11, 12].includes(i)) {
        const middle = turn + Math.PI / n;
        kit.box(0.18, 0.05, 0.08, Math.sin(middle) * 0.415, 0.25, Math.cos(middle) * 0.415, stone(i + 1), middle);
      }
    }
    [Math.PI, Math.PI * 0.62, Math.PI * 1.38].forEach((turn, i) => {
      [-0.2, 0.2].forEach((d) => slab(0.22, turn + d * 1.5, 0.34, 0.09, stone(i)));
      kit.box(0.22, 0.055, 0.085, Math.sin(turn) * 0.215, 0.35, Math.cos(turn) * 0.215, stone(i + 1), turn);
    });
    [[0.3, 0.32, 0.5], [0.06, 0.12, 1.2]].forEach(([x, z, turn], i) => kit.box(0.2, 0.05, 0.08, x, 0.01, z, stone(i), turn));
  },

  '에든버러 성'(kit) {
    const stone = '#b3a48c';
    const roof = '#5b626b';
    kit.land(0.52, (x, z) => {
      const far = Math.hypot(x, z) / 0.52;
      return far > 0.98 ? 0 : 0.3 * Math.min((1 - far) * 2.6, 1) * (1 + 0.1 * Math.sin(x * 31) * Math.sin(z * 27));
    }, (x, y, z) => (y > 0.25 ? '#8fae68' : Math.sin(x * 40 + z * 33) > 0 ? '#7a746a' : '#696359'));
    const y = 0.27;
    kit.box(0.6, 0.1, 0.46, 0, y, 0, stone);
    SHAPES.battlement(kit, 0.6, 0.46, y + 0.1, stone, 0.035);
    kit.box(0.24, 0.24, 0.16, -0.12, y + 0.08, -0.08, '#c2b397');
    kit.within([-0.12, y + 0.32, -0.08], 0, 1, () => kit.gable(0.26, 0.09, 0.18, 0, roof));
    kit.box(0.14, 0.17, 0.26, 0.17, y + 0.08, -0.04, '#a99a82');
    kit.within([0.17, y + 0.25, -0.04], Math.PI / 2, 1, () => kit.gable(0.28, 0.08, 0.16, 0, roof));
    [[-0.3, 0.23, 0.08, 0.22], [0.3, 0.23, 0.07, 0.19], [0.02, 0.0, 0.055, 0.44]].forEach(([x, z, r, h]) => {
      kit.tube(r, r * 1.06, h, x, y, z, stone, 12);
      kit.tube(r * 1.15, r * 1.15, 0.03, x, y + h, z, '#c2b397', 12);
      kit.tube(0.002, r * 1.05, r * 1.5, x, y + h + 0.03, z, roof, 12);
    });
    [-0.19, -0.12, -0.05].forEach((x) => kit.box(0.03, 0.06, 0.006, x, y + 0.2, 0.001, '#3f4852'));
    kit.box(0.09, 0.09, 0.01, 0, y, 0.232, '#4b3a2c');
    kit.tube(0.005, 0.005, 0.2, -0.12, y + 0.4, -0.08, '#d9dcdf', 5);
    kit.box(0.11, 0.065, 0.005, -0.06, y + 0.53, -0.08, '#2a5fb0');
    kit.box(0.11, 0.012, 0.007, -0.06, y + 0.556, -0.08, '#ffffff');
  },

  // 물 위로 목과 등을 내민 괴물
  '네스호의 괴물'(kit) {
    const skin = '#4f9a7c';
    const belly = '#a9d3a3';
    kit.add(new THREE.CylinderGeometry(0.5, 0.52, 0.016, 28).scale(1.12, 1, 0.72).translate(0, 0.008, 0), '#3b7f9e');
    [[-0.05, 0.17, 0.13], [-0.27, 0.12, 0.09], [-0.43, 0.07, 0.055]].forEach(([x, r, h]) => {
      kit.blob([r * 0.8, h * 1.5, r * 0.55], x, 0.02, 0, skin);
      kit.beam([x, h * 1.4, 0], [x, h * 1.85, 0], r * 0.22, '#e0a94c');
    });
    const neck = (k) => [0.12 + 0.17 * Math.sin(k * 2.1), 0.02 + k * 0.46, 0];
    for (let i = 0; i <= 9; i += 1) {
      const [x, y] = neck(i / 9);
      kit.ball(0.088 - i * 0.0035, x, y, 0, skin, 10);
      kit.ball(0.06 - i * 0.002, x + 0.036, y, 0, belly, 8);
    }
    const [hx, hy] = neck(1);
    kit.blob([0.12, 0.078, 0.082], hx + 0.05, hy + 0.045, 0, skin);
    [-1, 1].forEach((s) => {
      kit.ball(0.024, hx + 0.045, hy + 0.105, s * 0.05, '#ffffff', 8);
      kit.ball(0.013, hx + 0.058, hy + 0.108, s * 0.066, '#22252b', 8);
      kit.beam([hx, hy + 0.1, s * 0.03], [hx - 0.02, hy + 0.17, s * 0.045], 0.017, '#e0a94c');
      kit.ball(0.008, hx + 0.158, hy + 0.06, s * 0.025, '#2f5f50', 6);
    });
    SHAPES.around(9, (x, z, turn, i) => {
      if (z < 0.5) kit.blob([0.06, 0.04 + 0.03 * scatter(i), 0.05], x * 0.57, 0, z * 0.38, i % 2 ? '#6f9a58' : '#8a8478');
    });
  },

  // 2층 버스와 빨간 전화부스
  '빨간 버스'(kit) {
    const red = '#d42f2c';
    const glass = '#2f3a47';
    kit.box(1, 0.02, 0.5, 0, 0, 0, '#6b7078');
    for (let i = -2; i <= 2; i += 1) kit.box(0.1, 0.003, 0.014, i * 0.2, 0.02, 0.18, '#f2f3f0');
    kit.box(0.6, 0.4, 0.2, -0.16, 0.06, -0.04, red);
    kit.box(0.58, 0.02, 0.18, -0.16, 0.46, -0.04, '#f3efe6');
    [0.13, 0.32].forEach((y) => {
      kit.box(0.006, 0.085, 0.16, 0.142, y, -0.04, glass);
      [-1, 1].forEach((s) => {
        for (let i = 0; i < 6; i += 1) kit.box(0.075, 0.085, 0.006, -0.4 + i * 0.094, y, -0.04 + s * 0.101, glass);
      });
    });
    [-1, 1].forEach((s) => {
      kit.box(0.6, 0.02, 0.004, -0.16, 0.26, -0.04 + s * 0.101, '#f3dc9a');
      [-0.35, 0.03].forEach((x) => kit.add(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12).rotateX(Math.PI / 2), '#22252b', x, 0.07, -0.04 + s * 0.095));
    });
    kit.within([0.36, 0.02, 0.02], 0.3, 1, () => {
      kit.box(0.17, 0.03, 0.17, 0, 0, 0, '#a8231f');
      kit.box(0.15, 0.36, 0.15, 0, 0.03, 0, red);
      SHAPES.around(4, (x, z, turn) => kit.within([x * 0.076, 0, z * 0.076], turn, 1, () => {
        [-0.034, 0.034].forEach((d) => [0.08, 0.16, 0.24].forEach((y) => kit.box(0.05, 0.062, 0.004, d, y, 0, '#cfe3ea')));
        kit.box(0.13, 0.026, 0.006, 0, 0.335, 0, '#fdfbf2');
      }));
      kit.box(0.17, 0.03, 0.17, 0, 0.39, 0, red);
      kit.within([0, 0.42, 0], 0, 1, () => kit.blob([0.08, 0.05, 0.08], 0, 0, 0, red));
    });
  },

  // 육각 돌기둥이 계단처럼 모인 해안
  '자이언츠 코즈웨이'(kit) {
    for (let i = -5; i <= 5; i += 1) {
      for (let k = -4; k <= 4; k += 1) {
        const [x, z] = [(i + (k % 2 ? 0.5 : 0)) * 0.092, k * 0.08];
        const far = Math.hypot(x, z * 1.2);
        if (far > 0.5) continue;
        const tall = 0.05 + 0.5 * Math.max(0.45 - far, 0) * (0.7 + 0.6 * scatter(i * 13 + k * 7 + 50));
        kit.tube(0.05, 0.05, tall, x, 0, z, ['#77746c', '#8a877d', '#68655e', '#7f8a6a'][Math.floor(scatter(i * 5 + k * 3 + 90) * 4)], 6);
      }
    }
  },

  /* ---------- 인도 ---------- */

  타지마할(kit) {
    const marble = '#f8f3ec';
    const trim = '#e2d6c8';
    const inside = '#8d8494';
    kit.box(1.04, 0.02, 1, 0, 0, 0.04, '#8db866');
    kit.box(0.1, 0.012, 0.3, 0, 0.02, 0.38, '#5fb3c9');
    [-1, 1].forEach((s) => {
      kit.box(0.03, 0.014, 0.3, s * 0.075, 0.02, 0.38, '#e6d6bd');
      for (let i = 0; i < 3; i += 1) kit.tube(0.001, 0.026, 0.11, s * 0.13, 0.02, 0.29 + i * 0.095, '#3f7a4c', 7);
    });
    kit.box(0.92, 0.06, 0.62, 0, 0.02, -0.08, marble);
    kit.within([0, 0.08, -0.08], 0, 1, () => {
      kit.box(0.42, 0.28, 0.42, 0, 0, 0, marble);
      kit.box(0.5, 0.28, 0.3, 0, 0, 0, marble);
      kit.box(0.3, 0.28, 0.5, 0, 0, 0, marble);
      SHAPES.around(4, (x, z, turn) => kit.within([x * 0.25, 0, z * 0.25], turn, 1, () => {
        kit.archWall(0.19, 0.33, 0.02, 0.11, 0.25, trim, inside, 0, 0, 0);
        [-0.125, 0.125].forEach((d) => [0.03, 0.155].forEach((y) => kit.box(0.036, 0.08, 0.006, d, y, 0.002, inside)));
      }));
      SHAPES.corners((x, z) => {
        kit.tube(0.05, 0.05, 0.06, x * 0.145, 0.28, z * 0.145, trim, 8);
        SHAPES.dome(kit, 0.052, x * 0.145, 0.34, z * 0.145, marble);
      });
      kit.tube(0.125, 0.13, 0.11, 0, 0.28, 0, trim, 20);
      SHAPES.dome(kit, 0.145, 0, 0.39, 0, marble);
    });
    SHAPES.corners((x, z) => {
      const [a, b] = [x * 0.42, -0.08 + z * 0.27];
      kit.tube(0.02, 0.028, 0.46, a, 0.08, b, marble, 10);
      [0.22, 0.36, 0.5].forEach((y) => kit.tube(0.036, 0.03, 0.014, a, y, b, trim, 10));
      SHAPES.dome(kit, 0.026, a, 0.54, b, marble);
    });
  },

  // 연못 한가운데의 금빛 사원
  황금사원(kit) {
    const gold = '#eab53a';
    const white = '#f6f1e6';
    kit.box(1.06, 0.03, 0.96, 0, 0, 0, white);
    kit.box(0.88, 0.006, 0.78, 0, 0.03, 0, '#4a9ab3');
    kit.box(0.09, 0.03, 0.36, 0, 0.03, 0.24, white);
    for (let i = 0; i < 6; i += 1) [-1, 1].forEach((s) => kit.box(0.01, 0.045, 0.01, s * 0.04, 0.06, 0.12 + i * 0.055, gold));
    kit.box(0.4, 0.035, 0.36, 0, 0.03, -0.08, white);
    kit.within([0, 0.065, -0.08], 0, 1, () => {
      kit.box(0.3, 0.1, 0.27, 0, 0, 0, '#fbf8f0');
      kit.box(0.3, 0.14, 0.27, 0, 0.1, 0, gold);
      kit.box(0.33, 0.016, 0.3, 0, 0.1, 0, '#c8912a');
      for (let i = -2; i <= 2; i += 1) {
        kit.box(0.032, 0.06, 0.006, i * 0.055, 0.02, 0.136, '#7a5a34');
        kit.box(0.032, 0.07, 0.006, i * 0.055, 0.135, 0.136, '#a8741f');
      }
      kit.box(0.33, 0.018, 0.3, 0, 0.24, 0, '#c8912a');
      SHAPES.corners((x, z) => {
        kit.tube(0.026, 0.028, 0.05, x * 0.135, 0.258, z * 0.12, gold, 8);
        SHAPES.dome(kit, 0.032, x * 0.135, 0.308, z * 0.12, gold);
      });
      kit.box(0.15, 0.07, 0.14, 0, 0.258, 0, gold);
      SHAPES.dome(kit, 0.078, 0, 0.328, 0, gold);
    });
    kit.box(0.2, 0.2, 0.08, 0, 0.03, 0.44, white);
    SHAPES.dome(kit, 0.05, 0, 0.23, 0.44, white);
    SHAPES.corners((x, z) => {
      kit.box(0.09, 0.12, 0.09, x * 0.47, 0.03, z * 0.42, white);
      SHAPES.dome(kit, 0.036, x * 0.47, 0.15, z * 0.42, white);
    });
  },

  // 벌집처럼 창이 빼곡한 분홍 궁전
  '하와 마할'(kit) {
    const pink = '#dc7f68';
    const pale = '#f3c9b4';
    kit.box(1.02, 0.03, 0.5, 0, 0, 0, '#cfa88a');
    [[11, 0.2], [11, 0.17], [7, 0.15], [5, 0.13], [3, 0.12]].reduce((y, [n, h], row) => {
      const wide = n * 0.086;
      kit.box(wide, h, 0.22 - row * 0.024, 0, y, -0.06, pink);
      for (let i = 0; i < n; i += 1) {
        const x = (i - (n - 1) / 2) * 0.086;
        const front = 0.05 - row * 0.012;
        kit.tube(0.034, 0.034, h * 0.86, x, y, front, pink, 6);
        kit.box(0.032, h * 0.42, 0.008, x, y + h * 0.22, front + 0.031, i % 2 ? '#7c3f35' : '#8d4a3d');
        kit.box(0.046, 0.008, 0.012, x, y + h * 0.68, front + 0.031, pale);
        kit.within([x, y + h * 0.86, front], 0, 1, () => kit.blob([0.04, 0.03, 0.036], 0, 0, 0, pale));
      }
      kit.box(wide + 0.012, 0.012, 0.23 - row * 0.024, 0, y + h - 0.006, -0.06, pale);
      return y + h;
    }, 0.03);
    [-0.09, 0, 0.09].forEach((x) => SHAPES.dome(kit, 0.028, x, 0.8, -0.02, pale));
  },

  '인도의 문'(kit) {
    const stone = '#d8b27a';
    const dark = '#5a4632';
    kit.box(1, 0.04, 0.5, 0, 0, 0, '#c3b59a');
    kit.within([0, 0.04, 0], 0, 1, () => {
      kit.archWall(0.36, 0.56, 0.24, 0.2, 0.42, stone, dark, 0, 0, -0.12);
      [-1, 1].forEach((s) => {
        kit.archWall(0.25, 0.36, 0.2, 0.12, 0.24, '#cfa66c', dark, s * 0.3, 0, -0.1);
        kit.box(0.26, 0.02, 0.23, s * 0.3, 0.36, 0, '#e6c795');
        [0.12, -0.12].forEach((z) => {
          kit.tube(0.034, 0.038, 0.62, s * 0.18, 0, z, stone, 8);
          kit.tube(0.05, 0.05, 0.018, s * 0.18, 0.62, z, '#e6c795', 8);
          SHAPES.dome(kit, 0.036, s * 0.18, 0.638, z, stone, '#b98d52');
        });
      });
      kit.box(0.4, 0.03, 0.27, 0, 0.56, 0, '#e6c795');
      kit.box(0.3, 0.05, 0.2, 0, 0.59, 0, stone);
      kit.within([0, 0.64, 0], 0, 1, () => kit.blob([0.12, 0.08, 0.1], 0, 0, 0, '#cfa66c'));
    });
  },

  '산치 대탑'(kit) {
    const stone = '#cda578';
    kit.tube(0.44, 0.46, 0.07, 0, 0, 0, '#b98f63', 26);
    SHAPES.around(26, (x, z) => kit.box(0.02, 0.07, 0.02, x * 0.43, 0.07, z * 0.43, '#d9b689'));
    kit.tube(0.44, 0.44, 0.014, 0, 0.13, 0, '#d9b689', 26);
    kit.spun([[0.35, 0], [0.36, 0.09], [0.3, 0.23], [0.16, 0.32], [0.09, 0.335]], 0, 0.07, 0, stone, 24, 12);
    kit.box(0.15, 0.06, 0.15, 0, 0.4, 0, '#d9b689');
    kit.tube(0.01, 0.01, 0.18, 0, 0.46, 0, '#8d6a45', 6);
    [[0.075, 0.5], [0.055, 0.56], [0.035, 0.61]].forEach(([r, y]) => kit.tube(r * 0.6, r, 0.016, 0, y, 0, '#d9b689', 12));
    SHAPES.around(4, (x, z, turn) => kit.within([x * 0.5, 0, z * 0.5], turn, 1, () => {
      [-0.075, 0.075].forEach((d) => kit.box(0.03, 0.3, 0.03, d, 0, 0, '#e0c096'));
      [0.2, 0.26, 0.32].forEach((y) => kit.box(0.25, 0.022, 0.034, 0, y, 0, '#e0c096'));
    }));
  },

  // 색색의 조각이 층층이 붙은 탑문
  '미나크시 사원'(kit) {
    const colors = ['#4fa3a5', '#e07a5f', '#f2c14e', '#7ea65a', '#d9618c', '#5b8fd0'];
    kit.box(1, 0.03, 0.8, 0, 0, 0, '#cdb892');
    const gate = (x, z, size, rows) => kit.within([x, 0.03, z], 0, size, () => {
      kit.box(0.5, 0.18, 0.32, 0, 0, 0, '#d8c7a4');
      kit.box(0.1, 0.14, 0.01, 0, 0, 0.16, '#4b3a2c');
      for (let k = 0; k < rows; k += 1) {
        const w = 0.46 - k * (0.24 / rows);
        const d = 0.29 - k * (0.15 / rows);
        const y = 0.18 + k * 0.09;
        kit.box(w, 0.08, d, 0, y, 0, colors[k % 6]);
        kit.box(w + 0.03, 0.014, d + 0.03, 0, y + 0.076, 0, '#efe0bf');
        const n = Math.max(7 - Math.floor(k / 2), 4);
        for (let i = 0; i < n; i += 1) [-1, 1].forEach((s) => kit.box(0.026, 0.058, 0.026, ((i + 0.5) / n - 0.5) * w, y + 0.006, (s * d) / 2, colors[(i + k * 2 + 1) % 6]));
      }
      const top = 0.18 + rows * 0.09;
      kit.add(new THREE.CylinderGeometry(0.075, 0.075, 0.26, 12).rotateZ(Math.PI / 2), '#e8b64c', 0, top + 0.03, 0);
      [-0.1, 0, 0.1].forEach((d) => kit.tube(0.001, 0.014, 0.07, d, top + 0.1, 0, '#f6d774', 6));
    });
    gate(0.02, 0.18, 1, 8);
    gate(-0.3, -0.22, 0.62, 6);
    gate(0.32, -0.22, 0.62, 6);
    kit.box(0.3, 0.14, 0.24, 0, 0.03, -0.2, '#d8c7a4');
  },

  '마하보디 사원'(kit) {
    const stone = '#c9ae84';
    const rows = 11;
    kit.box(0.9, 0.03, 0.9, 0, 0, 0, '#a7b777');
    kit.box(0.6, 0.18, 0.6, 0, 0.03, 0, '#b99c70');
    for (let i = -2; i <= 2; i += 1) SHAPES.around(4, (x, z, turn) => kit.within([x * 0.301, 0.07, z * 0.301], turn, 1, () => kit.box(0.055, 0.1, 0.006, i * 0.1, 0, 0, '#6b5338')));
    const spire = (x, z, w, y, h) => {
      for (let i = 0; i < rows; i += 1) {
        const k = i / rows;
        kit.box(w * (1 - k * 0.72), (h / rows) * 0.82, w * (1 - k * 0.72), x, y + k * h, z, i % 2 ? '#d8c096' : stone);
        kit.box(w * (1 - k * 0.72) * 0.92, h / rows, w * (1 - k * 0.72) * 0.92, x, y + k * h, z, '#8f7550');
      }
      kit.ball(w * 0.17, x, y + h + w * 0.08, z, stone, 10);
      kit.tube(0.001, w * 0.08, w * 0.5, x, y + h + w * 0.18, z, '#e2b04a', 8);
    };
    spire(0, 0, 0.36, 0.21, 0.72);
    SHAPES.corners((x, z) => spire(x * 0.23, z * 0.23, 0.11, 0.21, 0.2));
    kit.box(0.1, 0.13, 0.02, 0, 0.03, 0.3, '#4b3a2c');
  },

  // 축제 때처럼 꾸민 코끼리
  '꽃단장 코끼리'(kit) {
    const skin = '#8b929b';
    const red = '#cf3550';
    const gold = '#edbe4a';
    [[-0.17, -0.09], [-0.17, 0.09], [0.14, -0.09], [0.14, 0.09]].forEach(([x, z]) => {
      kit.tube(0.062, 0.068, 0.3, x, 0, z, skin, 10);
      kit.tube(0.07, 0.07, 0.03, x, 0.05, z, gold, 10);
    });
    kit.blob([0.3, 0.2, 0.19], -0.02, 0.4, 0, skin);
    kit.blob([0.15, 0.16, 0.14], 0.33, 0.5, 0, skin);
    [-1, 1].forEach((s) => {
      kit.blob([0.05, 0.14, 0.12], 0.28, 0.48, s * 0.2, '#a2a8b0');
      kit.blob([0.03, 0.09, 0.075], 0.302, 0.48, s * 0.215, '#e79aa9');
      kit.ball(0.017, 0.445, 0.54, s * 0.08, '#22252b', 8);
      kit.beam([0.42, 0.4, s * 0.075], [0.56, 0.36, s * 0.095], 0.026, '#fbf5e6');
    });
    [[0.44, 0.46], [0.51, 0.36], [0.53, 0.25], [0.51, 0.15], [0.56, 0.08]].reduce((from, to, i) => {
      kit.beam([...from, 0], [...to, 0], 0.075 - i * 0.008, skin);
      return to;
    });
    // 등에 덮은 천과 가마
    kit.blob([0.2, 0.208, 0.2], -0.04, 0.405, 0, red);
    [-1, 1].forEach((s) => {
      kit.box(0.34, 0.03, 0.012, -0.04, 0.33, s * 0.193, gold);
      for (let i = 0; i < 6; i += 1) kit.ball(0.014, -0.18 + i * 0.056, 0.315, s * 0.198, ['#4fa3a5', '#f2c14e'][i % 2], 6);
    });
    kit.box(0.2, 0.05, 0.18, -0.04, 0.6, 0, gold);
    SHAPES.corners((x, z) => kit.tube(0.009, 0.009, 0.17, -0.04 + x * 0.085, 0.64, z * 0.075, gold, 6));
    kit.within([-0.04, 0.81, 0], 0, 1, () => SHAPES.dome(kit, 0.12, 0, 0, 0, red));
    kit.blob([0.075, 0.03, 0.08], 0.37, 0.635, 0, red);
    kit.ball(0.024, 0.455, 0.6, 0, gold, 8);
    kit.beam([-0.3, 0.46, 0], [-0.37, 0.24, 0], 0.022, skin);
  },
});
