// 서울 광화문 거리. 이순신 동상에서 광화문까지 걸어보는 페이지
// 하늘과 빛은 street-sky.js, 건물과 동상은 street-city.js, 차와 사람은 street-life.js, 해와 달의 자리와 시계는 daylight.js에 있다.

let THREE;
const $ = (id) => document.getElementById(id);
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const mix = (a, b, k) => a + (b - a) * k;
// from에서 to까지 0→1로 부드럽게
const ease = (from, to, v) => {
  const k = clamp01((v - from) / (to - from));
  return k * k * k * (k * (k * 6 - 15) + 10);
};

// 여기 숫자를 바꾸면 느낌이 달라진다.
const WALK = {
  // 걷는 길 [x, z]. 동상 옆을 비켜 간다.
  path: [[-9, 58], [-10, 40], [-27, 4], [-24, -50], [-10, -110], [-9, -160], [-27, -206], [-24, -260], [-15, -315], [-14, -364]],
  eyes: 2.5, // 걸을 때 눈높이(m). 아이가 목말을 탄 정도
  stroll: 5, // 저절로 걸을 때 1초에 가는 거리
  sky: 74, // 하늘에서 볼 때 높이
  view: 58, // 화각
};

// leaf: 나뭇잎 색, woods: 산의 숲 색, leafy: 잎이 달린 정도, snow: 쌓인 눈, drift: 날리는 것
const SEASONS = {
  spring: { leaf: '#f3b6c9', woods: '#7d9468', leafy: 1, snow: 0, gloomy: 0, drift: { fall: 1.1, sway: 1.5, big: 0.2, tint: '#f9c4d6', show: 0.75 } },
  summer: { leaf: '#5da24a', woods: '#4f7f45', leafy: 1, snow: 0, gloomy: 0, drift: { fall: 1, sway: 1, big: 0.1, tint: '#ffffff', show: 0 } },
  autumn: { leaf: '#f0b429', woods: '#a8823c', leafy: 1, snow: 0, gloomy: 0, drift: { fall: 1.5, sway: 1.7, big: 0.24, tint: '#f2b632', show: 0.4 } },
  winter: { leaf: '#8a7a6a', woods: '#74695a', leafy: 0, snow: 1, gloomy: 0.65, drift: { fall: 2.6, sway: 0.45, big: 0.12, tint: '#ffffff', show: 1 } },
};
// 지금과 다른 계절을 고르면 가는 날 [월, 일]. 해의 높이와 해 지는 시각도 그날을 따른다.
const SEASON_DAYS = { spring: [4, 8], summer: [7, 20], autumn: [10, 30], winter: [1, 12] };
const seasonOf = (month) => (month < 3 || month > 11 ? 'winter' : month < 6 ? 'spring' : month < 9 ? 'summer' : 'autumn');

