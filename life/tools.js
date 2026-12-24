// 여러 파일이 같이 쓰는 도구: 숫자 계산, 위도·경도 바꾸기, 모형 조각 모으기

let THREE;

// 사람 키. 땅은 실제 크기 그대로라, 이 숫자를 줄이면 나무·바위·걸음·카메라가 함께 작아져서 땅이 넓어진다. (지구 반지름이 약 0.46)
const BODY = 0.0005;
const bodies = (n) => (n * BODY).toFixed(7); // 셰이더에 적는, 사람 키의 몇 배
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const mix = (a, b, k) => a + (b - a) * k;
// from에서 to까지 0→1로 부드럽게
const ease = (from, to, v) => {
  const k = clamp01((v - from) / (to - from));
  return k * k * k * (k * (k * 6 - 15) + 10);
};
// 프레임 속도와 상관없이 goal을 따라가게 하는 비율
const follow = (speed, seconds) => 1 - Math.exp(-speed * seconds);

// 위도·경도 → 지구 중심에서 그 자리를 향하는 방향
function direction(lat, lon) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(-Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
}

function spotOf(up) {
  const { radToDeg } = THREE.MathUtils;
  return { lat: radToDeg(Math.asin(up.y)), lon: ((radToDeg(Math.atan2(up.z, -up.x)) + 360) % 360) - 180 };
}

const readNumbers = (text, Type) => new Type(Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0)).buffer);

// 땅 안쪽인지
const insideRing = (ring, x, z) => {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [x1, z1, x2, z2] = [ring[i], ring[i + 1], ring[j], ring[j + 1]];
    if (z1 > z !== z2 > z && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) inside = !inside;
  }
  return inside;
};

// 늘 같은 값이 나오는 난수
const scatter = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};


// 나라 모형 좌표와 위도·경도를 오간다.
function projector({ center, scale }) {
  const rad = Math.PI / 180;
  const { sin, cos, hypot, asin, atan2 } = Math;
  const middle = center[0] * rad;
  return {
    to([lat, lon]) {
      const a = lat * rad;
      const b = (lon - center[1]) * rad;
      const k = scale * Math.sqrt(2 / (1 + sin(middle) * sin(a) + cos(middle) * cos(a) * cos(b)));
      return [k * cos(a) * sin(b), -k * (cos(middle) * sin(a) - sin(middle) * cos(a) * cos(b))];
    },
    back(x, z) {
      const far = hypot(x, z) / scale;
      if (far < 1e-6) return center;
      const c = 2 * asin(far / 2);
      const north = -z / scale;
      const lat = asin(cos(c) * sin(middle) + (north * sin(c) * cos(middle)) / far);
      const lon = atan2((x / scale) * sin(c), far * cos(middle) * cos(c) - north * sin(middle) * sin(c));
      return [lat / rad, center[1] + lon / rad];
    },
  };
}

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

// 부드럽게 번지는 불빛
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
