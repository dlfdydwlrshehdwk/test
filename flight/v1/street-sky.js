// 거리의 하늘과 빛: 서울에서 본 실제 해와 달의 방향, 시간에 따라 바뀌는 하늘색, 밤 조명과 눈을 칠하는 셰이더

const SEOUL = [37.5725, 126.9769];

// 해 높이(1이면 머리 위)마다의 색. top: 하늘 꼭대기, low: 지평선(안개 색), sun: 햇빛, fill: 그늘에 도는 빛
const SKY_STOPS = [
  { at: -0.3, top: '#050a1f', low: '#1b2446', sun: '#8fa6e0', power: 0.95, fill: 1.15, cloud: 0.1 },
  { at: -0.12, top: '#101b47', low: '#4a4470', sun: '#9aa4dc', power: 0.8, fill: 1.05, cloud: 0.2 },
  { at: -0.01, top: '#2f4a8c', low: '#f0956a', sun: '#ff9a5e', power: 0.9, fill: 1.0, cloud: 0.55 },
  { at: 0.13, top: '#4d8fd0', low: '#f6cfa0', sun: '#ffc48a', power: 2.2, fill: 1.35, cloud: 0.8 },
  { at: 0.35, top: '#3f93dd', low: '#cfe6f2', sun: '#fff1d8', power: 2.9, fill: 1.6, cloud: 1 },
];

// 서울 하늘에서 그 별이 보이는 방향. x는 동쪽, y는 위, z는 남쪽
function skyWay({ lat, lon }, out) {
  const rad = Math.PI / 180;
  const [here, there, turn] = [SEOUL[0] * rad, lat * rad, (lon - SEOUL[1]) * rad];
  const { sin, cos } = Math;
  return out.set(
    cos(there) * sin(turn),
    sin(here) * sin(there) + cos(here) * cos(there) * cos(turn),
    -(cos(here) * sin(there) - sin(here) * cos(there) * cos(turn)),
  );
}

// 거리의 모든 재질이 함께 쓰는 값
function streetUniforms() {
  return {
    uTime: { value: 0 },
    uNight: { value: 0 }, // 가로등과 창문이 켜진 정도
    uLate: { value: 0 }, // 자정이 넘어 창문이 꺼진 정도
    uSnow: { value: 0 }, // 쌓인 눈
    uLeaf: { value: new THREE.Color('#5f9a4a') },
    uWoods: { value: new THREE.Color('#3f6b38') }, // 먼 산의 숲
    uLeafy: { value: 1 }, // 잎이 달린 정도
    uSkyLow: { value: new THREE.Color() },
    uSkyTop: { value: new THREE.Color() },
    uPixels: { value: 1 }, // 1m 떨어진 곳의 1m가 화면에서 몇 픽셀인지
  };
}

// 재질에 눈과 밤 조명을 더한다. aGlow: 0이면 그대로, 1까지는 아래에서 비추는 조명, 2는 스스로 빛나는 것
// extra: { vertexHead, vertex, normal, head, color, light }로 재질마다 다른 계산을 끼운다.
function streetMaterial(uniforms, extra = {}, options = {}) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...options });
  // three는 onBeforeCompile의 글자가 같으면 같은 셰이더로 본다. 끼운 내용까지 넣어야 재질마다 따로 만든다.
  material.customProgramCacheKey = () => JSON.stringify(extra);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aGlow;
        varying float vGlow;
        varying vec3 vSpot, vFace;
        uniform float uTime, uLeafy;
        ${extra.vertexHead || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${extra.normal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = aGlow;\n${extra.vertex || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 spot = vec4(transformed, 1.0);
        vec3 face = objectNormal;
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
          face = mat3(instanceMatrix) * face;
        #endif
        vSpot = (modelMatrix * spot).xyz;
        vFace = normalize(mat3(modelMatrix) * face);`);
    if (extra.tint) shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', extra.tint);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vGlow;
        varying vec3 vSpot, vFace;
        uniform float uTime, uNight, uLate, uSnow;
        uniform vec3 uLeaf, uWoods, uSkyLow, uSkyTop;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float smoothNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        ${extra.head || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 shine = vec3(0.0);
        ${extra.color || ''}
        float lying = smoothstep(0.55, 0.85, vFace.y) * ${extra.snow ?? '1.0'};
        float patchy = 0.25 + 0.75 * smoothstep(0.05, 0.42, smoothNoise(vSpot.xz * 0.35) + 0.35 * smoothNoise(vSpot.xz * 1.7));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.96), uSnow * lying * patchy);`)
      .replace('#include <opaque_fragment>', `
        shine += vGlow > 1.5 ? diffuseColor.rgb * uNight * 1.5 : diffuseColor.rgb * vec3(1.0, 0.74, 0.45) * vGlow * uNight * 1.25;
        ${extra.light || ''}
        outgoingLight += shine;
        #include <opaque_fragment>`);
  };
  return material;
}

