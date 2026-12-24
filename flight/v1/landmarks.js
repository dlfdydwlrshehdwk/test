// 코드로 만든 대표 랜드마크 11개. 나라마다 곁들이는 나머지는 landmarks-more.js에 있다. 바닥은 y=0, 정면은 +Z, 폭은 약 1
// 여기서는 조각만 만들고, 나라 땅 위에 올려 합치는 일은 countries.js가 한다. 색은 꼭짓점에 칠해서 한 번에 그린다.

// 조각을 모으는 도구 상자
function landmarkKit(THREE) {
  const parts = [];
  const stack = [new THREE.Matrix4()];
  const top = () => stack[stack.length - 1];
  const paint = new THREE.Color();
  const kit = {
    parts,
    // color는 색 하나, 또는 (x, y, z) → 색. 함수면 삼각형마다 한 색으로 칠한다.
    add(source, color, x = 0, y = 0, z = 0, turnY = 0) {
      const geometry = source.index ? source.toNonIndexed() : source;
      const { position } = geometry.attributes;
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      const colors = new Float32Array(position.count * 3);
      const isMix = typeof color === 'function';
      if (!isMix) paint.set(color);
      for (let i = 0; i < position.count; i += 3) {
        if (isMix) {
          const middle = ['getX', 'getY', 'getZ'].map((get) => (position[get](i) + position[get](i + 1) + position[get](i + 2)) / 3);
          paint.set(color(...middle));
        }
        for (let j = 0; j < 3; j += 1) paint.toArray(colors, (i + j) * 3);
      }
      const clean = new THREE.BufferGeometry();
      clean.setAttribute('position', position);
      clean.setAttribute('normal', geometry.attributes.normal);
      clean.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      clean.applyMatrix4(new THREE.Matrix4().makeRotationY(turnY).setPosition(x, y, z));
      clean.applyMatrix4(top());
      parts.push(clean);
    },
    // 안에서 만든 것을 통째로 옮기고 돌린다.
    within([x, y, z], turnY, scale, make) {
      const matrix = new THREE.Matrix4().makeRotationY(turnY).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z);
      stack.push(top().clone().multiply(matrix));
      make();
      stack.pop();
    },
    box(w, h, d, x, y, z, color, turnY = 0) {
      kit.add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, x, y, z, turnY);
    },
    tube(topRadius, bottomRadius, h, x, y, z, color, around = 14, turnY = 0) {
      const rows = typeof color === 'function' ? Math.max(Math.round(h * 40), 1) : 1; // 색 함수면 층마다 다른 색을 칠할 수 있게 나눈다.
      kit.add(new THREE.CylinderGeometry(topRadius, bottomRadius, h, around, rows).translate(0, h / 2, 0), color, x, y, z, turnY);
    },
    ball(r, x, y, z, color, around = 14) {
      kit.add(new THREE.SphereGeometry(r, around, Math.round(around * 0.7)), color, x, y, z);
    },
    // [반지름, 높이] 점들을 매끈하게 이어 돌린 모양
    spun(points, x, y, z, color, around = 20, steps = 18) {
      const curve = new THREE.SplineCurve(points.map(([r, h]) => new THREE.Vector2(r, h)));
      const profile = curve.getPoints(steps).map((p) => new THREE.Vector2(Math.max(p.x, 0.0001), p.y));
      kit.add(new THREE.LatheGeometry(profile, around), color, x, y, z);
    },
    beam(a, b, thick, color) {
      const from = new THREE.Vector3(...a);
      const way = new THREE.Vector3(...b).sub(from);
      const geometry = new THREE.BoxGeometry(thick, way.length(), thick).translate(0, way.length() / 2, 0);
      geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
      kit.add(geometry, color, ...a);
    },
    // 건물 밑에 까는 둥근 바닥
    ground(color, r = 0.6) {
      kit.tube(r, r * 1.02, 0.03, 0, -0.03, 0, color, 40);
    },
    // 높이 함수로 만든 땅
    land(r, height, color) {
      const geometry = new THREE.RingGeometry(0.001, r, 56, 26).rotateX(-Math.PI / 2).toNonIndexed();
      const { position } = geometry.attributes;
      for (let i = 0; i < position.count; i += 1) position.setY(i, height(position.getX(i), position.getZ(i)));
      geometry.deleteAttribute('normal');
      geometry.computeVertexNormals();
      kit.add(geometry, color);
    },
    // 가운데는 높고 처마 끝이 들리는 기와지붕
    tileRoof(w, d, h, ridge, lift, y, color) {
      const geometry = new THREE.PlaneGeometry(w, d, 36, 20).rotateX(-Math.PI / 2);
      const { position } = geometry.attributes;
      for (let i = 0; i < position.count; i += 1) {
        const x = Math.abs(position.getX(i));
        const z = Math.abs(position.getZ(i));
        const down = Math.max(z / (d / 2), (x - ridge / 2) / ((w - ridge) / 2), 0);
        const corner = ((x / (w / 2)) * (z / (d / 2))) ** 5;
        position.setY(i, h * Math.max(1 - down, 0) ** 1.35 + lift * corner);
      }
      geometry.computeVertexNormals();
      kit.add(geometry, color, 0, y, 0);
    },
    // 뾰족한 아치 구멍이 뚫린 벽
    archWall(w, h, d, archWidth, archHeight, color, inside, x, y, z) {
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, h).lineTo(-w / 2, h).closePath();
      const half = archWidth / 2;
      const hole = new THREE.Path();
      hole.moveTo(-half, 0.001).lineTo(-half, archHeight * 0.55)
        .quadraticCurveTo(-half, archHeight * 0.85, 0, archHeight)
        .quadraticCurveTo(half, archHeight * 0.85, half, archHeight * 0.55)
        .lineTo(half, 0.001)
        .closePath();
      shape.holes.push(hole);
      kit.add(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 8 }), color, x, y, z);
      kit.box(archWidth * 1.02, archHeight, d * 0.2, x, y, z + d * 0.1, inside);
    },
    // 낱개 삼각형으로 면을 만든다.
    triangles(vertices, color) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geometry.computeVertexNormals();
      kit.add(geometry, color);
    },
    // 높이 방향으로 잘게 나눈 상자. 층마다 다른 색을 칠할 수 있다.
    floors(w, h, d, x, y, z, color, turnY) {
      kit.add(new THREE.BoxGeometry(w, h, d, 1, Math.max(Math.round(h * 46), 1), 1).translate(0, h / 2, 0), color, x, y, z, turnY);
    },
  };
  return kit;
}

