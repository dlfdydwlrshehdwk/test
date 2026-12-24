// 인생지구본: 태어날 나라를 고르고, 지구를 걸어 다니며 나무와 돌을 모은다.
// 땅과 바다는 earth.js, 나무와 돌은 nature.js, 사람은 walker.js, 낮밤은 daylight.js, 같이 쓰는 도구는 tools.js에 있다.

const RADIUS = 0.4624;
const EARTH_KM = 6371;

// 여기 숫자를 바꾸면 느낌이 달라진다. 사람 키(BODY)는 tools.js에 있다.
const LIFE = {
  startAge: 15,
  endAge: 80,
  startMonth: 3, // 0이 1월. 봄에 시작한다.
  monthSeconds: 45, // 걷거나 일하는 동안 몇 초에 한 달이 가는지. 가만히 있으면 나이를 먹지 않는다.
  speed: 3.7 * BODY, // 1초에 걷는 거리
  bag: 20, // 가방에 들어가는 개수
  swing: 0.52, // 한 번 휘두르는 시간(초)
  look: 14 * BODY, // 처음 카메라 거리
  nearest: 5.8 * BODY, // 가장 가까이 볼 때
  farthest: 0.95, // 지구 전체를 볼 때
  close: 47 * BODY, // 이보다 멀어지면 지구를 위에서 보는 쪽으로 넘어간다.
  reach: 74 * BODY, // 이보다 멀면 채집하지 않는다.
  pitch: 31, // 내려다보는 각도
};

// 태어날 수 있는 나라와 처음 서는 자리
const HOMES = { 대한민국: [36.5, 127.8], 일본: [35.1, 136.6], 중국: [34.2, 112.5] };

// 가방에 담는 것
const ITEMS = {
  wood: { name: '나무', icon: '<path d="M4 19 17 6l5 5L9 24z" fill="#a9763f"/><ellipse cx="6.500" cy="21.500" rx="3.600" ry="3.600" fill="#e6c48c"/><circle cx="6.500" cy="21.500" r="1.500" fill="#b98a4c"/>' },
  stone: { name: '돌', icon: '<path d="m4 20 3-9 8-5 7 4 3 8-5 5H8z" fill="#a4a7ab"/><path d="m7 11 8-5 7 4-8 4z" fill="#c9ccd0"/>' },
  water: { name: '물', icon: '<path d="M14 3c5 7 8 10 8 14a8 8 0 0 1-16 0c0-4 3-7 8-14z" fill="#55b7e0"/><path d="M10 17a4 4 0 0 0 4 4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' },
};
const SAVE_KEY = 'life-globe-2'; // 나무와 돌의 자리가 바뀌면(NATURE_LOOK의 개수 등) 번호를 올린다. 벤 나무를 번호로 기억하기 때문이다.
const $ = (id) => document.getElementById(id);

/* ---------- 저장 ---------- */

// 저장이 막힌 브라우저에서도 게임은 돌아가야 한다.
function readSave() {
  try {
    const save = JSON.parse(localStorage.getItem(SAVE_KEY));
    return save?.home in HOMES ? save : null;
  } catch {
    return null;
  }
}
function writeSave(save) {
  try {
    if (save) localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    else localStorage.removeItem(SAVE_KEY);
  } catch { /* 저장 공간이 없으면 이번 판만 이어진다. */ }
}

/* ---------- 게임 ---------- */

