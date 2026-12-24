// 코드로 만든 여객기 3D 모델. 길이 약 1, 앞은 +Z, 위는 +Y, 왼쪽은 +X
// buildPlane(THREE)가 돌려주는 것: { object, setLivery(이름), setGear(0~1), setLights(시간, 착륙등 밝기) }

const PLANE_WHEEL_BOTTOM = 0.118; // 비행기 중심에서 바퀴 바닥까지

// 출발지마다 다른 비행기 색. 그 나라 항공사 분위기만 따온 것이고 로고나 이름은 넣지 않았다.
// body 동체 위, belly 동체 아래, tail 꼬리, tip 날개 끝, engine 엔진, line 옆줄(없으면 null)
// sweep이 true면 꼬리 색이 동체까지 내려온다. fin은 꼬리날개 그림(c 그리는 도구, 크기 256)
const LIVERIES = {
  대한민국: {
    body: '#8ccbe8', belly: '#d9dde2', tail: '#8ccbe8', tip: '#2b6cb8', engine: '#d9dde2', line: '#f4f6f8', sweep: false,
    fin(c) {
      // 빨강과 파랑이 맞물린 동그라미
      c.translate(128, 120);
      c.rotate(-0.35);
      const half = (color, from) => {
        c.fillStyle = color;
        c.beginPath();
        c.arc(0, 0, 62, from, from + Math.PI);
        c.fill();
      };
      half('#d8283c', Math.PI);
      half('#1f4fa3', 0);
      [['#d8283c', -31], ['#1f4fa3', 31]].forEach(([color, x]) => {
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, 0, 31, 0, Math.PI * 2);
        c.fill();
      });
    },
  },
  일본: {
    body: '#fafafa', belly: '#e3e5e8', tail: '#fafafa', tip: '#c8202c', engine: '#f1f2f4', line: '#c8202c', sweep: false,
    fin(c) {
      // 떠오르는 해와 벚꽃잎
      c.fillStyle = '#c8202c';
      c.beginPath();
      c.arc(128, 128, 58, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fbd9e2';
      for (let i = 0; i < 5; i += 1) {
        const turn = (i / 5) * Math.PI * 2 - Math.PI / 2;
        c.beginPath();
        c.ellipse(128 + Math.cos(turn) * 22, 128 + Math.sin(turn) * 22, 19, 12, turn, 0, Math.PI * 2);
        c.fill();
      }
    },
  },
  이탈리아: {
    body: '#f5f6f4', belly: '#dfe3e0', tail: '#0f7a4a', tip: '#c9303a', engine: '#eef1ee', line: '#0f7a4a', sweep: true,
    fin(c) {
      [['#f7f7f4', 40], ['#c9303a', 130]].forEach(([color, x]) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x, 256);
        c.lineTo(x + 90, 0);
        c.lineTo(x + 180, 0);
        c.lineTo(x + 90, 256);
        c.fill();
      });
    },
  },
  영국: {
    body: '#f7f8fa', belly: '#1d3a78', tail: '#1d3a78', tip: '#c8283a', engine: '#1d3a78', line: '#c8283a', sweep: false,
    fin(c) {
      [['#ffffff', 46], ['#c8283a', 22]].forEach(([color, wide]) => {
        c.strokeStyle = color;
        c.lineWidth = wide;
        c.beginPath();
        c.moveTo(-10, 40);
        c.lineTo(266, 216);
        c.moveTo(-10, 216);
        c.lineTo(266, 40);
        c.moveTo(128, 0);
        c.lineTo(128, 256);
        c.moveTo(0, 128);
        c.lineTo(256, 128);
        c.stroke();
      });
    },
  },
  인도: {
    body: '#fbf6ec', belly: '#b3262e', tail: '#b3262e', tip: '#e8902f', engine: '#b3262e', line: '#e2a83a', sweep: true,
    fin(c) {
      // 살이 많은 바퀴
      c.translate(128, 128);
      c.strokeStyle = '#f2c14e';
      c.lineWidth = 12;
      c.beginPath();
      c.arc(0, 0, 66, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = 6;
      for (let i = 0; i < 12; i += 1) {
        const turn = (i / 12) * Math.PI * 2;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(Math.cos(turn) * 64, Math.sin(turn) * 64);
        c.stroke();
      }
    },
  },
  캄보디아: {
    body: '#f6f4f7', belly: '#e4dfe8', tail: '#4b2a86', tip: '#4b2a86', engine: '#f1eef4', line: '#d6a53a', sweep: true,
    fin(c) {
      [['#d6a53a', 0], ['#c43a8e', 34]].forEach(([color, shift]) => {
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(120 + shift, 150 - shift, 96 - shift, 30, -0.75, 0, Math.PI * 2);
        c.fill();
      });
    },
  },
  중국: {
    body: '#f7f7f6', belly: '#d6d9dd', tail: '#f7f7f6', tip: '#d3202f', engine: '#eceef0', line: '#d3202f', sweep: false,
    fin(c) {
      c.fillStyle = '#d3202f';
      c.beginPath();
      c.moveTo(40, 200);
      c.bezierCurveTo(60, 90, 130, 60, 215, 50);
      c.bezierCurveTo(150, 90, 160, 150, 90, 160);
      c.bezierCurveTo(130, 170, 170, 160, 200, 120);
      c.bezierCurveTo(190, 200, 100, 220, 40, 200);
      c.fill();
    },
  },
  우즈베키스탄: {
    body: '#f6f7f8', belly: '#1c7fb8', tail: '#1c7fb8', tip: '#2fa565', engine: '#f2f4f6', line: '#2fa565', sweep: false,
    fin(c) {
      [['#f6f7f8', 104], ['#2fa565', 160]].forEach(([color, y]) => {
        c.fillStyle = color;
        c.fillRect(0, y, 256, 30);
      });
    },
  },
  아랍에미리트: {
    body: '#faf9f6', belly: '#faf9f6', tail: '#faf9f6', tip: '#c81f2d', engine: '#faf9f6', line: '#c79a3f', sweep: false,
    fin(c) {
      // 바람에 날리는 깃발처럼 겹친 물결
      [['#c81f2d', 0], ['#0f7a43', 62], ['#faf9f6', 112], ['#1a1a1a', 150]].forEach(([color, x]) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(256 - x, 0);
        c.bezierCurveTo(200 - x, 90, 270 - x, 160, 190 - x, 256);
        c.lineTo(0, 256);
        c.lineTo(0, 0);
        c.fill();
      });
    },
  },
  러시아: {
    body: '#c9ced6', belly: '#173a7a', tail: '#173a7a', tip: '#e8792b', engine: '#c9ced6', line: '#e8792b', sweep: true,
    fin(c) {
      [['#f3f4f6', 96], ['#3a7bd0', 128], ['#d8283c', 160]].forEach(([color, y]) => {
        c.strokeStyle = color;
        c.lineWidth = 24;
        c.beginPath();
        c.moveTo(0, y + 34);
        c.bezierCurveTo(90, y - 34, 150, y + 50, 256, y - 20);
        c.stroke();
      });
    },
  },
  프랑스: {
    body: '#fbfbfb', belly: '#eceef1', tail: '#fbfbfb', tip: '#1c3f94', engine: '#fbfbfb', line: null, sweep: false,
    fin(c) {
      [['#1c3f94', 30, 34], ['#1c3f94', 78, 26], ['#1c3f94', 118, 18], ['#d8283c', 160, 30]].forEach(([color, x, w]) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x - 40, 256);
        c.lineTo(x - 40 + w, 256);
        c.lineTo(x + 70 + w, 0);
        c.lineTo(x + 70, 0);
        c.fill();
      });
    },
  },
  이집트: {
    body: '#f7f6f2', belly: '#f7f6f2', tail: '#14285a', tip: '#14285a', engine: '#14285a', line: '#c9a24a', sweep: true,
    fin(c) {
      // 옆을 보는 매 머리를 단순하게
      c.fillStyle = '#c9a24a';
      c.beginPath();
      c.arc(122, 120, 52, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(160, 84);
      c.lineTo(214, 128);
      c.lineTo(162, 142);
      c.fill();
      c.fillStyle = '#14285a';
      c.beginPath();
      c.arc(138, 108, 11, 0, Math.PI * 2);
      c.fill();
    },
  },
  미국: {
    body: '#c4cad2', belly: '#aeb5bf', tail: '#f4f5f7', tip: '#1d3c78', engine: '#c4cad2', line: null, sweep: false,
    fin(c) {
      for (let i = 0; i < 9; i += 1) {
        c.fillStyle = i % 2 ? '#f4f5f7' : '#c4283a';
        c.fillRect(110, i * 29, 146, 29);
        c.fillStyle = i % 2 ? '#f4f5f7' : '#1d3c78';
        c.fillRect(0, i * 29, 110, 29);
      }
    },
  },
  페루: {
    body: '#f8f8fa', belly: '#f8f8fa', tail: '#2a1a78', tip: '#e5324f', engine: '#2a1a78', line: null, sweep: true,
    fin(c) {
      [['#e5324f', 0], ['#7a4fd0', 56]].forEach(([color, shift]) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(20 + shift, 256);
        c.lineTo(110 + shift, 40);
        c.lineTo(136 + shift, 40);
        c.lineTo(66 + shift, 256);
        c.fill();
      });
    },
  },
  호주: {
    body: '#fafafa', belly: '#e6e8eb', tail: '#d8141f', tip: '#d8141f', engine: '#fafafa', line: null, sweep: true,
    fin(c) {
      c.fillStyle = '#fafafa';
      c.beginPath();
      c.moveTo(226, 256);
      c.bezierCurveTo(200, 170, 130, 120, 40, 96);
      c.bezierCurveTo(100, 150, 110, 200, 104, 256);
      c.fill();
    },
  },
};

