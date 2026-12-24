// 자연 시대의 탈것: 통나무 뗏목. 길이 1, 앞쪽이 +Z, 물에 잠기는 선이 y=0

// 물살: 배 둘레의 거품과 뒤로 퍼지는 두 줄. wide, long: 배 폭과 길이의 절반, pointed: 앞뒤가 뾰족한 정도
function buildFoam(THREE, { wide, long, pointed = 0 }) {
  const uniforms = { uTime: { value: 0 }, uSpeed: { value: 0 }, uDay: { value: 1 } };
  const object = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3).rotateX(-Math.PI / 2).translate(0, -0.012, -0.72), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime, uSpeed, uDay;
      varying vec2 vAt;
      const float WIDE = ${wide.toFixed(3)}, LONG = ${long.toFixed(3)}, POINTED = ${pointed.toFixed(3)};
      void main() {
        float ragged = 0.018 * sin(vAt.y * 31.0 + uTime * 5.0) + 0.014 * sin(vAt.x * 43.0 - uTime * 3.0);
        float along = min(abs(vAt.y) / LONG, 1.0);
        vec2 box = abs(vAt) - vec2(WIDE * (1.0 - POINTED * along * along * along), LONG);
        float around = length(max(box, 0.0)) + ragged;
        float ring = 1.0 - smoothstep(0.05, 0.065, around);
        float back = max(-vAt.y - 0.3, 0.0);
        float arm = abs(abs(vAt.x) - WIDE - back * 0.2) + ragged * 0.8;
        float wake = (1.0 - smoothstep(0.03, 0.045, arm + back * 0.012)) * step(0.02, back) * step(-0.25, sin(back * 16.0 + uTime * 6.0));
        float alpha = max(ring * 0.85, wake * uSpeed * (1.0 - smoothstep(0.5, 1.75, back)));
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(mix(vec3(0.36, 0.45, 0.62), vec3(0.94, 0.99, 1.0), uDay), alpha);
      }`,
    transparent: true, depthWrite: false,
  }));
  object.renderOrder = 2;
  return {
    object,
    setWake(seconds, speed) {
      uniforms.uTime.value = seconds;
      uniforms.uSpeed.value = speed;
    },
    setDay(day) { uniforms.uDay.value = day; },
  };
}

function buildRaft(THREE, mergeGeometries) {
  const kit = landmarkKit(THREE);
  // 통나무 일곱 개. 길이가 조금씩 다르다.
  for (let i = -3; i <= 3; i += 1) {
    const long = 0.92 + 0.08 * scatter(i + 9);
    const bark = i % 2 ? '#a9793f' : '#b98a4c';
    kit.add(new THREE.CylinderGeometry(0.043, 0.043, long, 9).rotateX(Math.PI / 2), bark, i * 0.085, 0.012, 0.03 * (scatter(i + 4) - 0.5));
    [-1, 1].forEach((side) => kit.add(new THREE.CylinderGeometry(0.036, 0.036, 0.004, 9).rotateX(Math.PI / 2), '#e6c78e', i * 0.085, 0.012, side * (long / 2 + 0.002) + 0.03 * (scatter(i + 4) - 0.5)));
  }
  // 가로로 묶은 나무와 밧줄
  [-0.32, 0, 0.32].forEach((z) => {
    kit.add(new THREE.CylinderGeometry(0.02, 0.02, 0.64, 7).rotateZ(Math.PI / 2), '#8a5f34', 0, 0.066, z);
    [-0.255, -0.085, 0.085, 0.255].forEach((x) => kit.box(0.03, 0.03, 0.052, x, 0.06, z, '#e9d9b0'));
  });
  // 돛대와 큰 잎으로 엮은 돛
  kit.tube(0.014, 0.02, 0.82, 0, 0.05, 0.06, '#8a5f34', 7);
  [0.36, 0.8].forEach((y) => kit.add(new THREE.CylinderGeometry(0.011, 0.011, 0.56, 6).rotateZ(Math.PI / 2), '#8a5f34', 0, y, 0.085));
  const rows = 5;
  const columns = 6;
  const cloth = (u, v) => [(u - 0.5) * 0.5, 0.365 + v * 0.43, 0.09 + 0.1 * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + v * 0.75))];
  for (let i = 0; i < columns; i += 1) {
    const [a, b] = [i / columns, (i + 1) / columns];
    const strip = [];
    for (let k = 0; k < rows; k += 1) {
      const [p, q, r, s] = [cloth(a, k / rows), cloth(b, k / rows), cloth(b, (k + 1) / rows), cloth(a, (k + 1) / rows)];
      strip.push(...p, ...q, ...r, ...p, ...r, ...s);
    }
    kit.triangles(strip, i % 2 ? '#d8c07c' : '#e9d69a');
  }
  // 돛줄, 노, 짐
  kit.beam([-0.27, 0.36, 0.085], [-0.24, 0.08, -0.32], 0.006, '#e9d9b0');
  kit.beam([0.27, 0.36, 0.085], [0.24, 0.08, -0.32], 0.006, '#e9d9b0');
  kit.beam([0.1, 0.16, -0.3], [0.2, -0.05, -0.62], 0.018, '#8a5f34');
  kit.box(0.07, 0.012, 0.13, 0.205, -0.045, -0.64, '#a9793f');
  kit.ball(0.05, -0.18, 0.11, -0.18, '#c98d4e', 8);
  kit.ball(0.042, -0.11, 0.1, -0.24, '#7fa552', 8);
  // 뱃사공
  kit.tube(0.028, 0.045, 0.1, 0.07, 0.08, -0.22, '#c4703f', 8);
  kit.ball(0.036, 0.07, 0.21, -0.22, '#e8b88c', 10);
  kit.tube(0.004, 0.06, 0.035, 0.07, 0.228, -0.22, '#e6cf8d', 10);
  kit.beam([0.07, 0.15, -0.2], [0.1, 0.16, -0.3], 0.014, '#e8b88c');

  const object = new THREE.Group();
  object.add(new THREE.Mesh(mergeGeometries(kit.parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })));
  const foam = buildFoam(THREE, { wide: 0.3, long: 0.48 });
  object.add(foam.object);
  // 밤에 돛대에 거는 등불
  const lantern = lightSprite(THREE, 0xffb35a, 1.3);
  lantern.position.set(0, 0.42, 0.06);
  object.add(lantern);
  return {
    object,
    setWake: foam.setWake,
    // night: 0이면 낮, 1이면 밤
    setNight(seconds, night) {
      foam.setDay(1 - night);
      lantern.material.opacity = night * (0.85 + 0.1 * Math.sin(seconds * 7) + 0.05 * Math.sin(seconds * 17));
      lantern.visible = night > 0.01;
    },
  };
}