async function init() {
  THREE = await import('three');
  const [{ RoomEnvironment }, { mergeGeometries }] = await Promise.all([
    import('three/addons/environments/RoomEnvironment.js'),
    import('three/addons/utils/BufferGeometryUtils.js'),
  ]);
  const [canvas, stage] = [$('canvas'), $('stage')];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.002, 10);
  const room = new THREE.PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  room.dispose();
  const key = new THREE.DirectionalLight('#fff4e2', 2.3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0003;
  Object.assign(key.shadow.camera, { near: 0.1, far: 0.5 });
  const rim = new THREE.DirectionalLight('#dce6ff', 0.8);
  scene.add(key, key.target, rim, rim.target);

  const uniforms = {
    uTime: { value: 0 }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uYear: { value: 0 },
    uAir: { value: new THREE.Color() }, uHaze: { value: 0 }, uWalker: { value: new THREE.Vector3(0, 1, 0) },
  };
  const earth = buildEarth({ scene, radius: RADIUS, uniforms });
  const { heightAt } = earth;
  const nature = buildNature({ scene, mergeGeometries, radius: RADIUS, uniforms, map: earth.map, heightAt });
  const daylight = buildDaylight({ scene, uniforms });
  const walker = buildWalker(mergeGeometries, uniforms);
  walker.object.visible = false;
  scene.add(walker.object);
  const chips = buildChips(scene);
  // 지금 채집할 수 있는 것 둘레의 고리
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.85, depthWrite: false }));
  ring.visible = false;
  scene.add(ring);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let [width, height] = [1, 1];
  let clock = 0;
  let last = performance.now();
  let sinceSave = 0;

  // 지금 상태. months: 시작하고 지난 달 수, bag: 가방, playing: 시작 화면을 지났는지
  const game = { playing: false, home: '', months: 0, bag: { wood: 0, stone: 0, water: 0 } };
  // forward: 바라보는 쪽, goal: 걸어가는 자리 { up, node }, work: 하고 있는 채집 { node, hits, beat }, stuck: 못 나아간 시간
  const me = { up: direction(...HOMES.대한민국), forward: new THREE.Vector3(), goal: null, work: null, target: null, stuck: 0, fall: null };
  // up: 보고 있는 자리, north: 화면 위쪽이 가리키는 쪽, away: 거리, start: 시작할 때 내려앉는 정도(0~1)
  const cam = { up: direction(24, 118), north: new THREE.Vector3(0, 1, 0), away: LIFE.farthest, goal: LIFE.farthest, pitch: LIFE.pitch, pitchGoal: LIFE.pitch, start: 1, from: new THREE.Vector3(), title: 1 };
  const held = new Set();
  // 접선 방향으로 눕힌다.
  const flatten = (way, up) => way.addScaledVector(up, -way.dot(up)).normalize();
  flatten(cam.north, cam.up);

  /* 화면 글자 */
  const shapes = Object.entries(COUNTRY_SHAPES).map(([name, shape]) => ({ name, up: direction(...shape.center), rings: shape.rings, map: projector(shape), wide: 1.1 / shape.scale }));
  const insideAt = (up, lat, lon) => shapes.find(({ up: middle, rings, map, wide }) => {
    if (middle.distanceTo(up) > wide) return false;
    const [x, z] = map.to([lat, lon]);
    return rings.some((line) => insideRing(line, x, z));
  })?.name;
  // 국경선이 해안보다 조금 안쪽이라, 어느 나라도 아니면 바로 옆까지 살펴본다.
  const countryAt = (up) => {
    const { lat, lon } = spotOf(up);
    const beside = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.6], [0, -0.6], [0.8, 0.9], [0.8, -0.9], [-0.8, 0.9], [-0.8, -0.9]];
    return beside.reduce((name, [a, b]) => name || insideAt(up, lat + a, lon + b), '') || '';
  };
  function tell(text) {
    $('hint').textContent = text;
    $('hint').classList.remove('on');
    void $('hint').offsetWidth; // 같은 애니메이션을 처음부터 다시 시작한다.
    $('hint').classList.add('on');
  }
  const spare = new THREE.Vector3();
  function pop(text, up) {
    spare.copy(up).multiplyScalar(heightAt(up) + BODY * 1.5).project(camera);
    const spot = document.createElement('span');
    spot.style.transform = `translate(${(spare.x / 2 + 0.5) * width}px, ${(0.5 - spare.y / 2) * height}px)`;
    const word = document.createElement('b');
    word.textContent = text;
    word.addEventListener('animationend', () => spot.remove());
    spot.append(word);
    $('pops').append(spot);
  }
  const carried = () => Object.values(game.bag).reduce((sum, n) => sum + n, 0);
  Object.entries(ITEMS).forEach(([id, { name, icon }]) => {
    const line = document.createElement('li');
    line.innerHTML = `<button type="button" data-item="${id}"><svg viewBox="0 0 28 28" aria-hidden="true">${icon}</svg><span>${name} <b></b></span></button>`;
    $('items').append(line);
  });
  function showBag() {
    const full = carried() >= LIFE.bag;
    $('items').querySelectorAll('button').forEach((button) => {
      const { item } = button.dataset;
      button.querySelector('b').textContent = game.bag[item];
      button.disabled = game.bag[item] === 0;
      button.setAttribute('aria-label', `${ITEMS[item].name} ${game.bag[item]}개. 누르면 하나 버려요`);
      button.title = '누르면 하나 버려요';
    });
    $('room').textContent = full ? `가방이 꽉 찼어요 ${LIFE.bag}/${LIFE.bag}` : `가방 ${carried()}/${LIFE.bag}`;
    $('room').classList.toggle('full', full);
  }
  const shown = {};
  function showAge() {
    const total = LIFE.startMonth + game.months;
    const month = Math.floor(total) % 12;
    const age = LIFE.startAge + Math.floor(game.months / 12);
    const { lat } = spotOf(me.up);
    const season = Math.abs(lat) < 25 ? '' : ['겨울', '봄', '여름', '가을'][Math.floor(((month + (lat < 0 ? 7 : 1)) % 12) / 3)];
    const text = `${age} ${month} ${season}`;
    if (text === shown.age) return;
    shown.age = text;
    $('age').textContent = `${age}살`;
    $('month').textContent = `${month + 1}월${season && `, ${season}`}`;
    const part = clamp01((game.months / 12 + LIFE.startAge) / LIFE.endAge);
    $('lifeLine').firstElementChild.style.transform = `scaleX(${part})`;
    $('lifeLine').setAttribute('aria-label', `${LIFE.endAge}살까지 ${Math.max(LIFE.endAge - age, 0)}년 남았어요`);
  }
  function showWhere() {
    const name = countryAt(me.up);
    if (name === shown.where) return;
    if (name && shown.where !== undefined) tell(name === game.home ? `고향 ${name}에 돌아왔어요` : `${name}에 왔어요`);
    shown.where = name;
    $('where').textContent = `${name || '이름 없는 땅'}${name === game.home ? ', 태어난 곳' : ''}`;
  }

  /* 시작과 저장 */
  function save() {
    if (!game.playing) return;
    sinceSave = 0;
    writeSave({ home: game.home, months: game.months, bag: game.bag, up: me.up.toArray(), way: me.forward.toArray(), gone: nature.nodes.filter(({ gone }) => gone).map(({ id }) => id) });
  }
  function begin(home, old) {
    nature.restore();
    Object.assign(game, { playing: true, home, months: old?.months || 0, bag: { wood: 0, stone: 0, water: 0, ...old?.bag } });
    old?.gone.forEach((id) => { if (nature.nodes[id]) nature.remove(nature.nodes[id]); });
    if (old) me.up.fromArray(old.up).normalize();
    else me.up.copy(direction(...HOMES[home]));
    if (!heightAt(me.up)) me.up.copy(direction(...HOMES[home]));
    me.forward.fromArray(old?.way || [0, -1, 0]);
    flatten(me.forward, me.up);
    Object.assign(me, { goal: null, work: null, target: null });
    cam.from.copy(cam.up);
    Object.assign(cam, { start: reducedMotion ? 1 : 0, goal: LIFE.look, pitchGoal: LIFE.pitch });
    if (reducedMotion) cam.away = LIFE.look;
    shown.where = undefined;
    walker.object.visible = true;
    $('title').classList.add('gone');
    $('title').inert = true;
    $('hud').hidden = false;
    showBag();
    showAge();
    showWhere();
    canvas.focus({ preventScroll: true });
    tell(old ? '이어서 살아가요' : window.matchMedia('(hover: none)').matches ? '땅을 누르면 걸어가고, 나무를 누르면 베요' : '방향키나 클릭으로 걷고, 스페이스로 채집해요');
    save();
  }
  function openTitle() {
    const old = readSave();
    $('resume').hidden = !old;
    if (old) $('resume').textContent = `${LIFE.startAge + Math.floor(old.months / 12)}살부터 이어서 살기`;
    $('title').hidden = false;
    $('title').classList.remove('gone');
    $('title').inert = false;
    $('hud').hidden = true;
  }
  Object.keys(HOMES).forEach((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => {
      if (readSave()) ask(name);
      else begin(name);
    });
    $('homes').append(button);
  });
  $('resume').addEventListener('click', () => {
    const old = readSave();
    if (old) begin(old.home, old);
  });
  // 살던 인생을 지우기 전에 한 번 물어본다. next: 바로 태어날 나라. 없으면 시작 화면으로 간다.
  let next = '';
  function ask(home = '') {
    next = home;
    $('ask').returnValue = '';
    $('ask').showModal();
  }
  $('again').addEventListener('click', () => ask());
  $('ask').addEventListener('close', () => {
    if ($('ask').returnValue !== 'yes') return;
    if (next) {
      begin(next);
      return;
    }
    stopWork();
    game.playing = false;
    writeSave(null);
    walker.object.visible = false;
    ring.visible = false;
    $('here').hidden = true;
    Object.assign(cam, { goal: LIFE.farthest, start: 1 });
    openTitle();
    $('homes').firstElementChild.focus();
  });
  $('items').addEventListener('click', (event) => {
    const item = event.target.closest('button')?.dataset.item;
    if (!item || !game.bag[item]) return;
    game.bag[item] -= 1;
    showBag();
    save();
  });
  window.addEventListener('pagehide', save);

  /* 걷기 */
  const [ahead, axis, push, wish] = Array.from({ length: 4 }, () => new THREE.Vector3());
  // 얼마나 다가서야 손이 닿는지, 얼마나 가까이는 못 가는지
  const girth = ({ kind, size }) => size * ({ mountain: 0.8, rock: 0.55, spring: 0.78 }[kind] ?? 0.08);
  const reachOf = (node) => girth(node) + BODY * 0.42;

  // way 쪽으로 far만큼 걷는다. 바다면 해안을 따라 비켜 가고, 걸은 거리를 돌려준다.
  function walk(way, far) {
    const turns = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2];
    const angle = far / RADIUS;
    const edge = angle + (BODY * 0.35) / RADIUS;
    for (let i = 0; i < turns.length; i += 1) {
      axis.copy(way).applyAxisAngle(me.up, turns[i]);
      ahead.copy(me.up).multiplyScalar(Math.cos(edge)).addScaledVector(axis, Math.sin(edge));
      if (heightAt(ahead)) {
        ahead.copy(me.up).multiplyScalar(Math.cos(angle)).addScaledVector(axis, Math.sin(angle)).normalize();
        // 나무와 바위를 뚫고 지나가지 않게 밀어낸다.
        nature.around(ahead, NATURE_LOOK.mountain * 1.3, (node, distance) => {
          const room = girth(node) + BODY * 0.16;
          if (distance >= room) return;
          push.subVectors(ahead, node.up).normalize();
          ahead.copy(node.up).addScaledVector(push, room / RADIUS).normalize();
        });
        if (heightAt(ahead)) {
          const moved = ahead.distanceTo(me.up) * RADIUS;
          me.up.copy(ahead);
          return moved;
        }
      }
    }
    return 0;
  }
  function face(way, seconds) {
    if (way.lengthSq() < 0.5) return;
    const angle = Math.atan2(axis.crossVectors(me.forward, way).dot(me.up), me.forward.dot(way));
    me.forward.applyAxisAngle(me.up, angle * follow(14, seconds));
    flatten(me.forward, me.up);
  }

  const KEYS = { ArrowUp: [1, 0], KeyW: [1, 0], ArrowDown: [-1, 0], KeyS: [-1, 0], ArrowLeft: [0, -1], KeyA: [0, -1], ArrowRight: [0, 1], KeyD: [0, 1] };
  function move(seconds) {
    const steer = [0, 0];
    held.forEach((code) => KEYS[code].forEach((n, i) => { steer[i] += n; }));
    wish.set(0, 0, 0);
    if (steer[0] || steer[1]) {
      me.goal = null;
      stopWork();
      wish.copy(cam.north).multiplyScalar(steer[0]).addScaledVector(axis.crossVectors(cam.north, me.up), steer[1]).normalize();
    } else if (me.goal) {
      const { up, node } = me.goal;
      const left = me.up.distanceTo(up) * RADIUS;
      if (node?.gone) me.goal = null;
      else if (left <= (node ? reachOf(node) : BODY * 0.15)) {
        me.goal = null;
        if (node) startWork(node);
      } else flatten(wish.copy(up), me.up);
    }
    if (!wish.lengthSq()) return 0;
    face(wish, seconds);
    const left = me.goal ? me.up.distanceTo(me.goal.up) * RADIUS : Infinity;
    const moved = walk(wish, Math.min(LIFE.speed * seconds, left));
    if (moved) game.months += seconds / LIFE.monthSeconds;
    // 바다나 산에 막혀 더 못 가면 그만 간다.
    const nearer = me.goal ? left - me.up.distanceTo(me.goal.up) * RADIUS : 1;
    me.stuck = nearer < LIFE.speed * seconds * 0.15 ? me.stuck + seconds : 0;
    if (me.goal && me.stuck > 0.7) {
      if (left > BODY * 3) tell('이쪽으로는 더 갈 수 없어요');
      me.goal = null;
    }
    return moved;
  }

  /* 채집 */
  function startWork(node) {
    if (carried() >= LIFE.bag) {
      tell('가방이 꽉 찼어요. 아래 물건을 누르면 하나 버려요');
      return;
    }
    if (me.fall) finishFall();
    me.work = { node, hits: 0, beat: 0, wobble: 0 };
    nature.pick(node);
  }
  function stopWork() {
    if (!me.work) return;
    nature.drop(me.work.node);
    me.work = null;
  }
  function finishFall() {
    nature.drop(me.fall.node);
    me.fall = null;
  }
  function work(seconds) {
    const { work: job } = me;
    if (!job) return;
    const { node } = job;
    const { item, name, hits, amount, endless } = gatherOf(node);
    face(flatten(wish.copy(node.up), me.up), seconds);
    const before = job.beat;
    job.beat += seconds / LIFE.swing;
    job.wobble *= Math.exp(-7 * seconds);
    game.months += seconds / LIFE.monthSeconds;
    if (before < 0.6 && job.beat >= 0.6) {
      job.hits += 1;
      job.wobble = 1;
      chips.burst(node, me.up, item);
    }
    axis.crossVectors(node.up, me.forward).normalize(); // 때린 쪽 반대로 기운다.
    nature.bend(node, axis, Math.sin(job.beat * 26) * 0.09 * job.wobble, 1 - (node.kind === 'rock' ? 0.45 * (job.hits / hits) : 0));
    if (job.beat < 1) return;
    job.beat -= 1;
    if (job.hits < hits) return;
    const [least, most] = amount;
    const got = Math.min(least + Math.round(scatter(node.id + 0.77) * (most - least)), LIFE.bag - carried());
    game.bag[item] += got;
    pop(`${name} +${got}`, node.up);
    me.work = null;
    if (!endless) {
      nature.remove(node);
      me.fall = { node, axis: axis.clone(), time: 0 };
    } else if (carried() < LIFE.bag) startWork(node); // 물은 그만둘 때까지 계속 뜬다.
    showBag();
    save();
  }
  // 나무는 넘어갔다가 사라지고, 바위는 부서져 가라앉는다.
  function fall(seconds) {
    if (!me.fall) return;
    const { node, axis: way } = me.fall;
    me.fall.time += seconds;
    const k = clamp01(me.fall.time / 0.75);
    const gone = 1 - ease(1.1, 1.5, me.fall.time);
    if (node.kind === 'rock') nature.bend(node, way, 0, 0.55 * (1 - ease(0, 0.3, me.fall.time)));
    else nature.bend(node, way, 1.5 * k * k - (k === 1 ? 0.12 * Math.sin((me.fall.time - 0.75) * 14) * Math.exp(-(me.fall.time - 0.75) * 8) : 0), gone);
    if (k === 1 && !me.fall.landed) {
      me.fall.landed = true;
      if (node.kind !== 'rock') chips.burst(node, me.up, 'leaf');
    }
    if (me.fall.time > 1.5) finishFall();
  }
  // 손이 닿을 만한 것 중에 앞에 있는 것을 먼저 고른다.
  function findTarget() {
    let best = null;
    let least = Infinity;
    nature.around(me.up, BODY * 3.2, (node, distance) => {
      if (node.kind === 'mountain') return;
      push.subVectors(node.up, me.up).normalize();
      const score = distance - girth(node) - push.dot(me.forward) * BODY * 0.8;
      if (score < least) [best, least] = [node, score];
    });
    me.target = me.work?.node || me.goal?.node || best;
    const near = me.target && cam.away < LIFE.reach ? gatherOf(me.target).verb : '';
    const verb = me.work ? '그만하기' : near;
    if (verb !== shown.verb) {
      shown.verb = verb;
      $('act').hidden = !verb;
      $('verb').textContent = verb;
    }
  }
  function act() {
    if (me.work) {
      stopWork();
      return;
    }
    if (!me.target) return;
    me.goal = { up: me.target.up, node: me.target };
    me.stuck = 0;
  }
  $('act').addEventListener('click', act);

  /* 누르기, 끌기, 확대 */
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector2();
  const ball = new THREE.Sphere(new THREE.Vector3(), RADIUS + EARTH_LOOK.land);
  const pointers = new Map();
  let dragged = 0;
  const [foot, tip] = [new THREE.Vector3(), new THREE.Vector3()];
  const toScreen = (spot) => {
    spot.project(camera);
    return spot.set((spot.x / 2 + 0.5) * width, (0.5 - spot.y / 2) * height, spot.z);
  };
  // 화면의 그 자리에 있는 나무나 돌
  function nodeAt(x, y) {
    if (cam.away > LIFE.reach) return null;
    const slack = window.matchMedia('(hover: none)').matches ? 16 : 5;
    let best = null;
    let closest = Infinity;
    nature.nodes.forEach((node) => {
      if (node.gone || node.kind === 'mountain' || node.up.dot(me.up) < 0.992) return;
      const high = heightAt(node.up);
      toScreen(foot.copy(node.up).multiplyScalar(high));
      if (foot.z > 1 || Math.abs(foot.x - x) > 200) return;
      toScreen(tip.copy(node.up).multiplyScalar(high + node.size));
      const tall = foot.y - tip.y;
      const half = Math.max(tall * (TREE_KINDS.includes(node.kind) ? 0.3 : 0.75), 6);
      if (Math.abs((foot.x + tip.x) / 2 - x) < half + slack && y > tip.y - slack && y < foot.y + tall * 0.12 + slack && foot.z < closest) [best, closest] = [node, foot.z];
    });
    return best;
  }
  function groundAt(x, y) {
    ray.setFromCamera(point.set((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    return ray.ray.intersectSphere(ball, new THREE.Vector3())?.normalize();
  }
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) dragged = 0;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!game.playing) return;
    const old = pointers.get(event.pointerId);
    if (!old) {
      canvas.classList.toggle('over', Boolean(nodeAt(event.offsetX, event.offsetY)));
      return;
    }
    const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
    const [dx, dy] = [event.clientX - old.x, event.clientY - old.y];
    dragged += Math.hypot(dx, dy);
    if (other) {
      const [was, now] = [Math.hypot(old.x - other.x, old.y - other.y), Math.hypot(event.clientX - other.x, event.clientY - other.y)];
      zoomBy(Math.max(was, 20) / Math.max(now, 20));
    } else if (dragged > 6) {
      flatten(cam.north.applyAxisAngle(cam.up, (dx / height) * 3.2), cam.up);
      cam.pitchGoal = Math.min(Math.max(cam.pitchGoal + (dy / height) * 90, 20), 78);
    }
    Object.assign(old, { x: event.clientX, y: event.clientY });
  });
  const release = (event) => {
    const single = pointers.size === 1 && pointers.has(event.pointerId);
    pointers.delete(event.pointerId);
    if (!game.playing || !single || dragged > 6 || event.type === 'pointercancel') return;
    const node = nodeAt(event.offsetX, event.offsetY);
    const up = node ? node.up : groundAt(event.offsetX, event.offsetY);
    if (!up) return;
    if (me.work?.node === node && node) return;
    stopWork();
    me.goal = { up, node };
    me.stuck = 0;
  };
  ['pointerup', 'pointercancel'].forEach((name) => canvas.addEventListener(name, release));
  function zoomBy(times) {
    if (!game.playing) return;
    cam.goal = Math.min(Math.max(cam.goal * times, LIFE.nearest), LIFE.farthest);
  }
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const amount = event.deltaY * [1, 33, 400][event.deltaMode];
    zoomBy(Math.exp(Math.min(Math.max(amount, -240), 240) * 0.0016));
  }, { passive: false });
  window.addEventListener('keydown', (event) => {
    if (!game.playing || $('ask').open || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code in KEYS) {
      event.preventDefault();
      held.add(event.code);
    } else if (event.code === 'Space' && (event.target === canvas || event.target === document.body)) {
      event.preventDefault();
      if (!event.repeat) act();
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  /* 카메라와 빛 */
  const [here, target, way] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const farness = () => clamp01(Math.log(cam.away / LIFE.close) / Math.log(LIFE.farthest / LIFE.close)); // 0이면 캐릭터 곁, 1이면 지구 전체
  function moveCamera(seconds) {
    if (!game.playing) {
      if (!reducedMotion) cam.up.applyAxisAngle(axis.set(0, 1, 0), 0.05 * seconds);
      cam.north.set(0, 1, 0);
    } else if (cam.start < 1) {
      // 지구 전체에서 태어난 자리로 내려앉는다.
      cam.start = Math.min(cam.start + seconds / 3.6, 1);
      const k = ease(0, 0.7, cam.start);
      cam.up.copy(cam.from).lerp(me.up, k).normalize();
      cam.away = Math.exp(mix(Math.log(LIFE.farthest), Math.log(LIFE.look), ease(0.08, 1, cam.start)));
      cam.north.set(0, 1, 0);
    } else cam.up.lerp(me.up, reducedMotion ? 1 : follow(9, seconds)).normalize();
    flatten(cam.north, cam.up);
    if (cam.start === 1) cam.away *= (cam.goal / cam.away) ** (reducedMotion ? 1 : follow(6, seconds));
    cam.pitch += (cam.pitchGoal - cam.pitch) * follow(9, seconds);
    cam.title += ((game.playing ? 0 : 1) - cam.title) * (reducedMotion ? 1 : follow(3, seconds));

    const far = farness();
    const ground = heightAt(cam.up) || RADIUS + EARTH_LOOK.land;
    here.copy(cam.up).multiplyScalar(ground + BODY * 0.9);
    const pitch = THREE.MathUtils.degToRad(mix(cam.pitch, 89.9, ease(0, 0.75, far)));
    camera.position.copy(here).addScaledVector(cam.up, Math.sin(pitch) * cam.away).addScaledVector(cam.north, -Math.cos(pitch) * cam.away);
    camera.up.copy(cam.north).multiplyScalar(Math.sin(pitch)).addScaledVector(cam.up, Math.cos(pitch));
    camera.lookAt(here);
    camera.near = Math.min(cam.away * 0.12, 0.05);
    // 시작 화면에서는 지구를 글자 옆으로 민다.
    const [aside, above] = width > 700 ? [-0.23 * width, 0] : [0, 0.2 * height];
    camera.setViewOffset(width, height, aside * cam.title, above * cam.title, width, height);
    camera.updateMatrixWorld();
  }

  const [DAY_AIR, DUSK_AIR, NIGHT_AIR, SPACE] = ['#a5d8f0', '#f2b48c', '#141f45', '#0b1230'].map((color) => new THREE.Color(color));
  function placeLights() {
    const near = 1 - farness();
    const { uSun, uAir, uHaze } = uniforms;
    const high = uSun.value.dot(cam.up);
    const day = ease(-0.12, 0.2, high);
    uAir.value.copy(NIGHT_AIR).lerp(DAY_AIR, day).lerp(DUSK_AIR, Math.exp(-(((high - 0.02) / 0.12) ** 2)) * 0.6);
    uHaze.value = ease(0.35, 0.95, near);
    scene.background.copy(SPACE).lerp(uAir.value, uHaze.value);
    earth.stars.material.opacity = 0.75 * (1 - uHaze.value * day);

    // 가까이서는 해가 있는 쪽에서, 멀리서는 화면 왼쪽 위에서 비춘다.
    const { elements } = camera.matrixWorld;
    const [right, up, back] = [0, 4, 8].map((i) => new THREE.Vector3().fromArray(elements, i));
    const studio = right.clone().multiplyScalar(-0.75).addScaledVector(up, 0.8).addScaledVector(back, 0.55).normalize();
    way.copy(uSun.value).addScaledVector(cam.up, -high);
    if (way.lengthSq() < 0.01) way.copy(cam.north);
    way.normalize().multiplyScalar(high < -0.05 ? -0.6 : 1).addScaledVector(cam.up, Math.max(high, 0.62) * 1.1).normalize();
    way.lerp(studio, 1 - uHaze.value).normalize();
    const focus = target.copy(here).multiplyScalar(mix(0.0, 1, ease(0.2, 0.7, near)));
    key.target.position.copy(focus);
    key.position.copy(focus).addScaledVector(way, 0.3);
    key.intensity = mix(2.3, mix(1.1, 2.5, day), uHaze.value);
    rim.target.position.copy(focus);
    rim.position.copy(focus).addScaledVector(right, 0.8).addScaledVector(up, 0.1).addScaledVector(back, -0.7);
    rim.intensity = mix(1.1, 0.35, uHaze.value);
    const wide = Math.min(Math.max(cam.away * 1.5, 16 * BODY), 0.13);
    Object.assign(key.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = wide * 0.002;
    key.shadow.intensity = ease(0.3, 0.8, near) * mix(0.5, 0.9, day);
    renderer.shadowMap.autoUpdate = key.shadow.intensity > 0; // 그림자가 안 보일 만큼 멀면 그리지 않는다.
  }

  const basis = new THREE.Matrix4();
  function placeWalker(moved, seconds) {
    const { object } = walker;
    me.ground = me.ground ? mix(me.ground, heightAt(me.up) || me.ground, follow(18, seconds)) : heightAt(me.up);
    object.position.copy(me.up).multiplyScalar(me.ground);
    object.quaternion.setFromRotationMatrix(basis.makeBasis(axis.crossVectors(me.up, me.forward), me.up, me.forward));
    // 멀리서도 어디 있는지 보이게 조금씩 커진다.
    object.scale.setScalar(BODY * Math.max(1, (cam.away / (32 * BODY)) ** 0.8));
    uniforms.uWalker.value.copy(object.position);
    const pose = me.work ? gatherOf(me.work.node).pose : null;
    walker.animate({ moved: moved / BODY, pose, beat: me.work?.beat || 0, clock, seconds });
    const far = cam.away > LIFE.reach * 1.5;
    $('here').hidden = !far;
    if (far) {
      spare.copy(me.up).multiplyScalar(me.ground + object.scale.x * 1.1).project(camera);
      $('here').style.transform = `translate(${(spare.x / 2 + 0.5) * width}px, ${(0.5 - spare.y / 2) * height - 8}px) translate(-50%, -100%)`;
    }
    const node = me.target;
    ring.visible = Boolean(node) && cam.away < LIFE.reach;
    if (!node) return;
    ring.position.copy(node.up).multiplyScalar(heightAt(node.up) + BODY * 0.095);
    ring.quaternion.setFromUnitVectors(push.set(0, 1, 0), node.up);
    ring.scale.setScalar((girth(node) + BODY * 0.3) * (1 + (reducedMotion ? 0 : 0.05 * Math.sin(clock * 5))));
  }

  // 베거나 캘 때 튀는 조각들
  function buildChips(world) {
    const COUNT = 60;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.5), new THREE.MeshStandardMaterial({ roughness: 0.9 }), COUNT);
    const tint = new THREE.Color();
    const list = Array.from({ length: COUNT }, (_, i) => {
      mesh.setColorAt(i, tint);
      return { left: 0, at: new THREE.Vector3(), speed: new THREE.Vector3(), up: new THREE.Vector3(), floor: 0, size: 0 };
    });
    mesh.frustumCulled = false;
    world.add(mesh);
    const pose = new THREE.Object3D();
    const paints = { wood: ['#e0bd86', '#a9763f', '#5fa050'], stone: ['#b4b6b8', '#8f9294'], water: ['#8fd8f2', '#d9f3fb'], leaf: ['#5fa050', '#4f8f46', '#7ab35c'] };
    let next = 0;
    return {
      burst(node, from, kind) {
        const many = kind === 'leaf' ? 18 : 8;
        const high = heightAt(node.up);
        for (let i = 0; i < many; i += 1) {
          const chip = list[next];
          const seed = clock * 60 + i * 3.1;
          chip.up.copy(node.up);
          chip.floor = high;
          chip.at.copy(node.up).multiplyScalar(high + BODY * (kind === 'leaf' ? 0.3 : 0.5));
          chip.speed.set(scatter(seed) - 0.5, scatter(seed + 0.3) - 0.5, scatter(seed + 0.6) - 0.5).multiplyScalar(3.7 * BODY);
          if (kind !== 'leaf') chip.speed.addScaledVector(push.subVectors(from, node.up).normalize(), 1.2 * BODY);
          chip.speed.addScaledVector(node.up, (2.1 + 1.6 * scatter(seed + 0.9)) * BODY);
          chip.size = BODY * (0.05 + 0.06 * scatter(seed + 0.5));
          chip.left = 0.9;
          mesh.setColorAt(next, tint.set(paints[kind][i % paints[kind].length]));
          next = (next + 1) % COUNT;
        }
        mesh.instanceColor.needsUpdate = true;
      },
      update(seconds) {
        list.forEach((chip, i) => {
          chip.left = Math.max(chip.left - seconds, 0);
          if (chip.left) {
            chip.speed.addScaledVector(chip.up, -11.6 * BODY * seconds);
            chip.at.addScaledVector(chip.speed, seconds);
            if (chip.at.length() < chip.floor) chip.at.setLength(chip.floor);
          }
          pose.position.copy(chip.at);
          pose.rotation.set(chip.left * 9 + i, chip.left * 7, i);
          pose.scale.setScalar(chip.size * ease(0, 0.3, chip.left));
          pose.updateMatrix();
          mesh.setMatrixAt(i, pose.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  }

  function frame(now) {
    const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    clock += seconds;
    let moved = 0;
    if (game.playing && !$('ask').open && cam.start > 0.6) {
      moved = move(seconds);
      work(seconds);
      findTarget();
      showAge();
      if (Math.floor(clock * 4) !== Math.floor((clock - seconds) * 4)) showWhere();
      sinceSave += seconds;
      if (sinceSave > 8) save();
    }
    fall(seconds);
    chips.update(seconds);
    uniforms.uTime.value = clock;
    uniforms.uYear.value = ((LIFE.startMonth + game.months) / 12) % 1;
    // 태어난 자리에서 아침에 시작한다.
    daylight.point(clock / NIGHT_LOOK.seconds + 0.47, uniforms.uYear.value);
    moveCamera(seconds);
    if (game.playing) placeWalker(moved, seconds);
    placeLights();
    nature.update(camera.position, cam.away);
    earth.clouds.update(clock, game.playing ? [{ up: me.up, wide: mix(0.3, 0.05, farness()) }] : [], 1);
    renderer.render(scene, camera);
  }
  function resize() {
    [width, height] = [stage.clientWidth, stage.clientHeight];
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < height ? 52 : 40;
    camera.updateProjectionMatrix();
  }

  resize();
  new ResizeObserver(resize).observe(stage);
  openTitle();
  await renderer.compileAsync(scene, camera);
  let hidden = 3; // 처음 몇 장면은 느려서 로딩 화면 뒤에서 그린다.
  last = performance.now();
  renderer.setAnimationLoop((now) => {
    frame(now);
    if (!hidden) return;
    hidden -= 1;
    if (!hidden) $('status').classList.add('done');
  });
  return { game, me, cam, nature, heightAt, uniforms, renderer, begin };
}

// 콘솔에서 들여다볼 때 쓴다.
const life = init().catch((error) => {
  console.error(error);
  $('status').textContent = '지구를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
});
