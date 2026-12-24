// 광화문 거리에서 움직이는 것: 차, 걷는 사람, 분수, 꽃잎·낙엽·눈

/* ---------- 차 ---------- */

// 차선마다 지나는 길. 꺾이는 곳은 전부 우회전이라 서로 부딪히지 않는다.
function carLanes() {
  const { south } = STREET;
  const side = [0, 2.5, 5, 7.5, 11]; // 광화문 앞길의 차선 자리. 맨 끝은 버스가 돌 자리라 조금 넓다.
  // 북쪽으로 가다가 광화문 앞에서 동쪽으로
  const north = [28.1, 31.5, 35, 38.5, 42].map((x, i) => ({ points: [[x, south], [x, -397 + side[i]], [560, -397 + side[i]]], curve: 16 - i * 2.4, speed: 11.5 - i * 0.9, bus: i === 4 }));
  // 서쪽에서 와서 남쪽으로
  const down = [23.8, 20.4, 16.8, 13.3, 9.8].map((x, i) => ({ points: [[-560, -397 + side[i]], [x, -397 + side[i]], [x, south]], curve: 16 - i * 2.4, speed: 11 - i * 0.8, bus: i === 4 }));
  // 광화문 앞을 서쪽으로 지나가는 차
  const across = [-401.5, -405, -408.6].map((z, i) => ({ points: [[560, z], [0, z], [-560, z]], curve: 1, speed: 12 - i * 1.3, bus: false }));
  return [...north, ...down, ...across].map((lane) => {
    const [a, b, c] = lane.points.map(([x, z]) => new THREE.Vector3(x, 0.04, z));
    const [before, after] = [a.clone().sub(b).setLength(lane.curve).add(b), c.clone().sub(b).setLength(lane.curve).add(b)];
    const path = new THREE.CurvePath();
    path.add(new THREE.LineCurve3(a, before));
    path.add(new THREE.QuadraticBezierCurve3(before, b, after));
    path.add(new THREE.LineCurve3(after, c));
    return { ...lane, path, long: path.getLength() };
  });
}

function carShape(mergeGeometries, kind) {
  const kit = streetKit();
  const paints = []; // 차체 색이 칠해지는 조각인지
  const paint = (level, build) => {
    const first = kit.parts.length;
    build();
    for (let i = first; i < kit.parts.length; i += 1) paints[i] = level;
  };
  const glass = '#26323f';
  const bus = kind === 'bus';
  const [wide, long, tall] = bus ? [2.5, 11.2, 3.1] : [1.84, 4.6, 1.45];
  if (bus) {
    paint(1, () => kit.box(wide, tall - 0.5, long, 0, 0.42, 0, '#ffffff'));
    kit.glow(0.9, () => {
      kit.box(wide + 0.03, 1.05, long - 1, 0, 1.6, 0, '#e9d9ac');
      kit.box(wide - 0.3, 1.25, 0.04, 0, 1.45, long / 2, '#e9d9ac');
    });
    for (let i = 0; i < 7; i += 1) kit.box(wide + 0.05, 1.06, 0.12, 0, 1.6, -4.4 + i * 1.45, glass);
    kit.box(wide - 0.2, 0.2, long - 0.6, 0, tall - 0.08, 0, '#e8eaee');
    kit.glow(2, () => kit.box(1.5, 0.32, 0.05, 0, 2.78, long / 2 + 0.01, '#ffb23e'));
  } else {
    paint(1, () => {
      kit.box(wide, 0.55, long, 0, 0.32, 0, '#ffffff');
      kit.box(wide * 0.98, 0.16, long * 0.96, 0, 0.87, 0, '#f2f2f2');
      kit.box(wide * 0.8, 0.08, 1.5, 0, tall - 0.04, -0.25, '#ffffff');
    });
    // 앞뒤가 비스듬한 유리창
    const [low, high, y1, y2] = [wide * 0.47, wide * 0.4, 1.02, tall - 0.03];
    const cabin = [[-low, y1, 1.15], [low, y1, 1.15], [high, y2, 0.5], [-high, y2, 0.5], [-low, y1, -1.75], [low, y1, -1.75], [high, y2, -1.05], [-high, y2, -1.05]];
    [[0, 1, 2, 3], [5, 4, 7, 6], [1, 5, 6, 2], [4, 0, 3, 7]].forEach(([a, b, c, d]) => kit.triangles([a, b, c, a, c, d].flatMap((i) => cabin[i]), glass));
    if (kind === 'taxi') kit.glow(2, () => kit.box(0.6, 0.2, 0.26, 0, tall + 0.03, -0.2, '#ffe9a8'));
  }
  const axle = long * 0.31;
  [-1, 1].forEach((side) => [-1, 1].forEach((end) => {
    kit.add(new THREE.CylinderGeometry(bus ? 0.48 : 0.34, bus ? 0.48 : 0.34, 0.24, 12).rotateZ(Math.PI / 2), '#1d2024', side * (wide / 2 - 0.09), bus ? 0.48 : 0.34, end * axle);
  }));
  kit.glow(2, () => [-1, 1].forEach((side) => {
    kit.box(0.4, 0.16, 0.06, side * (wide / 2 - 0.3), bus ? 0.75 : 0.62, long / 2 + 0.01, '#fff6dc');
    kit.box(0.4, 0.14, 0.06, side * (wide / 2 - 0.28), bus ? 0.95 : 0.7, -long / 2 - 0.01, '#ff3a2a');
  }));
  kit.parts.forEach((part, i) => part.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(part.attributes.position.count).fill(paints[i] || 0), 1)));
  return kit.finish(mergeGeometries);
}