// 동체에 입히는 그림: 색, 창문, 조종석
function drawBody(canvas, { body, belly, tail, line, sweep }) {
  const c = canvas.getContext('2d'); // 가로는 둘레 (0 바닥, 1/4 왼쪽, 1/2 위, 3/4 오른쪽), 세로는 길이 (0 코, 2048 꼬리)
  c.fillStyle = body;
  c.fillRect(0, 0, 1024, 2048);
  c.fillStyle = belly;
  c.fillRect(0, 0, 175, 2048);
  c.fillRect(849, 0, 175, 2048);
  if (line) {
    c.fillStyle = line;
    [175, 829].forEach((x) => c.fillRect(x, 0, 20, 2048));
  }
  if (sweep) {
    // 꼬리로 갈수록 위로 올라가는 면
    c.fillStyle = tail;
    c.beginPath();
    c.moveTo(0, 1900);
    c.lineTo(512, 1430);
    c.lineTo(1024, 1900);
    c.lineTo(1024, 2048);
    c.lineTo(0, 2048);
    c.fill();
  }

  c.fillStyle = '#1b2230';
  for (let y = 330; y < 1480; y += 34) {
    if (y > 830 && y < 890) continue; // 비상구 자리
    [300, 706].forEach((x) => {
      c.beginPath();
      c.roundRect(x, y, 18, 16, 6);
      c.fill();
    });
  }
  // 문
  c.strokeStyle = 'rgba(70, 80, 95, .55)';
  c.lineWidth = 4;
  [250, 1510].forEach((y) => [236, 706].forEach((x) => c.strokeRect(x, y, 82, 34)));

  // 조종석 창
  c.fillStyle = '#10151f';
  c.beginPath();
  c.moveTo(330, 175);
  c.lineTo(400, 112);
  c.lineTo(624, 112);
  c.lineTo(694, 175);
  c.lineTo(620, 168);
  c.lineTo(404, 168);
  c.fill();
  c.fillStyle = body;
  [420, 508, 596].forEach((x) => c.fillRect(x, 108, 7, 64));
}