function buildSky(scene, uniforms) {
  const HIGH_MOON = new THREE.Vector3(0.45, 0.8, 0.4); // 달이 낮게 떴거나 없을 때 쓰는 방향
  const own = { uSunWay: { value: new THREE.Vector3(0, 1, 0) }, uMoonWay: { value: new THREE.Vector3(0, -1, 0) }, uCloud: { value: 1 }, uDark: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 20), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own },
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uSkyLow, uSkyTop, uSunWay, uMoonWay;
      uniform float uTime, uCloud, uDark;
      varying vec3 vWay;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 way = normalize(vWay);
        float high = max(way.y, 0.0);
        vec3 color = mix(uSkyLow, uSkyTop, pow(high, 0.55));
        // 해가 있는 쪽 지평선이 더 붉다.
        float side = max(dot(normalize(vec3(way.x, 0.05, way.z)), normalize(vec3(uSunWay.x, 0.05, uSunWay.z))), 0.0);
        float dusk = exp(-pow(uSunWay.y / 0.16, 2.0));
        color += vec3(0.75, 0.26, 0.08) * dusk * pow(side, 4.0) * exp(-high * 6.0) * 0.7;
        // 별
        vec2 grid = way.xz / (way.y + 0.35) * 110.0;
        vec2 cell = floor(grid);
        float star = step(0.993, hash(cell)) * (1.0 - smoothstep(0.08, 0.2, length(fract(grid) - 0.5))) * uDark * smoothstep(0.08, 0.35, high) * (0.6 + 0.4 * sin(uTime * 2.0 + hash(cell + 3.0) * 40.0));
        color += star * 0.8;
        // 장난감 같은 해와 달
        float sun = dot(way, normalize(uSunWay));
        color = mix(color, vec3(1.0, 0.92, 0.66), smoothstep(0.9988, 0.9991, sun));
        color += vec3(1.0, 0.72, 0.4) * pow(max(sun, 0.0), 260.0) * 0.45;
        float moon = dot(way, normalize(uMoonWay));
        color = mix(color, vec3(0.93, 0.95, 1.0), smoothstep(0.99925, 0.9994, moon) * (0.25 + 0.75 * uDark));
        color += vec3(0.5, 0.6, 0.9) * pow(max(moon, 0.0), 500.0) * 0.35 * uDark;
        // 납작한 구름
        vec2 at = way.xz / (way.y + 0.16) * 1.15 + uTime * 0.004;
        float puff = noise(at * 1.7) * 0.6 + noise(at * 4.1 + 7.0) * 0.28 + noise(at * 9.0) * 0.12;
        float cloud = smoothstep(0.56, 0.62, puff) * smoothstep(0.03, 0.2, high);
        float lower = smoothstep(0.62, 0.74, puff);
        vec3 white = mix(uSkyLow * 1.05 + 0.08, vec3(1.0), 0.75 * uCloud) * (0.25 + 0.75 * uCloud);
        color = mix(color, mix(white, white * 0.9, lower), cloud * (0.35 + 0.5 * uCloud));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  const sun = new THREE.DirectionalLight('#fff', 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 900 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.25;
  const fill = new THREE.HemisphereLight('#fff', '#8d8a80', 1);
  scene.add(sun, sun.target, fill);
  scene.fog = new THREE.Fog('#cfe6f2', 180, 2300);

  const stops = SKY_STOPS.map((stop) => ({ ...stop, ...Object.fromEntries(['top', 'low', 'sun'].map((key) => [key, new THREE.Color(stop[key])])) }));
  const [sunWay, moonWay, tint] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()];
  return {
    // ms: 보여줄 시각, around: 그림자를 드리울 자리, minutes: 서울의 자정부터 지난 분
    update(ms, minutes, around, camera, gloomy) {
      skyWay(sunSpot(ms), sunWay);
      skyWay(moonSpot(ms), moonWay);
      const high = sunWay.y;
      const above = stops.findIndex(({ at }) => at > high);
      const next = above < 0 ? stops.length - 1 : Math.max(above, 1);
      const [a, b] = [stops[next - 1], stops[next]];
      const k = clamp01((high - a.at) / (b.at - a.at));
      const value = (key) => mix(a[key], b[key], k);
      uniforms.uSkyTop.value.lerpColors(a.top, b.top, k);
      uniforms.uSkyLow.value.lerpColors(a.low, b.low, k);
      // 눈이 오는 날은 하늘이 뿌옇다.
      const pale = tint.copy(uniforms.uSkyLow.value).multiplyScalar(0.95);
      uniforms.uSkyTop.value.lerp(pale, gloomy * 0.45);
      own.uSunWay.value.copy(sunWay);
      own.uMoonWay.value.copy(moonWay);
      own.uCloud.value = value('cloud');
      own.uDark.value = 1 - ease(-0.2, 0, high);
      uniforms.uNight.value = 1 - ease(-0.06, 0.1, high);
      uniforms.uLate.value = minutes < 360 ? ease(0, 90, minutes) * (1 - ease(300, 360, minutes)) : 0;
      scene.fog.color.copy(uniforms.uSkyLow.value);
      scene.fog.near = mix(180, 90, gloomy);
      scene.fog.far = mix(3600, 2000, gloomy);
      dome.position.copy(camera.position);

      // 해가 지면 같은 조명이 달빛이 된다. 바뀌는 순간엔 빛이 약해서 티가 나지 않는다.
      const moonlit = high < -0.04;
      const way = moonlit ? (moonWay.y > 0.25 ? moonWay : HIGH_MOON) : sunWay;
      sun.color.lerpColors(a.sun, b.sun, k);
      sun.intensity = value('power') * mix(1, 0.7, gloomy) * (moonlit ? ease(-0.04, -0.09, high) : ease(-0.04, 0.02, high));
      fill.intensity = value('fill') * mix(1, 1.15, gloomy);
      fill.color.copy(uniforms.uSkyTop.value).lerp(uniforms.uSkyLow.value, 0.5).lerp(tint.set('#ffffff'), 0.45);
      // 그림자가 덜덜거리지 않게 자리를 조금씩 건너뛴다.
      sun.target.position.set(Math.round(around.x / 4) * 4, 0, Math.round(around.z / 4) * 4);
      sun.position.copy(way).setY(Math.max(way.y, 0.14)).normalize().multiplyScalar(420).add(sun.target.position);
      return high;
    },
    sun,
  };
}