// 인스턴스마다 다른 색을 aPaint가 1인 곳에만 칠한다.
const PAINT_TINT = `
  vColor = vec3(1.0);
  vColor *= color;
  #ifdef USE_INSTANCING_COLOR
    vColor *= mix(vec3(1.0), instanceColor, aPaint);
  #endif`;

function buildCars(scene, uniforms, mergeGeometries) {
  const lanes = carLanes();
  const colors = { car: ['#f4f5f7', '#22262c', '#8d949d', '#c9ced4', '#2c4f86', '#a3282c', '#3d4a45'], taxi: ['#e9822e', '#e9822e', '#c9ced4'], bus: ['#2f62b5', '#2f62b5', '#3f9148', '#c8352e'] };
  const lists = { car: [], taxi: [], bus: [] };
  lanes.forEach((lane, k) => {
    const gap = lane.bus ? 62 : 30;
    const count = Math.floor(lane.long / gap);
    for (let i = 0; i < count; i += 1) {
      const n = k * 50 + i;
      if (scatter(n) < 0.26) continue;
      const kind = lane.bus ? (scatter(n + 7) < 0.6 ? 'bus' : 'car') : scatter(n + 7) < 0.24 ? 'taxi' : 'car';
      lists[kind].push({ lane, from: (i + 0.5 + 0.42 * (scatter(n + 3) - 0.5)) * (lane.long / count), color: colors[kind][Math.floor(scatter(n + 5) * colors[kind].length)] });
    }
  });
  const material = streetMaterial(uniforms, { vertexHead: 'attribute float aPaint;', tint: PAINT_TINT, snow: '0.35' });
  const beamPaint = glowPaint(uniforms, '#ffe6b8', 0.42);
  const tailPaint = glowPaint(uniforms, '#ff2a1a', 0.32);
  const tint = new THREE.Color();
  const fleets = Object.entries(lists).filter(([, list]) => list.length).map(([kind, list]) => {
    const mesh = new THREE.InstancedMesh(carShape(mergeGeometries, kind), material, list.length);
    list.forEach(({ color }, i) => mesh.setColorAt(i, tint.set(color)));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = true;
    const nose = kind === 'bus' ? 5.6 : 2.3;
    // 앞길을 비추는 전조등과 뒤에 번지는 빨간 불. 차와 같은 자리 정보를 쓴다.
    const beam = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.6, 13).rotateX(-Math.PI / 2).translate(0, 0.07, nose + 5), beamPaint, list.length);
    const tail = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 4.4).rotateX(-Math.PI / 2).translate(0, 0.07, -nose - 1.4), tailPaint, list.length);
    [beam, tail].forEach((light) => { light.instanceMatrix = mesh.instanceMatrix; });
    [mesh, beam, tail].forEach((part) => { part.frustumCulled = false; });
    scene.add(mesh, beam, tail);
    return { mesh, list };
  });
  const [spot, way, matrix, turn, size] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
  const up = new THREE.Vector3(0, 1, 0);
  // 곡선 위의 자리를 매번 재면 느려서, 차선마다 1m 간격으로 미리 적어둔다.
  lanes.forEach((lane) => {
    lane.dots = lane.path.getSpacedPoints(Math.round(lane.long));
  });
  return {
    update(seconds) {
      fleets.forEach(({ mesh, list }) => {
        list.forEach(({ lane, from }, i) => {
          const along = (from + seconds * lane.speed) % lane.long;
          const at = (along / lane.long) * (lane.dots.length - 1);
          const k = Math.min(Math.floor(at), lane.dots.length - 2);
          spot.lerpVectors(lane.dots[k], lane.dots[k + 1], at - k);
          way.subVectors(lane.dots[Math.min(k + 2, lane.dots.length - 1)], lane.dots[Math.max(k - 1, 0)]);
          turn.setFromAxisAngle(up, Math.atan2(way.x, way.z));
          // 길 끝에서 스르르 나타나고 사라진다.
          size.setScalar(Math.max(ease(0, 14, along) * (1 - ease(lane.long - 14, lane.long, along)), 0.001));
          mesh.setMatrixAt(i, matrix.compose(spot, turn, size));
        });
        mesh.instanceMatrix.needsUpdate = true;
      });
    },
  };
}