function drawFin(canvas, { tail, fin }) {
  const c = canvas.getContext('2d'); // 왼쪽이 뒤, 오른쪽이 앞
  c.save();
  c.fillStyle = tail;
  c.fillRect(0, 0, 256, 256);
  fin(c);
  c.restore();
}

function paintedTexture(THREE, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function fuselageGeometry(THREE) {
  const profile = [];
  const steps = 60;
  for (let i = 0; i <= steps; i += 1) {
    const z = -0.5 + i / steps;
    const nose = Math.max(z - 0.36, 0) / 0.14;
    const tail = Math.max(-0.16 - z, 0) / 0.34;
    const radius = 0.056 * Math.sqrt(Math.max(1 - nose * nose, 0)) * (1 - 0.86 * tail ** 1.7);
    profile.push(new THREE.Vector2(Math.max(radius, 0.0001), z));
  }
  const geometry = new THREE.LatheGeometry(profile, 40);
  geometry.rotateX(Math.PI / 2);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const z = position.getZ(i);
    const tail = Math.max(-0.16 - z, 0) / 0.34;
    const nose = Math.max(z - 0.36, 0) / 0.14;
    position.setY(i, position.getY(i) + 0.036 * tail ** 1.6 - 0.012 * nose * nose);
    uv.setY(i, z + 0.5);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// 단면을 이어 붙여 날개를 만든다. 단면 하나는 [옆, 높이, 앞쪽 끝, 앞뒤 폭, 두께]
function wingGeometry(THREE, sections, side) {
  const around = 18;
  const vertices = [];
  const indices = [];
  sections.forEach(([x, y, lead, chord, thick]) => {
    for (let i = 0; i < around; i += 1) {
      const angle = (i / around) * Math.PI * 2;
      const along = (1 + Math.cos(angle)) / 2; // 1이 앞쪽
      vertices.push(x * side, y + Math.sin(angle) * thick * (0.3 + 0.7 * along) * 0.6, lead - chord * (1 - along));
    }
  });
  for (let s = 0; s < sections.length - 1; s += 1) {
    for (let i = 0; i < around; i += 1) {
      const a = s * around + i;
      const b = s * around + ((i + 1) % around);
      const c = a + around;
      const d = b + around;
      if (side > 0) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function lightSprite(THREE, color, size) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const c = canvas.getContext('2d');
  const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.15, 'rgba(255,255,255,.55)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,.12)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 64, 64);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(canvas), color, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sprite.scale.setScalar(size);
  sprite.renderOrder = 5;
  return sprite;
}

function buildPlane(THREE) {
  const object = new THREE.Group();
  const paint = (color, extra) => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.38, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.25, ...extra,
  });
  const white = paint(0xf1f3f6);
  const grey = paint(0xc3c8d0);
  const tipPaint = paint(0xffffff);
  const enginePaint = paint(0xffffff);
  const bellyPaint = paint(0xffffff);
  const bodySkin = paintedTexture(THREE, 1024, 2048);
  const finSkin = paintedTexture(THREE, 256, 256);
  const metal = paint(0xb4bac4, { metalness: 0.8, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.7 });
  const add = (geometry, material, parent = object) => {
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    return mesh;
  };

  add(fuselageGeometry(THREE), paint(0xffffff, { map: bodySkin }));
  // 날개가 동체에 붙는 자리를 감싸는 배 부분
  const belly = add(new THREE.SphereGeometry(1, 24, 16), bellyPaint);
  belly.scale.set(0.054, 0.032, 0.17);
  belly.position.set(0, -0.036, 0.02);

  const engineProfile = [
    [0.012, -0.075], [0.021, -0.045], [0.029, 0], [0.031, 0.03], [0.029, 0.05], [0.025, 0.055], [0.022, 0.048], [0.021, 0.02],
  ].map(([r, z]) => new THREE.Vector2(r, z));
  const engine = new THREE.LatheGeometry(engineProfile, 28).rotateX(Math.PI / 2);
  const lip = new THREE.TorusGeometry(0.0265, 0.0036, 10, 32);
  const fan = new THREE.CircleGeometry(0.0225, 24);
  const cone = new THREE.ConeGeometry(0.007, 0.016, 16).rotateX(Math.PI / 2);
  const nozzle = new THREE.ConeGeometry(0.011, 0.035, 16).rotateX(-Math.PI / 2);

  [1, -1].forEach((side) => {
    add(wingGeometry(THREE, [
      [0.02, -0.032, 0.15, 0.25, 0.034],
      [0.15, -0.018, 0.055, 0.145, 0.02],
      [0.43, 0.016, -0.115, 0.062, 0.009],
    ], side), grey);
    // 끝에서 위로 꺾인 윙렛
    add(wingGeometry(THREE, [
      [0.43, 0.016, -0.115, 0.062, 0.009],
      [0.452, 0.03, -0.132, 0.05, 0.007],
      [0.468, 0.085, -0.17, 0.026, 0.004],
      [0.469, 0.088, -0.178, 0.012, 0.0004],
    ], side), tipPaint);
    add(wingGeometry(THREE, [
      [0.01, 0.03, -0.345, 0.115, 0.014],
      [0.165, 0.044, -0.435, 0.052, 0.006],
      [0.17, 0.0445, -0.448, 0.032, 0.0004],
    ], side), white);

    const pod = new THREE.Group();
    pod.position.set(0.15 * side, -0.056, 0.085);
    add(engine, enginePaint, pod);
    add(lip, metal, pod).position.z = 0.05;
    add(fan, dark, pod).position.z = 0.022;
    add(cone, metal, pod).position.z = 0.03;
    add(nozzle, metal, pod).position.z = -0.075;
    const pylon = add(new THREE.BoxGeometry(0.007, 0.026, 0.085), white, pod);
    pylon.position.set(0, 0.034, -0.03);
    object.add(pod);
  });

  const fin = wingGeometry(THREE, [
    [0.02, 0, -0.27, 0.21, 0.016],
    [0.06, 0, -0.315, 0.155, 0.014],
    [0.215, 0, -0.42, 0.082, 0.008],
    [0.22, 0, -0.432, 0.055, 0.0004],
  ], 1).rotateZ(Math.PI / 2);
  // 꼬리날개 옆면에 그림을 그대로 비춘다.
  const spots = fin.attributes.position;
  const finUv = [];
  for (let i = 0; i < spots.count; i += 1) finUv.push((spots.getZ(i) + 0.49) / 0.2, (spots.getY(i) - 0.03) / 0.19);
  fin.setAttribute('uv', new THREE.Float32BufferAttribute(finUv, 2));
  add(fin, paint(0xffffff, { map: finSkin }));

  // 바퀴: 위쪽 축을 기준으로 접힌다.
  const strut = new THREE.CylinderGeometry(0.0035, 0.0035, 0.06, 8).translate(0, -0.03, 0);
  const wheel = new THREE.CylinderGeometry(0.0135, 0.0135, 0.009, 18).rotateZ(Math.PI / 2);
  const gears = [[0, 0.33], [0.055, -0.03], [-0.055, -0.03]].map(([x, z]) => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.0445, z);
    add(strut, metal, leg);
    [-0.009, 0.009].forEach((offset) => add(wheel, dark, leg).position.set(offset, -0.06, 0));
    object.add(leg);
    return leg;
  });

  const lights = [
    [0xff2a3c, 0.13, [0.47, 0.03, -0.16]], // 왼쪽 빨강
    [0x35ff8a, 0.13, [-0.47, 0.03, -0.16]], // 오른쪽 초록
    [0xffffff, 0.22, [0, 0.03, -0.51]], // 꼬리 깜빡이
    [0xfff1d6, 0.3, [0, -0.045, 0.36]], // 앞 착륙등
  ].map(([color, size, place]) => {
    const sprite = lightSprite(THREE, color, size);
    sprite.position.set(...place);
    object.add(sprite);
    return sprite;
  });

  return {
    object,
    setLivery(name) {
      const livery = LIVERIES[name];
      drawBody(bodySkin.image, livery);
      drawFin(finSkin.image, livery);
      bodySkin.needsUpdate = true;
      finSkin.needsUpdate = true;
      tipPaint.color.set(livery.tip);
      enginePaint.color.set(livery.engine);
      bellyPaint.color.set(livery.belly);
    },
    // 1이면 다 내려온 상태, 0이면 접힌 상태
    setGear(down) {
      const fold = (1 - down) * Math.PI * 0.5;
      gears[0].rotation.x = -fold;
      gears[1].rotation.z = -fold;
      gears[2].rotation.z = fold;
      gears.forEach((leg) => {
        leg.visible = down > 0.01;
        leg.scale.setScalar(0.4 + 0.6 * down);
      });
    },
    setLights(seconds, landing) {
      const beat = seconds % 1.3;
      lights[2].material.opacity = beat < 0.07 || (beat > 0.17 && beat < 0.24) ? 1 : 0.06;
      lights[3].material.opacity = landing;
    },
  };
}