const LANDMARKS = {
  // 근정전: 두 단짜리 월대 위, 겹처마 기와지붕
  경복궁(kit) {
    const stone = '#cfcabf';
    const red = '#9e2f22';
    const green = '#2f7a62';
    const tile = '#46505c';
    kit.ground('#a59f90');
    kit.box(1, 0.055, 0.74, 0, 0, 0, stone);
    kit.box(0.84, 0.055, 0.6, 0, 0.055, 0, '#dad5ca');
    [[1, 0.74, 0.055], [0.84, 0.6, 0.11]].forEach(([w, d, y]) => {
      for (let i = 0; i <= 12; i += 1) {
        const x = (i / 12 - 0.5) * (w - 0.02);
        if (Math.abs(x) > 0.1) kit.box(0.012, 0.035, 0.012, x, y, d / 2 - 0.01, '#f0ece2');
      }
    });
    for (let i = 0; i < 5; i += 1) kit.box(0.16, 0.022 * (i + 1), 0.03, 0, 0, 0.43 - i * 0.03, '#e6e1d6');
    kit.box(0.56, 0.17, 0.32, 0, 0.11, 0, '#7f2a20');
    for (let i = 0; i < 6; i += 1) {
      const x = -0.3 + i * 0.12;
      kit.tube(0.013, 0.013, 0.17, x, 0.11, 0.19, red, 10);
      kit.tube(0.013, 0.013, 0.17, x, 0.11, -0.19, red, 10);
      if (i < 5) kit.box(0.09, 0.12, 0.01, x + 0.06, 0.115, 0.162, green);
    }
    kit.box(0.66, 0.03, 0.42, 0, 0.275, 0, green);
    kit.box(0.7, 0.012, 0.46, 0, 0.3, 0, '#c9663a');
    kit.tileRoof(0.88, 0.62, 0.15, 0.42, 0.05, 0.305, tile);
    kit.box(0.46, 0.1, 0.22, 0, 0.36, 0, red);
    kit.box(0.5, 0.03, 0.27, 0, 0.45, 0, green);
    kit.box(0.54, 0.012, 0.31, 0, 0.476, 0, '#c9663a');
    kit.tileRoof(0.7, 0.46, 0.18, 0.4, 0.05, 0.482, tile);
    kit.box(0.42, 0.022, 0.022, 0, 0.652, 0, '#e9e6dc');
    [-0.21, 0.21].forEach((x) => kit.box(0.022, 0.05, 0.03, x, 0.645, 0, '#e9e6dc'));
  },

  // 연꽃 봉오리 모양 탑 다섯 개
  '앙코르 와트'(kit) {
    const light = '#b39a78';
    const stone = '#94805f';
    const dark = '#5b4d3a';
    kit.ground('#3f6b4a');
    kit.tube(0.54, 0.54, 0.008, 0, 0, 0, '#3b6f86', 4, Math.PI / 4);
    kit.box(0.7, 0.03, 0.62, 0, 0, 0, '#5c7d4a');
    kit.box(0.09, 0.034, 0.2, 0, 0, 0.36, light);
    kit.box(0.66, 0.09, 0.54, 0, 0.03, -0.01, stone);
    for (let i = 0; i < 15; i += 1) {
      const x = -0.294 + i * 0.042;
      if (Math.abs(x) > 0.05) kit.box(0.02, 0.055, 0.006, x, 0.045, 0.262, dark);
    }
    kit.box(0.69, 0.02, 0.57, 0, 0.12, -0.01, light);
    kit.box(0.46, 0.11, 0.4, 0, 0.14, -0.02, stone);
    kit.box(0.49, 0.018, 0.43, 0, 0.25, -0.02, light);
    kit.box(0.3, 0.07, 0.28, 0, 0.268, -0.02, stone);
    for (let i = 0; i < 7; i += 1) kit.box(0.1, 0.03 * (i + 1) + 0.02, 0.022, 0, 0.05, 0.33 - i * 0.022, '#a58d6a');
    const tower = (x, z, y, size) => {
      kit.box(0.17 * size, 0.13 * size, 0.17 * size, x, y, z, stone);
      kit.box(0.06 * size, 0.09 * size, 0.19 * size, x, y, z, dark);
      for (let i = 0; i < 9; i += 1) {
        const k = i / 9;
        const r = 0.1 * size * Math.sqrt(1 - k * k) * (1 + 0.25 * k);
        kit.tube(r * 0.86, r, 0.036 * size, x, y + (0.13 + i * 0.036) * size, z, i % 2 ? stone : light, 12);
      }
      kit.tube(0.002, 0.022 * size, 0.07 * size, x, y + 0.45 * size, z, light, 8);
    };
    tower(0, -0.02, 0.33, 1);
    [[-0.18, 0.13], [0.18, 0.13], [-0.18, -0.17], [0.18, -0.17]].forEach(([x, z]) => tower(x, z, 0.24, 0.72));
    [-0.29, 0.29].forEach((x) => tower(x, 0.22, 0.12, 0.4));
    [[-0.44, 0.2], [0.44, 0.16], [-0.42, -0.22], [0.43, -0.24]].forEach(([x, z]) => {
      kit.tube(0.008, 0.01, 0.09, x, 0, z, '#6b4d33', 6);
      kit.ball(0.05, x, 0.12, z, '#3f7a45');
    });
  },

  // 산등성이를 따라 구불거리는 성벽과 망루
  만리장성(kit) {
    const line = (x) => 0.15 * Math.sin(x * 6.2 + 0.4);
    const ridge = (x) => 0.2 + 0.13 * Math.sin(x * 5.2 + 1.9) + 0.09 * x;
    const height = (x, z) => {
      const edge = Math.max(1 - (Math.hypot(x, z) / 0.6) ** 4, 0);
      const away = (z - line(x)) / 0.24;
      return edge * (ridge(x) * Math.exp(-away * away) + 0.03 + 0.03 * Math.sin(x * 17 + z * 9) * Math.sin(z * 14));
    };
    kit.ground('#4d6b3c');
    kit.land(0.6, height, (x, y, z) => ['#54793f', '#63874a', '#486c3a', '#6d8a4c'][Math.floor(Math.abs(Math.sin(x * 91 + z * 57) * 4)) % 4]);
    const brick = '#c3b08f';
    const place = (t) => {
      const x = -0.5 + t;
      return [x, height(x, line(x)) - 0.02, line(x)];
    };
    const steps = 34;
    for (let i = 0; i < steps; i += 1) {
      const a = place(i / steps);
      const b = place((i + 1) / steps);
      const turn = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]) + 0.006;
      kit.within([(a[0] + b[0]) / 2, Math.max(a[1], b[1]), (a[2] + b[2]) / 2], turn, 1, () => {
        kit.box(length, 0.1, 0.075, 0, -0.03, 0, i % 2 ? brick : '#b8a482');
        [-0.034, 0.034].forEach((z) => kit.box(length * 0.55, 0.022, 0.01, 0, 0.07, z, '#d6c5a4'));
      });
    }
    [0.12, 0.47, 0.86].forEach((t) => {
      const [x, y, z] = place(t);
      const turn = -Math.atan(0.93 * Math.cos(x * 6.2 + 0.4));
      kit.within([x, y, z], turn, 1, () => {
        kit.box(0.13, 0.2, 0.13, 0, -0.02, 0, '#bda987');
        [-0.035, 0.035].forEach((side) => kit.box(0.026, 0.04, 0.134, side, 0.1, 0, '#4a3d2c'));
        kit.box(0.15, 0.016, 0.15, 0, 0.18, 0, '#d6c5a4');
        [-1, -0.33, 0.33, 1].forEach((u) => [-1, 1].forEach((v) => {
          kit.box(0.024, 0.03, 0.014, u * 0.062, 0.196, v * 0.067, '#d6c5a4');
          kit.box(0.014, 0.03, 0.024, v * 0.067, 0.196, u * 0.062, '#d6c5a4');
        }));
      });
    });
  },

  // 광장을 둘러싼 세 개의 마드라사
  '레기스탄 광장'(kit) {
    const sand = '#d2b184';
    const blue = '#1f6fa8';
    const teal = '#27a3a8';
    kit.ground('#bfa67e');
    kit.box(0.42, 0.006, 0.42, 0, 0, 0.12, '#d9c7a3');
    const madrasa = (domes) => {
      kit.box(0.5, 0.17, 0.16, 0, 0, -0.08, sand);
      kit.box(0.5, 0.02, 0.165, 0, 0.17, -0.08, blue);
      [-0.19, -0.125, 0.125, 0.19].forEach((x) => [0.015, 0.09].forEach((y) => kit.box(0.04, 0.055, 0.006, x, y, 0.001, blue)));
      kit.archWall(0.2, 0.31, 0.05, 0.12, 0.24, '#c99f6b', '#174f7d', 0, 0, 0);
      kit.box(0.2, 0.022, 0.052, 0, 0.31, 0.025, teal);
      [-0.088, 0.088].forEach((x) => kit.box(0.014, 0.3, 0.004, x, 0.005, 0.051, teal));
      kit.box(0.17, 0.02, 0.004, 0, 0.27, 0.051, blue);
      [-0.265, 0.265].forEach((x) => {
        kit.tube(0.022, 0.03, 0.34, x, 0, -0.02, (px, py) => (Math.floor(py * 26) % 3 === 0 ? blue : sand), 12);
        kit.tube(0.034, 0.024, 0.03, x, 0.34, -0.02, teal, 12);
      });
      domes.forEach((x) => {
        kit.tube(0.05, 0.05, 0.07, x, 0.19, -0.08, blue, 18);
        kit.spun([[0.052, 0], [0.066, 0.03], [0.055, 0.075], [0.026, 0.11], [0.002, 0.14]], x, 0.26, -0.08,
          (px, py, pz) => (Math.floor((Math.atan2(pz, px) / Math.PI) * 10 + 20) % 2 ? teal : '#38bcc0'));
      });
    };
    kit.within([0, 0, -0.26], 0, 1, () => madrasa([-0.16, 0.16]));
    kit.within([-0.33, 0, 0.1], Math.PI / 2, 0.86, () => madrasa([0.16]));
    kit.within([0.33, 0, 0.1], -Math.PI / 2, 0.86, () => madrasa([-0.16, 0.16]));
  },

  // 세 갈래 날개가 나선으로 줄어드는 탑
  '부르즈 할리파'(kit) {
    const glass = (x, y) => (Math.floor(y * 46) % 4 === 0 ? '#6f8597' : '#b9cbd8');
    kit.ground('#b99f78');
    kit.tube(0.33, 0.33, 0.012, 0, 0, 0, '#3f8fa6', 36);
    kit.tube(0.3, 0.33, 0.03, 0, 0, 0, '#d8ccb4', 3, Math.PI / 6);
    for (let wing = 0; wing < 3; wing += 1) {
      const turn = (wing * Math.PI * 2) / 3 + Math.PI / 6;
      for (let step = 0; step < 6; step += 1) {
        const reach = 0.23 - step * 0.034;
        const h = 0.2 + step * 0.125 + wing * 0.042;
        const x = Math.cos(turn) * reach * 0.5;
        const z = -Math.sin(turn) * reach * 0.5;
        kit.floors(reach, h, 0.085 - step * 0.006, x, 0.03, z, glass, turn);
        kit.tube(0.04 - step * 0.003, 0.04 - step * 0.003, h, Math.cos(turn) * reach, 0.03, -Math.sin(turn) * reach, '#a9bfce', 12);
      }
    }
    kit.tube(0.034, 0.05, 0.98, 0, 0.03, 0, '#c4d4df', 12);
    kit.tube(0.016, 0.03, 0.17, 0, 1.01, 0, '#dbe6ee', 10);
    kit.tube(0.002, 0.012, 0.26, 0, 1.18, 0, '#eef4f8', 8);
  },

  // 양파 모양 돔이 모인 붉은 성당
  '성 바실리 대성당'(kit) {
    const brick = '#a8402e';
    const white = '#efe6d6';
    kit.ground('#8c8a86');
    kit.box(0.72, 0.05, 0.66, 0, 0, 0, white);
    kit.box(0.66, 0.1, 0.6, 0, 0.05, 0, brick);
    for (let i = 0; i < 7; i += 1) kit.box(0.045, 0.06, 0.006, -0.27 + i * 0.09, 0.06, 0.302, '#5d1f18');
    kit.box(0.69, 0.018, 0.63, 0, 0.15, 0, white);
    const tower = (x, z, r, h, first, second, swirl) => {
      kit.tube(r, r * 1.05, h, x, 0.15, z, brick, 8, Math.PI / 8);
      [0.35, 0.7, 1].forEach((k) => kit.tube(r * 1.14, r * 1.1, 0.014, x, 0.15 + h * k - 0.014, z, white, 8, Math.PI / 8));
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4;
        kit.box(r * 0.3, h * 0.2, 0.008, x + Math.sin(a) * r * 0.97, 0.15 + h * 0.74, z + Math.cos(a) * r * 0.97, '#4d1912', a);
      }
      kit.tube(r * 0.62, r * 0.75, r * 0.5, x, 0.15 + h, z, white, 12);
      const shape = [[0.6, 0], [0.98, 0.3], [1.12, 0.65], [0.95, 1.05], [0.55, 1.45], [0.2, 1.8], [0.03, 2.2]].map(([a, b]) => [a * r, b * r]);
      kit.spun(shape, x, 0.15 + h + r * 0.5, z, (px, py, pz) => {
        const around = (Math.atan2(pz, px) / Math.PI) * 6 + (py / r) * swirl;
        return Math.floor(around + 40) % 2 ? first : second;
      }, 24, 20);
      kit.tube(0.003, 0.004, r * 0.8, x, 0.15 + h + r * 2.6, z, '#f0c247', 6);
      kit.ball(0.009, x, 0.15 + h + r * 2.7, z, '#f0c247');
    };
    tower(-0.23, 0.2, 0.085, 0.2, '#2f8f5b', '#f0c247', 1.6);
    tower(0.23, 0.2, 0.085, 0.2, '#2c62b0', '#f3f1ea', 0);
    tower(-0.24, -0.19, 0.08, 0.24, '#c93a36', '#f3f1ea', 1.8);
    tower(0.24, -0.19, 0.08, 0.24, '#e0a030', '#2f8f5b', 0);
    tower(0, 0.24, 0.07, 0.15, '#c93a36', '#3a9a68', 2.2);
    tower(-0.31, 0, 0.066, 0.29, '#2c62b0', '#8fd0e0', 1.5);
    tower(0.31, 0, 0.066, 0.29, '#c93a36', '#f0c247', 1.5);
    // 가운데 뾰족탑
    kit.tube(0.11, 0.13, 0.38, 0, 0.15, 0, brick, 8, Math.PI / 8);
    [0.3, 0.42, 0.52].forEach((y) => kit.tube(0.135, 0.13, 0.016, 0, y, 0, white, 8, Math.PI / 8));
    kit.tube(0.03, 0.115, 0.32, 0, 0.535, 0, (x, y) => (y > 0.26 ? white : '#b84a35'), 8, Math.PI / 8);
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      kit.beam([Math.sin(a) * 0.12, 0.535, Math.cos(a) * 0.12], [Math.sin(a) * 0.032, 0.855, Math.cos(a) * 0.032], 0.009, white);
    }
    kit.spun([[0.03, 0], [0.046, 0.025], [0.04, 0.055], [0.012, 0.09], [0.002, 0.12]], 0, 0.86, 0, '#f0c247');
    kit.tube(0.003, 0.004, 0.09, 0, 0.96, 0, '#f0c247', 6);
  },

  // 네 다리가 위에서 하나로 모이는 철탑
  에펠탑(kit) {
    const iron = '#a87f55';
    const light = '#c39a6c';
    const half = (y) => 0.31 * Math.exp(-2.45 * y);
    const levels = [0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.53];
    kit.ground('#5d7f4c');
    kit.box(0.14, 0.004, 1.02, 0, 0, 0, '#cdbf9f');
    [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
      kit.box(0.15, 0.03, 0.15, sx * 0.265, 0, sz * 0.265, '#b9ad97');
      const corners = (y) => {
        const out = half(y);
        const inn = Math.max(out - 0.1 + y * 0.03, 0.002);
        return [[out, out], [inn, out], [inn, inn], [out, inn]].map(([a, b]) => [a * sx, y + 0.02, b * sz]);
      };
      for (let i = 0; i < levels.length - 1; i += 1) {
        const low = corners(levels[i]);
        const high = corners(levels[i + 1]);
        low.forEach((p, j) => {
          const k = (j + 1) % 4;
          kit.beam(p, high[j], 0.016, iron);
          kit.beam(p, high[k], 0.009, light);
          kit.beam(low[k], high[j], 0.009, light);
          kit.beam(high[j], high[k], 0.009, iron);
        });
      }
    }));
    const upper = [0.53, 0.61, 0.69, 0.77, 0.85, 0.93, 1.01, 1.09, 1.16];
    const square = (y) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [a * half(y), y + 0.02, b * half(y)]);
    for (let i = 0; i < upper.length - 1; i += 1) {
      const low = square(upper[i]);
      const high = square(upper[i + 1]);
      low.forEach((p, j) => {
        const k = (j + 1) % 4;
        kit.beam(p, high[j], 0.014, iron);
        kit.beam(p, high[k], 0.008, light);
        kit.beam(low[k], high[j], 0.008, light);
      });
    }
    // 다리 사이 아치
    for (let side = 0; side < 4; side += 1) {
      kit.within([0, 0.03, 0], (side * Math.PI) / 2, 1, () => {
        for (let i = 0; i < 12; i += 1) {
          const at = (k) => [Math.cos((k / 12) * Math.PI) * 0.2, Math.sin((k / 12) * Math.PI) * 0.17, half(0.13) - 0.005];
          kit.beam(at(i), at(i + 1), 0.013, light);
        }
      });
    }
    kit.box(0.43, 0.028, 0.43, 0, 0.215, 0, light);
    kit.box(0.4, 0.02, 0.4, 0, 0.243, 0, iron);
    kit.box(0.23, 0.026, 0.23, 0, 0.465, 0, light);
    kit.box(0.2, 0.018, 0.2, 0, 0.491, 0, iron);
    kit.box(0.06, 0.026, 0.06, 0, 1.17, 0, light);
    kit.tube(0.02, 0.026, 0.04, 0, 1.196, 0, iron, 10);
    kit.tube(0.002, 0.008, 0.14, 0, 1.23, 0, light, 6);
  },

  // 돌을 한 단씩 쌓은 피라미드 셋과 스핑크스
  피라미드(kit) {
    const shades = ['#d9b777', '#cfab69', '#e0c083', '#c9a262'];
    kit.ground('#cfae74');
    kit.land(0.6, (x, z) => Math.max(1 - (Math.hypot(x, z) / 0.6) ** 6, 0) * (0.012 + 0.01 * Math.sin(x * 9 + z * 5) + 0.006 * Math.sin(z * 17)), '#d8b981');
    const pyramid = (x, z, base, h, cap) => {
      const rows = Math.round(h / 0.026);
      for (let i = 0; i < rows; i += 1) {
        const w = base * (1 - i / rows);
        const color = cap && i > rows * 0.74 ? '#efe2c4' : shades[(i * 7) % 4];
        kit.box(w, h / rows + 0.001, w, x, 0.005 + (i * h) / rows, z, color);
      }
      kit.tube(0.001, base / rows / 1.6, h / rows, x, 0.005 + h, z, '#efe2c4', 4, Math.PI / 4);
    };
    pyramid(-0.17, -0.1, 0.56, 0.42, false);
    pyramid(0.25, -0.23, 0.44, 0.34, true);
    pyramid(0.4, 0.12, 0.2, 0.15, false);
    kit.within([0.06, 0.012, 0.36], 0.5, 1, () => {
      const c = '#c99f5e';
      kit.box(0.085, 0.06, 0.2, 0, 0, -0.06, c);
      kit.box(0.09, 0.05, 0.06, 0, 0, -0.14, '#bd9354');
      [-0.028, 0.028].forEach((x) => kit.box(0.024, 0.024, 0.11, x, 0, 0.08, '#d4ac6c'));
      kit.box(0.06, 0.075, 0.05, 0, 0.03, 0.03, c);
      kit.tube(0.026, 0.05, 0.065, 0, 0.08, 0.025, '#b98d4e', 4, Math.PI / 4);
      kit.ball(0.03, 0, 0.115, 0.036, '#d9b478');
    });
    [[-0.46, 0.2], [-0.4, 0.27]].forEach(([x, z]) => {
      kit.tube(0.006, 0.009, 0.1, x, 0.01, z, '#7d5b38', 6);
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        kit.beam([x, 0.11, z], [x + Math.cos(a) * 0.05, 0.095, z + Math.sin(a) * 0.05], 0.01, '#4f8a44');
      }
    });
  },

  // 별 모양 요새 위 받침대, 횃불을 든 구리빛 여신
  '자유의 여신상'(kit) {
    const copper = '#6fb7a0';
    const deep = '#559983';
    const stone = '#c8bda6';
    const { sin, cos, PI } = Math;
    kit.ground('#2f6d8c');
    kit.tube(0.44, 0.47, 0.03, 0, 0, 0, '#5f8a52', 28);
    [0, PI / 4].forEach((turn) => kit.box(0.46, 0.07, 0.46, 0, 0.03, 0, '#a99d86', turn));
    kit.box(0.3, 0.05, 0.3, 0, 0.1, 0, stone);
    kit.tube(0.13, 0.18, 0.24, 0, 0.15, 0, stone, 4, PI / 4);
    [0, 1, 2, 3].forEach((i) => kit.box(0.08, 0.1, 0.008, sin((i * PI) / 2) * 0.112, 0.21, cos((i * PI) / 2) * 0.112, '#7d725e', (i * PI) / 2));
    kit.box(0.23, 0.025, 0.23, 0, 0.385, 0, '#ddd3bd');
    // 주름진 옷
    const robe = [[0.09, 0], [0.095, 0.06], [0.08, 0.2], [0.074, 0.32], [0.08, 0.4], [0.05, 0.46], [0.026, 0.48]];
    kit.spun(robe, 0, 0.41, 0, (x, y, z) => (Math.floor((Math.atan2(z, x) / PI) * 9 + (y * 6) + 40) % 2 ? copper : deep), 18, 16);
    kit.beam([-0.07, 0.8, 0.04], [0.06, 0.5, 0.075], 0.03, copper);
    kit.tube(0.022, 0.026, 0.04, 0, 0.88, 0, copper, 10);
    kit.ball(0.042, 0, 0.945, 0.004, copper);
    kit.tube(0.047, 0.044, 0.018, 0, 0.965, 0, deep, 14);
    for (let i = 0; i < 7; i += 1) {
      const a = ((i - 3) / 3) * 1.25;
      kit.beam([sin(a) * 0.04, 0.975, cos(a) * 0.02], [sin(a) * 0.1, 0.985 + cos(a) * 0.055, cos(a) * 0.05], 0.009, copper);
    }
    // 횃불을 든 오른팔
    kit.beam([-0.06, 0.85, 0], [-0.115, 1.0, 0.012], 0.036, copper);
    kit.beam([-0.115, 0.99, 0.012], [-0.12, 1.13, 0.02], 0.027, copper);
    kit.tube(0.032, 0.012, 0.045, -0.12, 1.12, 0.02, deep, 10);
    kit.spun([[0.018, 0], [0.028, 0.025], [0.015, 0.06], [0.002, 0.09]], -0.12, 1.165, 0.02, '#ffc94a', 10, 8);
    // 왼팔과 서판
    kit.beam([0.062, 0.84, 0.01], [0.095, 0.72, 0.055], 0.034, copper);
    kit.within([0.092, 0.68, 0.085], -0.4, 1, () => kit.box(0.066, 0.115, 0.018, 0, 0, 0, '#86c9b3'));
  },

  // 계단밭 위 돌집들과 뒤로 솟은 봉우리
  마추픽추(kit) {
    const step = 0.034;
    const smooth = (x, z) => {
      const edge = Math.max(1 - (Math.hypot(x, z) / 0.6) ** 5, 0);
      const plateau = 0.27 * Math.exp(-((x / 0.42) ** 4)) * (1 / (1 + Math.exp((z - 0.17) * 16)));
      const peak = 0.6 * Math.exp(-(((x + 0.06) / 0.125) ** 2) - (((z + 0.36) / 0.13) ** 2));
      const small = 0.3 * Math.exp(-(((x - 0.24) / 0.11) ** 2) - (((z + 0.33) / 0.12) ** 2));
      return { edge, plateau, hill: Math.max(peak, small) };
    };
    const height = (x, z) => {
      const { edge, plateau, hill } = smooth(x, z);
      const terrace = Math.round(plateau / step) * step;
      const rough = hill > 0.05 ? 0.03 * Math.sin(x * 47) * Math.sin(z * 39 + x * 20) : 0;
      return edge * (Math.max(terrace, hill + rough) + 0.012);
    };
    kit.ground('#4b6e3a');
    kit.land(0.6, height, (x, y, z) => {
      const { plateau, hill } = smooth(x, z);
      if (hill > plateau) return Math.sin(x * 83 + z * 61) > 0.35 ? '#7c7c6c' : '#4c7340';
      const inStep = Math.abs(plateau / step - Math.floor(plateau / step) - 0.5);
      return inStep < 0.2 && z > 0 ? '#a69c86' : ['#6f9c4a', '#7dac54'][Math.round(plateau / step) % 2];
    });
    // 지붕 없이 박공만 남은 돌집
    const house = (x, z, w, d, turn) => {
      const y = height(x, z) - 0.004;
      const c = ['#b8ae98', '#a89e88', '#c4baa4'][Math.floor(Math.abs(x * 97)) % 3];
      kit.within([x, y, z], turn, 1, () => {
        kit.box(w, 0.04, 0.012, 0, 0, d / 2, c);
        kit.box(w, 0.04, 0.012, 0, 0, -d / 2, c);
        [-1, 1].forEach((side) => {
          kit.box(0.012, 0.04, d, (side * w) / 2, 0, 0, c);
          kit.box(0.012, 0.02, d * 0.62, (side * w) / 2, 0.04, 0, c);
          kit.box(0.012, 0.018, d * 0.26, (side * w) / 2, 0.06, 0, c);
        });
        kit.box(0.018, 0.028, 0.014, 0, 0, d / 2, '#4b4336');
      });
    };
    [[-0.28, -0.02], [-0.19, -0.06], [-0.28, -0.13], [-0.17, -0.16], [0.17, -0.04], [0.27, 0], [0.18, -0.13], [0.29, -0.11], [-0.24, 0.06], [0.22, 0.07]]
      .forEach(([x, z], i) => house(x, z, 0.075, 0.055, (i % 3) * 0.12 - 0.1));
    kit.box(0.17, 0.006, 0.26, 0, height(0, -0.05), -0.05, '#86b85c');
    kit.tube(0.035, 0.045, 0.05, -0.08, height(-0.08, 0.07), 0.08, '#c4baa4', 14);
  },

  // 겹겹이 선 조개껍데기 지붕
  '시드니 오페라 하우스'(kit) {
    const shellColor = (x, y, z) => (Math.floor((z + 1) * 60) % 5 === 0 ? '#ddd8cb' : '#f6f3ea');
    kit.ground('#2a6a92');
    // 뒤에서 한 점으로 모이고 앞이 크게 열린 지붕 하나
    const shell = (z, length, w, h) => {
      const rows = 14;
      const arc = 10;
      const spot = (t, s) => {
        const open = Math.sqrt(t);
        const side = Math.sign(s);
        const up = 1 - Math.abs(s);
        return [side * w * open * (1 - up ** 1.9), h * open * up ** 0.75, z + length * (t - 0.5) + length * 0.42 * up * t * t];
      };
      const vertices = [];
      const quad = (a, b, c, d) => vertices.push(...a, ...b, ...c, ...b, ...d, ...c);
      for (let i = 0; i < rows; i += 1) {
        for (let j = -arc; j < arc; j += 1) {
          // 가운데 능선에서 양쪽 면이 뾰족하게 만난다.
          const s = [j / arc, (j + 1) / arc].map((v) => (v === 0 ? (j < 0 ? -1e-6 : 1e-6) : v));
          quad(spot(i / rows, s[0]), spot(i / rows, s[1]), spot((i + 1) / rows, s[0]), spot((i + 1) / rows, s[1]));
        }
      }
      kit.triangles(vertices, shellColor);
      // 앞을 막는 유리
      const glass = [];
      for (let j = -arc; j < arc; j += 1) {
        const a = spot(0.86, j / arc || 1e-6);
        const b = spot(0.86, (j + 1) / arc || 1e-6);
        glass.push(...a, ...b, 0, 0, z + length * 0.36);
      }
      kit.triangles(glass, '#4c6478');
    };
    // 지붕이 겹치는 옆모습이 보이게 돌려놓는다.
    kit.within([0, 0, 0], 1.05, 1, () => {
      kit.box(0.84, 0.045, 0.62, 0, 0, 0, '#b08f76');
      kit.box(0.78, 0.045, 0.54, 0, 0.045, -0.01, '#c4a68c');
      for (let i = 0; i < 4; i += 1) kit.box(0.5, 0.02 * (i + 1), 0.02, 0, 0, 0.38 - i * 0.02, '#cdb39b');
      [[-0.19, 1, 0.1], [0.19, 0.84, -0.1]].forEach(([x, size, turn]) => {
        kit.within([x, 0.09, 0.02], turn, size, () => {
          shell(0.13, 0.2, 0.125, 0.25);
          shell(-0.01, 0.24, 0.155, 0.4);
          shell(-0.15, 0.2, 0.13, 0.27);
          kit.within([0, 0, -0.24], Math.PI, 1, () => shell(0, 0.14, 0.115, 0.2));
        });
      });
      kit.within([-0.36, 0.09, 0.2], 0.5, 0.42, () => {
        shell(0.05, 0.2, 0.125, 0.25);
        kit.within([0, 0, -0.12], Math.PI, 1, () => shell(0, 0.18, 0.12, 0.24));
      });
    });
  },
};