/* ---------- 사람 ---------- */

function personShape(mergeGeometries, kind) {
  const kit = streetKit();
  const marks = []; // [옷 색을 칠하는지, 다리인지(왼쪽 -1, 오른쪽 1)]
  const mark = (paint, leg, build) => {
    const first = kit.parts.length;
    build();
    for (let i = first; i < kit.parts.length; i += 1) marks[i] = [paint, leg];
  };
  const skin = '#f0c4a0';
  if (kind === 'hanbok') {
    mark(1, 0, () => kit.tube(0.2, 0.56, 1.02, 0, 0.04, 0, '#ffffff', 10));
    kit.tube(0.19, 0.23, 0.34, 0, 1.03, 0, '#fdf6ec', 8);
    kit.box(0.06, 0.34, 0.02, 0.03, 0.86, 0.24, '#c8313a');
    [-1, 1].forEach((side) => kit.beam([side * 0.2, 1.32, 0], [side * 0.24, 0.92, 0.16], 0.13, '#fdf6ec'));
    kit.ball(0.15, 0, 1.52, 0, skin, 8);
    kit.ball(0.16, 0, 1.55, -0.03, '#2a2220', 8);
    kit.ball(0.08, 0, 1.46, -0.17, '#2a2220', 6);
  } else {
    [-1, 1].forEach((side) => mark(0, side, () => {
      kit.box(0.15, 0.74, 0.17, side * 0.1, 0.07, 0, '#3a4252');
      kit.box(0.15, 0.09, 0.27, side * 0.1, 0, 0.04, '#26292f');
    }));
    mark(1, 0, () => {
      kit.box(0.42, 0.62, 0.25, 0, 0.8, 0, '#ffffff');
      [-1, 1].forEach((side) => kit.beam([side * 0.26, 1.38, 0], [side * 0.3, 0.86, 0.05], 0.12, '#e9e9e9'));
    });
    kit.ball(0.145, 0, 1.6, 0, skin, 8);
    kit.ball(0.155, 0, 1.64, -0.03, '#2b2422', 8);
    kit.box(0.3, 0.36, 0.13, 0, 0.98, -0.19, '#39424e'); // 가방
  }
  kit.parts.forEach((part, i) => {
    const { count } = part.attributes.position;
    const [paint, leg] = marks[i] || [0, 0];
    part.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(count).fill(paint), 1));
    part.setAttribute('aLeg', new THREE.BufferAttribute(new Float32Array(count).fill(leg), 1));
  });
  return kit.finish(mergeGeometries);
}