async function init() {
  THREE = await import('three');
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  await document.fonts.load('700 74px "Pretendard Variable"', '책방').catch(() => {}); // 간판 글씨. 못 받으면 기본 글꼴로 그린다.

  const [canvas, stage] = [$('canvas'), $('stage')];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const ratio = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(WALK.view, 1, 0.3, 6000);
  const uniforms = streetUniforms();
  const sky = buildSky(scene, uniforms);
  const city = buildCity(scene, uniforms, mergeGeometries);
  const cars = buildCars(scene, uniforms, mergeGeometries);
  const people = buildPeople(scene, uniforms, mergeGeometries);
  const fountain = buildFountain(scene, uniforms);
  const drift = buildDrift(scene, uniforms);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const path = new THREE.CatmullRomCurve3(WALK.path.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const pathLong = path.getLength();
  // at: 걸어온 정도(0~1), goal: 가려는 자리. sky: 하늘에서 보는 정도
  const walk = { at: 0, goal: 0, strolling: !reducedMotion, back: false, sky: 0, skyGoal: 0 };
  // 고개를 돌린 각도. 끌면 goal이 바뀌고 now가 따라간다.
  const look = { yaw: 0, pitch: 0, yawGoal: 0, pitchGoal: 0, dragging: false, x: 0, y: 0 };
  const held = new Set(); // 누르고 있는 방향키
  let clock = 0;
  let last = performance.now();

  /* 시각과 계절 */
  // 지구본에서 넘어왔으면 그때 보던 시각으로 시작한다.
  const asked = Number(new URLSearchParams(window.location.search).get('at'));
  let shift = Number.isFinite(asked) && asked > 0 ? asked - Date.now() : 0;
  if (Math.abs(shift) < 60000) shift = 0;
  let away = 0; // 고른 계절로 옮긴 날짜(밀리초)
  const today = () => localTime(Date.now() + shift + away, '대한민국');
  const [monthNow, dayNow] = localTime(Date.now() + shift, '대한민국').date.match(/\d+/g).map(Number);
  const seasonNow = seasonOf(monthNow);
  let season = seasonNow;
  const mood = { ...SEASONS[season], leaf: new THREE.Color(SEASONS[season].leaf), woods: new THREE.Color(SEASONS[season].woods) };
  const leafGoal = new THREE.Color();

  function dressSeason(name) {
    season = name;
    const [month, day] = SEASON_DAYS[name];
    away = name === seasonNow ? 0 : Math.round((month - monthNow) * 30.44 + day - dayNow) * DAY;
    drift.dress(SEASONS[name].drift);
    fountain.visible = name !== 'winter';
    $('seasons').querySelector(`[value=${name}]`).checked = true;
  }

  const shown = { text: '', day: '' };
  function updateClock() {
    const { minutes, time, date } = today();
    const text = `서울 ${date} ${time}`;
    if (text !== shown.text) {
      shown.text = text;
      $('hour').textContent = time;
      $('day').textContent = `${date}, 서울`;
      $('hours').value = minutes;
      $('hours').setAttribute('aria-valuetext', text);
      $('back').href = shift ? `flight.html?at=${Math.round(Date.now() + shift)}` : 'flight.html';
    }
    $('now').hidden = shift === 0 && away === 0;
    if (date === shown.day) return;
    shown.day = date;
    const midnight = Date.now() + shift + away - minutes * 60000;
    const colors = Array.from({ length: 49 }, (_, i) => {
      const high = sunHeight(midnight + (i * DAY) / 48, SEOUL);
      if (high < -0.12) return '#27356e';
      return high < 0.1 ? '#ef9a5c' : '#8fd0f2';
    });
    $('hours').style.setProperty('--sky', `linear-gradient(90deg, ${colors.join(', ')})`);
  }
  // 해가 휙 튀지 않게 화면의 시각이 고른 시각을 따라간다.
  let shiftShown = shift;

  $('hours').addEventListener('input', (event) => { shift += (Number(event.target.value) - today().minutes) * 60000; });
  $('now').addEventListener('click', () => {
    shift = 0;
    dressSeason(seasonNow);
    $('hours').focus();
  });
  $('seasons').addEventListener('change', (event) => dressSeason(event.target.value));

  /* 걷기와 보기 */
  function setStroll(on) {
    walk.strolling = on;
    $('stroll').textContent = on ? '멈추기' : '걷기';
  }
  function step(metres) {
    setStroll(false);
    walk.goal = clamp01(walk.goal + metres / pathLong);
  }
  $('stroll').addEventListener('click', () => setStroll(!walk.strolling));
  $('steps').addEventListener('input', (event) => {
    setStroll(false);
    walk.goal = Number(event.target.value) / 100;
  });
  $('views').addEventListener('change', (event) => {
    walk.skyGoal = event.target.value === 'sky' ? 1 : 0;
    Object.assign(look, { yawGoal: 0, pitchGoal: 0 });
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    Object.assign(look, { dragging: true, x: event.clientX, y: event.clientY });
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!look.dragging || !event.isPrimary) return;
    const turn = 2.6 / stage.clientHeight;
    look.yawGoal += (event.clientX - look.x) * turn;
    look.pitchGoal = Math.min(Math.max(look.pitchGoal + (event.clientY - look.y) * turn, -0.55), 0.95);
    Object.assign(look, { x: event.clientX, y: event.clientY });
  });
  ['pointerup', 'pointercancel'].forEach((name) => canvas.addEventListener(name, (event) => { if (event.isPrimary) look.dragging = false; }));
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const amount = event.deltaY * [1, 33, 400][event.deltaMode];
    step(-Math.min(Math.max(amount, -200), 200) * 0.07);
  }, { passive: false });
  const KEYS = { ArrowUp: [1, 0], w: [1, 0], ArrowDown: [-1, 0], s: [-1, 0], ArrowLeft: [0, 1], a: [0, 1], ArrowRight: [0, -1], d: [0, -1] };
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input')) return;
    if (!(event.key in KEYS)) return;
    event.preventDefault();
    held.add(event.key);
  });
  window.addEventListener('keyup', (event) => held.delete(event.key));
  window.addEventListener('blur', () => held.clear());

  const [ground, ahead, way, eye, aim, aloft, aloftAim] = Array.from({ length: 7 }, () => new THREE.Vector3());
  function moveCamera(seconds) {
    const follow = reducedMotion ? 1 : 1 - Math.exp(-5 * seconds);
    held.forEach((key) => {
      const [forward, side] = KEYS[key];
      if (forward) step(forward * 15 * seconds);
      look.yawGoal += side * 1.3 * seconds;
    });
    if (walk.strolling) {
      // 끝까지 가면 돌아서지 않고 뒤로 물러나며 다시 본다.
      walk.goal += ((walk.back ? -1.6 : 1) * WALK.stroll * seconds) / pathLong;
      if (walk.goal >= 1) walk.back = true;
      if (walk.goal <= 0) walk.back = false;
      walk.goal = clamp01(walk.goal);
    }
    walk.at += (walk.goal - walk.at) * follow;
    look.yaw += (look.yawGoal - look.yaw) * (reducedMotion ? 1 : 1 - Math.exp(-9 * seconds));
    look.pitch += (look.pitchGoal - look.pitch) * (reducedMotion ? 1 : 1 - Math.exp(-9 * seconds));
    walk.sky += (walk.skyGoal - walk.sky) * (reducedMotion ? 1 : 1 - Math.exp(-2.4 * seconds));
    if ($('steps') !== document.activeElement || walk.strolling) $('steps').value = Math.round(walk.goal * 100);

    path.getPointAt(walk.at, ground);
    // 늘 광화문 쪽을 본다. 길이 굽어도 고개는 조금만 돌린다.
    ahead.set(-14, 0, STREET.gate - 60);
    way.subVectors(ahead, ground).normalize();
    const bob = reducedMotion ? 0 : 0.035 * Math.sin(clock * 6) * Math.min(Math.abs(walk.goal - walk.at) * 400, 1);
    eye.set(ground.x, WALK.eyes + bob, ground.z);
    const near = 1 - ease(0, 0.3, walk.at);
    aim.copy(eye).addScaledVector(way, 100).setY(mix(17, 14, near));
    aloft.set(mix(-34, -30, walk.at), WALK.sky, ground.z + 96);
    aloftAim.set(-4, 4, ground.z - 92);
    const k = walk.sky * walk.sky * (3 - 2 * walk.sky);
    camera.position.lerpVectors(eye, aloft, k);
    aim.lerp(aloftAim, k).sub(camera.position);
    const yaw = Math.atan2(aim.x, aim.z) + look.yaw;
    const pitch = Math.min(Math.max(Math.atan2(aim.y, Math.hypot(aim.x, aim.z)) + look.pitch, -1.35), 1.35);
    aim.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).add(camera.position);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
  }

  function frame(now) {
    const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    if (!reducedMotion) clock += seconds;
    moveCamera(seconds);

    const goal = SEASONS[season];
    const blend = reducedMotion ? 1 : 1 - Math.exp(-2.2 * seconds);
    ['leafy', 'snow', 'gloomy'].forEach((key) => { mood[key] += (goal[key] - mood[key]) * blend; });
    uniforms.uLeaf.value.copy(mood.leaf.lerp(leafGoal.set(goal.leaf), blend));
    uniforms.uWoods.value.copy(mood.woods.lerp(leafGoal.set(goal.woods), blend));
    uniforms.uLeafy.value = mood.leafy;
    uniforms.uSnow.value = mood.snow;

    shiftShown += (shift - shiftShown) * (reducedMotion ? 1 : 1 - Math.exp(-6 * seconds));
    const ms = Date.now() + shiftShown + away;
    const { minutes } = localTime(ms, '대한민국');
    sky.update(ms, minutes, ground, camera, mood.gloomy);
    city.setNight(uniforms.uNight.value);
    uniforms.uTime.value = clock;
    cars.update(clock);
    people.update(clock, uniforms.uLate.value, camera.position);
    drift.follow(camera.position);
    updateClock();
    renderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // 세로 화면에서는 위아래로 더 넓게 본다.
    camera.fov = width < height ? 70 : WALK.view;
    camera.updateProjectionMatrix();
    uniforms.uPixels.value = (height * ratio) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  }

  resize();
  dressSeason(season);
  setStroll(walk.strolling);
  new ResizeObserver(resize).observe(stage);
  await renderer.compileAsync(scene, camera);
  let hidden = 3; // 처음 몇 장면은 느려서 로딩 화면 뒤에서 그린다.
  last = performance.now();
  renderer.setAnimationLoop((now) => {
    frame(now);
    if (hidden > 0) {
      hidden -= 1;
      if (hidden === 0) $('status').classList.add('done');
    }
  });
}

init().catch((error) => {
  console.error(error);
  $('status').textContent = '거리를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
});
