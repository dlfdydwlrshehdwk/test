// 낮과 밤: 밤을 칠하는 셰이더와 하늘의 해와 달

// 여기 숫자를 바꾸면 느낌이 달라진다.
const NIGHT_LOOK = {
  dark: 0.26, // 밤의 밝기. 1이면 낮과 같다.
  dusk: 0.5, // 해가 뜨고 지는 곳의 노을 세기
  edge: 0.15, // 낮과 밤의 경계가 번지는 폭
  seconds: 120, // 하루가 지나는 시간(초)
};

// uSun: 해가 머리 위에 있는 방향. nightGrade는 밝기에 비례하는 색(리니어)을, nightScreen은 화면 색(sRGB)을 받는다.
const NIGHT_CHUNK = `
  uniform vec3 uSun;
  float sunAt(vec3 p) { return dot(normalize(p), uSun); }
  float nightAt(vec3 p) { return 1.0 - smoothstep(-${NIGHT_LOOK.edge.toFixed(3)}, ${(NIGHT_LOOK.edge * 0.8).toFixed(3)}, sunAt(p)); }
  vec3 nightGrade(vec3 color, vec3 p) {
    float grey = dot(color, vec3(0.3, 0.59, 0.11));
    vec3 night = mix(color, vec3(grey), 0.35) * vec3(0.55, 0.85, 1.75) * ${NIGHT_LOOK.dark.toFixed(3)} + vec3(0.001, 0.002, 0.006);
    vec3 shaded = mix(color, night, nightAt(p));
    float low = (sunAt(p) - 0.03) / 0.1;
    return shaded * mix(vec3(1.0), vec3(1.5, 0.86, 0.6), exp(-low * low) * ${NIGHT_LOOK.dusk.toFixed(3)});
  }
  vec3 nightScreen(vec3 color, vec3 p) {
    return pow(nightGrade(pow(max(color, 0.0), vec3(2.2)), p), vec3(1.0 / 2.2));
  }`;

// 돌려주는 것: { point(해가 도는 정도(바퀴), 한 해가 지난 정도) }
function buildDaylight({ scene, uniforms }) {
  // 지구 너머 하늘에 떠 있는 장난감 해와 달
  const ball = (size, colors, glow) => {
    const shape = new THREE.IcosahedronGeometry(size, 2);
    const tints = [];
    const tint = new THREE.Color();
    for (let i = 0; i < shape.attributes.position.count; i += 3) {
      tint.set(colors[Math.floor(scatter(i) * colors.length)]);
      for (let k = 0; k < 3; k += 1) tints.push(tint.r, tint.g, tint.b);
    }
    shape.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true }));
    const halo = lightSprite(THREE, glow, size * 7);
    halo.renderOrder = -1;
    halo.material.opacity = 0.8;
    mesh.add(halo);
    scene.add(mesh);
    return mesh;
  };
  const sun = ball(0.17, ['#ffd45e', '#ffc93f', '#ffdf83'], 0xffa53a);
  const moon = ball(0.085, ['#e9ecf4', '#d5dae8', '#c3cadd', '#f4f6fb'], 0x7f93d6);
  return {
    point(turns, year) {
      const lon = -turns * 360;
      uniforms.uSun.value.copy(direction(-10 * Math.cos((year + 0.03) * Math.PI * 2), lon));
      sun.position.copy(uniforms.uSun.value).multiplyScalar(3.2);
      moon.position.copy(direction(12, lon + 165)).multiplyScalar(2.6);
    },
  };
}