function buildPeople(scene, uniforms, mergeGeometries) {
  const clothes = ['#e4572e', '#2f63b8', '#f2f2f0', '#3f9a68', '#e9b04a', '#7a5aa8', '#30343c', '#d97a9a', '#8fb7c9', '#b9a184'];
  const silks = ['#e77f9b', '#7fb6dd', '#f1c75b', '#a98ad0', '#7fc4a0', '#d9534a'];
  // 걸어 다니는 띠 [서쪽, 동쪽, 북쪽 끝, 남쪽 끝, 사람 수]
  const lanes = [[-29, -22.5, -372, 54, 26], [-5.5, -1.5, -372, 54, 26], [-59, -50.5, -372, 54, 30], [49.5, 56.5, -372, 54, 40], [47, 56, 96, 330, 18], [-57, -49, 96, 330, 14]];
  const walkers = lanes.flatMap(([west, east, north, south, count], k) => Array.from({ length: count }, (_, i) => {
    const n = k * 97 + i;
    return { x: west + (east - west) * scatter(n), north, long: south - north, from: scatter(n + 1) * (south - north), speed: (scatter(n + 2) < 0.5 ? -1 : 1) * (1.05 + 0.6 * scatter(n + 3)), size: 0.92 + 0.16 * scatter(n + 4) };
  }));
  // 동상과 광화문 앞에 서서 구경하는 사람
  const watchers = Array.from({ length: 26 }, (_, i) => {
    const [x, z, wide] = [[-14, 4, 9], [-14, -186, 11], [-14, -372, 16]][i % 3];
    // 광화문 앞에서는 가운데를 비워서 걸어온 사람도 문이 보이게 한다.
    const aside = ((Math.floor(i / 3) + 0.2 + 0.6 * scatter(i + 400)) / 9 - 0.5) * wide * 2;
    const [a, b] = [x + aside + (i % 3 === 2 ? Math.sign(aside) * 6 : 0), z + scatter(i + 430) * 9];
    return { x: a, z: b, face: Math.PI + 0.7 * (scatter(i + 460) - 0.5), size: 0.94 + 0.14 * scatter(i + 490) };
  });
  const ladies = Array.from({ length: 20 }, (_, i) => (i < 12
    ? { x: -14 + (scatter(i + 600) - 0.5) * 24, z: STREET.gate + 14 + 34 * scatter(i + 620), face: scatter(i + 640) * 6.3, size: 1, high: 0.72 }
    : { x: (i % 2 ? -27 : -1) + (scatter(i + 600) - 0.5) * 8, z: -376 + 8 * scatter(i + 620), face: scatter(i + 640) * 6.3, size: 1 }));

  const material = streetMaterial(uniforms, {
    vertexHead: 'attribute float aPaint, aLeg; attribute vec2 aStride;',
    // 다리는 엉덩이를 축으로 흔들리고 몸은 걸음마다 살짝 오르내린다.
    vertex: `
      float beat = uTime * aStride.x * 4.6 + aStride.y;
      transformed.z += aLeg * sin(beat) * max(0.8 - position.y, 0.0) * 0.62 * step(0.01, aStride.x);
      transformed.y += abs(sin(beat)) * 0.045 * step(0.01, aStride.x);`,
    tint: PAINT_TINT, snow: '0.0',
  });
  const crowd = (kind, list, colors) => {
    const geometry = personShape(mergeGeometries, kind);
    geometry.setAttribute('aStride', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({ speed = 0 }, i) => [Math.abs(speed), i * 1.7])), 2));
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    const tint = new THREE.Color();
    list.forEach((_, i) => mesh.setColorAt(i, tint.set(colors[Math.floor(scatter(i * 3 + 5) * colors.length)])));
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const [matrix, turn, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
  const [spot, size] = [new THREE.Vector3(), new THREE.Vector3()];
  const stand = (mesh, i, { x, z, face, size: tall, high = 0.18 }) => mesh.setMatrixAt(i, matrix.compose(spot.set(x, high, z), turn.setFromAxisAngle(up, face), size.setScalar(tall)));
  const still = crowd('person', watchers, clothes);
  watchers.forEach((one, i) => stand(still, i, one));
  const silk = crowd('hanbok', ladies, silks);
  ladies.forEach((one, i) => stand(silk, i, one));
  const moving = crowd('person', walkers, clothes);
  moving.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return {
    // late: 자정이 넘으면 사람이 줄어든다.
    // eye: 카메라에 바짝 붙은 사람은 화면을 가려서 잠깐 숨긴다.
    update(seconds, late, eye) {
      walkers.forEach(({ x, north, long, from, speed, size: tall }, i) => {
        const along = (((from + seconds * speed) % long) + long) % long;
        const shown = ease(0, 3, along) * (1 - ease(long - 3, long, along)) * (i % 5 < 5 - Math.round(late * 4) ? 1 : 0);
        const clear = ease(1.2, 2.4, Math.hypot(x - eye.x, north + along - eye.z) + Math.max(eye.y - 3, 0));
        stand(moving, i, { x, z: north + along, face: speed > 0 ? 0 : Math.PI, size: Math.max(tall * shown * clear, 0.001) });
      });
      moving.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ---------- 분수 ---------- */

// 이순신 동상 앞 바닥에서 솟는 물줄기. 물방울 하나하나의 자리를 셰이더가 시간으로 계산한다.
function buildFountain(scene, uniforms) {
  const jets = [];
  for (let i = 0; i < 14; i += 1) jets.push([-25 + i * 1.7, 16], [-25 + i * 1.7, 30]);
  for (let i = 1; i < 6; i += 1) jets.push([-25, 16 + i * 2.33], [-2.9, 16 + i * 2.33]);
  const each = 60;
  const [from, seeds] = [[], []];
  jets.forEach(([x, z], k) => {
    for (let i = 0; i < each; i += 1) {
      from.push(x, 0.2, z);
      seeds.push(i / each, scatter(k * each + i), k * 0.45);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(from, 3));
  geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 3));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime, uPixels;
      varying float vLeft;
      void main() {
        float life = fract(aSeed.x + uTime * 0.62);
        float tall = 2.6 + 2.4 * sin(uTime * 0.8 + aSeed.z);
        vec3 at = position + vec3((aSeed.y - 0.5) * 0.9 * life, tall * 4.0 * life * (1.0 - life), (fract(aSeed.y * 7.0) - 0.5) * 0.9 * life);
        vLeft = 1.0 - life;
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((0.08 + 0.13 * life) * uPixels / -seen.z, 1.0, 12.0);
      }`,
    fragmentShader: `
      uniform float uNight;
      uniform vec3 uSkyLow;
      varying float vLeft;
      void main() {
        if (length(gl_PointCoord - 0.5) > 0.5) discard;
        vec3 color = mix(mix(vec3(1.0), uSkyLow, 0.25), vec3(0.55, 0.85, 1.0), uNight * 0.7);
        gl_FragColor = vec4(color, 0.35 + 0.5 * vLeft);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  }));
  points.frustumCulled = false;
  scene.add(points);
  return points;
}

/* ---------- 계절마다 날리는 것 ---------- */

// 카메라를 둘러싼 상자 안에서 끝없이 떨어진다. 상자 밖으로 나가면 반대쪽에서 다시 들어온다.
function buildDrift(scene, uniforms) {
  const count = 1500;
  const spots = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 1) spots[i] = scatter(i * 1.37 + 5);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  const own = { uAround: { value: new THREE.Vector3() }, uFall: { value: 1 }, uSway: { value: 1 }, uBig: { value: 0.1 }, uTint: { value: new THREE.Color() }, uShow: { value: 0 } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own },
    vertexShader: `
      uniform vec3 uAround;
      uniform float uTime, uPixels, uFall, uSway, uBig, uShow;
      varying float vSeed;
      const vec3 ROOM = vec3(70.0, 32.0, 70.0);
      void main() {
        vSeed = fract(position.x * 91.7 + position.z * 37.1);
        vec3 at = position * ROOM;
        at.y -= uTime * uFall * (0.7 + 0.6 * vSeed);
        at.x += sin(uTime * (0.6 + vSeed) + position.z * 40.0) * uSway + uTime * uSway * 0.35;
        at.z += cos(uTime * (0.5 + vSeed) + position.x * 40.0) * uSway;
        vec3 low = uAround - vec3(35.0, 6.0, 35.0);
        at = low + mod(at - low, ROOM);
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(uBig * (0.7 + 0.7 * vSeed) * uPixels / -seen.z, 1.0, 26.0);
        if (vSeed > uShow || at.y < 0.2 || -seen.z < 1.2) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      uniform float uTime, uNight, uSway;
      varying float vSeed;
      void main() {
        // 꽃잎과 잎은 빙글빙글 돌아서 납작해 보이기도 한다.
        vec2 p = gl_PointCoord - 0.5;
        float a = uTime * (1.0 + vSeed * 2.0) + vSeed * 30.0;
        p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
        p.y /= mix(1.0, 0.35 + 0.6 * abs(sin(a * 1.3)), step(0.5, uSway));
        if (length(p) > 0.5) discard;
        gl_FragColor = vec4(uTint * mix(0.85 + 0.3 * vSeed, 0.45, uNight * 0.7), 0.92);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  }));
  points.frustumCulled = false;
  points.renderOrder = 3;
  scene.add(points);
  return {
    dress({ fall, sway, big, tint, show }) {
      Object.entries({ uFall: fall, uSway: sway, uBig: big, uShow: show }).forEach(([key, value]) => { own[key].value = value; });
      own.uTint.value.set(tint);
    },
    follow(place) { own.uAround.value.copy(place); },
  };
}
