// 지구를 걸어 다니는 사람. 키 1, 발바닥이 원점, 앞쪽이 +Z

function buildWalker(mergeGeometries, uniforms) {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  // 자기 자리의 낮밤을 따르되, 밤에도 알아볼 만큼은 밝다.
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NIGHT_CHUNK}\nuniform vec3 uWalker;`)
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, nightGrade(outgoingLight, uWalker), 0.6);
        #include <opaque_fragment>`);
  };
  const [skin, hair, hide, dark, rope] = ['#e9b98f', '#4a3226', '#b9824a', '#8a5c34', '#e6d3a4'];
  // 관절을 원점으로 삼은 조각
  const limb = (parent, [x, y, z], make) => {
    const kit = landmarkKit(THREE);
    make(kit);
    const joint = new THREE.Group();
    joint.position.set(x, y, z);
    const mesh = new THREE.Mesh(mergeGeometries(kit.parts), paint);
    Object.assign(mesh, { castShadow: true, receiveShadow: true });
    joint.add(mesh);
    parent.add(joint);
    return joint;
  };
  const object = new THREE.Group();
  const body = limb(object, [0, 0.32, 0], (kit) => {
    // 가죽을 두르고 끈으로 묶은 옷
    kit.tube(0.115, 0.17, 0.34, 0, -0.03, 0, hide, 9);
    kit.tube(0.146, 0.152, 0.035, 0, 0.08, 0, rope, 9);
    for (let i = 0; i < 9; i += 1) kit.box(0.06, 0.07, 0.03, Math.sin(i * 0.698) * 0.155, -0.085, Math.cos(i * 0.698) * 0.155, i % 2 ? dark : hide, i * 0.698);
    kit.beam([-0.1, 0.3, 0.06], [0.08, 0.1, 0.13], 0.035, dark);
    // 등에 멘 자루
    kit.ball(0.105, 0, 0.17, -0.17, '#a58a5c', 8);
    kit.tube(0.03, 0.05, 0.05, 0, 0.26, -0.17, rope, 7);
  });
  const head = limb(body, [0, 0.33, 0], (kit) => {
    kit.ball(0.165, 0, 0.15, 0, skin, 12);
    kit.add(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-0.38), hair, 0, 0.165, -0.012);
    kit.ball(0.07, 0, 0.33, -0.06, hair, 7);
    [-1, 1].forEach((side) => {
      kit.ball(0.02, side * 0.06, 0.15, 0.152, '#2b211c', 6);
      kit.ball(0.03, side * 0.165, 0.14, 0, skin, 6);
    });
    kit.ball(0.02, 0, 0.115, 0.165, '#dca67c', 6);
  });
  const legs = [-1, 1].map((side) => limb(object, [side * 0.07, 0.3, 0], (kit) => {
    kit.box(0.075, 0.24, 0.08, 0, -0.26, 0, skin);
    kit.box(0.09, 0.07, 0.14, 0, -0.3, 0.02, dark);
  }));
  const arms = [-1, 1].map((side) => limb(body, [side * 0.135, 0.27, 0], (kit) => {
    kit.box(0.07, 0.11, 0.08, side * 0.01, -0.1, 0, hide);
    kit.box(0.055, 0.17, 0.06, side * 0.01, -0.25, 0, skin);
    kit.ball(0.038, side * 0.01, -0.26, 0, skin, 6);
  }));
  let stride = 0;
  const now = { walk: 0, work: 0 };
  return {
    object,
    // moved: 이번에 걸은 거리(키의 몇 배), pose: 하고 있는 일('chop' 베기, 'dig' 캐기, 'scoop' 뜨기), beat: 한 번 휘두르는 동안 0~1, clock: 지난 시간
    animate({ moved, pose, beat, clock, seconds }) {
      stride += moved * 5.6;
      now.walk += ((moved > 0 ? 1 : 0) - now.walk) * follow(12, seconds);
      now.work += ((pose ? 1 : 0) - now.work) * follow(14, seconds);
      const swing = Math.sin(stride) * now.walk;
      legs[0].rotation.x = swing * 0.85;
      legs[1].rotation.x = -swing * 0.85;
      // 천천히 들었다가 빠르게 내리친다. 0.6에서 닿는다.
      const lift = pose ? ease(0, 0.42, beat) - ease(0.42, 0.6, beat) * 1.15 + ease(0.66, 1, beat) * 0.15 : 0;
      const high = { chop: -2.1, dig: -2.7, scoop: -0.5 }[pose] ?? 0;
      const rest = { chop: -0.85, dig: -0.75, scoop: -0.6 }[pose] ?? 0;
      const breath = Math.sin(clock * 2) * 0.03;
      arms.forEach((arm, i) => {
        const side = i ? 1 : -1;
        arm.rotation.x = (i ? 1 : -1) * swing * 0.75 * (1 - now.work) + now.work * (rest + high * lift * 0.75);
        arm.rotation.z = side * (0.12 + breath) * (1 - now.work) - side * now.work * 0.28;
      });
      const stoop = { chop: 0.12, dig: 0.35, scoop: 0.75 }[pose] ?? 0;
      body.rotation.x = now.walk * 0.1 + now.work * (stoop - lift * 0.3);
      body.rotation.y = pose === 'chop' ? now.work * (0.35 - lift * 0.7) : swing * 0.1;
      body.position.y = 0.32 + Math.abs(Math.cos(stride)) * 0.035 * now.walk - now.work * stoop * 0.05;
      head.rotation.x = -body.rotation.x * 0.6 + breath * 0.5;
      head.rotation.y = -body.rotation.y * 0.6;
    },
  };
}
