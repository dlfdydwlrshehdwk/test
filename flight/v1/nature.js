// 자연 시대의 나라. 건물·밭·집·공항을 빼고, 그 자리에 숲과 동물을 넣는다.
// countries.js의 나라에서 WILD_PROPS와 WILD_LANDMARKS에 있는 것만 남기고, NATURE에 적은 것을 더한다.

const WILD_PROPS = ['pine', 'tree', 'palm', 'cactus', 'mountain', 'dune', 'mesa', 'camel', 'llama', 'kangaroo'];
const WILD_LANDMARKS = ['판다', '매머드', '북극곰', '델리케이트 아치', '무지개 산', '울루루', '십이사도 바위', '피너클스', '코알라',
  '후지산', '온천 원숭이', '베수비오산', '네스호의 괴물', '자이언츠 코즈웨이'];

// 네발 동물. long: 몸길이, tall: 다리 길이, thick: 몸통 두께
function beast(kit, { fur, dark = fur, belly = fur, long = 0.03, tall = 0.014, thick = 0.014, neck = 0.004, head = 0.011, tail = 0.012, horn, antler, mane, trunk, stripes, hump }) {
  const [x, z] = [long * 0.4, thick * 0.32];
  [[x, z], [x, -z], [-x, z], [-x, -z]].forEach(([a, b]) => kit.box(thick * 0.28, tall * 1.2, thick * 0.28, a, 0, b, dark));
  kit.box(long, thick, thick * 0.92, 0, tall, 0, fur);
  kit.box(long * 0.8, thick * 0.25, thick * 0.94, 0, tall, 0, belly);
  if (stripes) [-0.32, -0.14, 0.04, 0.22].forEach((at) => kit.box(long * 0.06, thick * 0.75, thick * 0.96, at * long, tall + thick * 0.28, 0, stripes));
  if (hump) kit.blob([long * 0.3, thick * 0.5, thick * 0.5], long * 0.2, tall + thick * 0.85, 0, hump);
  const [hx, hy] = [long * 0.5 + neck * 0.6, tall + thick * 0.75 + neck];
  if (neck > 0.006) kit.beam([long * 0.42, tall + thick * 0.7, 0], [hx, hy + head * 0.3, 0], thick * 0.42, fur);
  if (mane) kit.ball(head * 1.05, hx, hy + head * 0.4, 0, mane, 8);
  kit.box(head, head * 0.9, head * 0.95, hx + head * 0.4, hy, 0, fur);
  kit.box(head * 0.55, head * 0.45, head * 0.6, hx + head * 1.05, hy, 0, belly);
  [-1, 1].forEach((side) => {
    if (trunk) kit.box(head * 0.2, head * 1.1, head * 0.75, hx + head * 0.1, hy, side * head * 0.8, dark);
    else kit.box(head * 0.22, head * 0.32, head * 0.22, hx + head * 0.1, hy + head * 0.85, side * head * 0.32, dark);
    if (horn) kit.beam([hx + head * 0.3, hy + head * 0.8, side * head * 0.4], [hx + head * 0.4, hy + head * 1.35, side * head * 0.8], head * 0.18, horn);
    if (antler) {
      kit.beam([hx, hy + head * 0.8, side * head * 0.25], [hx - head * 0.4, hy + head * 2, side * head * 0.8], head * 0.14, antler);
      kit.beam([hx - head * 0.2, hy + head * 1.4, side * head * 0.5], [hx + head * 0.5, hy + head * 1.9, side * head * 0.8], head * 0.12, antler);
    }
    if (trunk) kit.beam([hx + head * 0.9, hy + head * 0.1, side * head * 0.35], [hx + head * 1.6, hy + head * 0.05, side * head * 0.4], head * 0.16, '#f3ecd8');
  });
  if (trunk) kit.beam([hx + head * 1.1, hy + head * 0.4, 0], [hx + head * 1.25, tall * 0.3, 0], head * 0.3, fur);
  if (tail) kit.beam([-long * 0.5, tall + thick * 0.8, 0], [-long * 0.5 - tail * 0.7, tall + thick * 0.8 + (stripes ? tail * 0.5 : -tail * 0.6), 0], thick * 0.17, dark);
}

const BEASTS = {
  tiger: { fur: '#e08a35', belly: '#f6ead6', stripes: '#3a2a20', long: 0.036, tall: 0.012, thick: 0.015, head: 0.013, tail: 0.02 },
  deer: { fur: '#b07a46', belly: '#ecdcc0', long: 0.026, tall: 0.02, thick: 0.011, neck: 0.012, head: 0.008, tail: 0.004, antler: '#8a6a45' },
  reindeer: { fur: '#8f7d6b', belly: '#efe9df', long: 0.028, tall: 0.02, thick: 0.012, neck: 0.01, head: 0.009, tail: 0.004, antler: '#d9c9ac' },
  bear: { fur: '#5b4232', belly: '#6d5140', long: 0.034, tall: 0.01, thick: 0.02, head: 0.014, tail: 0 },
  boar: { fur: '#6b5344', belly: '#7d6351', long: 0.028, tall: 0.008, thick: 0.015, neck: 0, head: 0.012, tail: 0.006 },
  elephant: { fur: '#8f959c', dark: '#7f858c', long: 0.05, tall: 0.022, thick: 0.03, head: 0.02, tail: 0.014, trunk: true },
  bison: { fur: '#6a4a32', dark: '#4b3424', long: 0.042, tall: 0.013, thick: 0.02, neck: 0, head: 0.015, tail: 0.012, horn: '#e9e0cc', hump: '#4b3424' },
  lion: { fur: '#d9a55a', belly: '#ecca92', long: 0.034, tall: 0.013, thick: 0.014, head: 0.012, tail: 0.018, mane: '#8f5a2c' },
  oryx: { fur: '#efe6d6', dark: '#7a5a40', long: 0.028, tall: 0.019, thick: 0.012, neck: 0.009, head: 0.008, tail: 0.01, antler: '#4b3b30' },
  jaguar: { fur: '#d99a3e', belly: '#f3e2c0', stripes: '#5a3c22', long: 0.032, tall: 0.011, thick: 0.013, head: 0.012, tail: 0.016 },
  wolf: { fur: '#8b8d92', dark: '#6b6d73', belly: '#d9d8d4', long: 0.03, tall: 0.014, thick: 0.011, head: 0.01, tail: 0.014 },
  fox: { fur: '#d5733a', dark: '#5b3a2a', belly: '#f6ece0', long: 0.026, tall: 0.01, thick: 0.01, head: 0.01, tail: 0.018 },
  hippo: { fur: '#8b7480', belly: '#b08d92', long: 0.04, tall: 0.008, thick: 0.024, neck: 0, head: 0.018, tail: 0.004 },
};
Object.entries(BEASTS).forEach(([name, look]) => { PROPS[name] = (kit) => beast(kit, look); });
WILD_PROPS.push(...Object.keys(BEASTS));

// 사람이 기르는 동물이라 현대에만 나온다.
const FARM = {
  sheep: { fur: '#f3efe6', dark: '#3f3a38', belly: '#e6e0d4', long: 0.026, tall: 0.009, thick: 0.017, neck: 0, head: 0.009, tail: 0.003 },
  cow: { fur: '#f1ebe0', dark: '#cdbfa8', long: 0.036, tall: 0.013, thick: 0.017, head: 0.012, tail: 0.016, horn: '#6b5a48', hump: '#e6dccb' },
};
Object.entries(FARM).forEach(([name, look]) => { PROPS[name] = (kit) => beast(kit, look); });

// put(소품, [[위도, 경도, 크기, 방향], …]), grow(소품, [남, 북, 서, 동], 개수, 크기, …소품 설정)
const NATURE = {
  대한민국({ put, grow }) {
    put('tiger', [[37.3, 127.6, 1.35, 0.3], [35.75, 127.3, 1.2, 2.8]]);
    put('deer', [[36.6, 127.2, 1.2, 0.4], [36.4, 127.5, 1.05, 0.9], [35.3, 128.5, 1.15, 2.7], [36.5, 128.9, 1.1, 0.2]]);
    put('bear', [[37.7, 128.3, 1.2, -0.3]]);
    put('mountain', [[37.62, 127.1, 0.55], [36.0, 128.95, 0.5], [35.0, 127.2, 0.42]], 0.085, 0.12, 0.85, '#7b8070', '#5c8a4c');
    grow('pine', [36.6, 38.4, 126.7, 129.3], 26, 0.9);
    grow('tree', [34.5, 37.4, 126.4, 129.3], 34, 0.85, '#6a9f4c');
    grow('pine', [34.4, 36.6, 126.4, 129.3], 18, 0.8);
  },
  일본({ put, grow }) {
    put('deer', [[34.8, 135.9, 1.05, 0.3], [34.6, 133.3, 0.95, 2.8], [35.3, 134.2, 0.95, 0.5]]);
    put('bear', [[43.3, 142.4, 1.2, 0.3], [40.3, 140.9, 1, 2.8]]);
    put('boar', [[36.5, 139.6, 1, 0.4], [33, 130.8, 0.95, 0.2]]);
    grow('pine', [42, 45.4, 140, 145.2], 18, 0.8, true);
    grow('pine', [36, 41.4, 137, 141.8], 26, 0.75);
    grow('tree', [31, 37, 129.8, 140.6], 30, 0.75, '#5f9a4a');
    grow('tree', [33.5, 37, 131, 140.6], 10, 0.75, '#f3b1c8');
  },
  이탈리아({ put, grow }) {
    put('wolf', [[42.2, 13.1, 1.15, 0.3], [42.6, 12.6, 1, 0.7]]);
    put('deer', [[45.3, 9.2, 1.1, 0.3], [44.4, 11.5, 1.05, 2.8]]);
    put('boar', [[43.4, 11.2, 1.1, 0.4], [40, 9.1, 1, 0.2]]);
    put('bear', [[46.1, 11.2, 1, 2.8]]);
    grow('tree', [43.5, 45.8, 7.5, 12.5], 24, 0.85);
    grow('tree', [37, 43.4, 11, 18], 30, 0.8, '#7f9f52');
    grow('pine', [42, 46.8, 7, 13.6], 20, 0.8);
    grow('tree', [39, 41.2, 8.3, 9.8], 9, 0.8, '#7f9f52');
  },
  영국({ put, grow }) {
    put('deer', [[57.9, -4.6, 1.1, 0.3], [52.4, -1.6, 1.15, 2.8], [55.4, -3.6, 1, 0.5]]);
    put('fox', [[51.6, -0.9, 1.2, 0.3], [53.9, -1.4, 1.1, 2.8]]);
    put('boar', [[51.1, -2.4, 1.05, 0.4]]);
    grow('tree', [50.4, 55, -4.8, 1.5], 44, 0.85, '#5f9a4a');
    grow('pine', [55, 58.5, -5.8, -2.2], 24, 0.8);
    grow('tree', [54.1, 55.1, -8, -5.7], 7, 0.75, '#5f9a4a');
  },
  인도({ put, grow }) {
    put('elephant', [[14.6, 76.6, 1.25, 0.3], [13.6, 77.6, 0.95, 0.5], [26, 92, 1.05, 2.8]]);
    put('tiger', [[22.6, 79.8, 1.4, 0.3], [24, 86, 1.2, 2.8]]);
    put('lion', [[22.3, 71.2, 1.3, 0.3]]);
    put('deer', [[25.9, 78.6, 1.25, 0.4], [25.3, 79.8, 1.1, 0.8], [18.6, 76.8, 1.2, 2.8]]);
    grow('tree', [10, 29, 74.5, 87.5], 50, 1.05, '#6f9f4e');
    grow('palm', [8.4, 19, 73.5, 84], 24, 1.05);
    grow('tree', [23, 28, 90, 96], 16, 1.05, '#3f7f43');
    grow('pine', [29.5, 34, 74.5, 80], 14, 0.95);
  },
  캄보디아({ put, grow }) {
    put('elephant', [[13.4, 103.9, 1.3, 0.3], [13.15, 104.5, 1, 0.5], [12.1, 106.1, 1.2, 2.8]]);
    put('tiger', [[12.1, 104.3, 1.2, 2.8], [13.9, 106.6, 1.1, 0.3]]);
    grow('tree', [10.6, 14.4, 102.5, 107.3], 60, 1.15, '#3f7f43');
    grow('palm', [10.6, 14.3, 102.5, 106.5], 22, 1.05);
  },
  중국({ put, grow }) {
    put('tiger', [[45.5, 127.5, 1.7, 0.3], [26.5, 112, 1.6, 2.8]]);
    put('elephant', [[33.8, 111.5, 1.5, 0.3], [32.6, 113.8, 1.2, 0.5]]);
    put('deer', [[36.5, 109, 1.7, 0.3], [35.7, 110.6, 1.5, 0.8], [43.5, 117, 1.7, 2.7]]);
    put('mountain', [[40.6, 113, 0.5], [37.8, 112.2, 0.55], [34, 108.4, 0.55], [30, 118.6, 0.45]], 0.085, 0.12, 0.75, '#83857a', '#7f9a5c');
    grow('tree', [22, 38, 104, 121], 60, 1.1, '#5c9a4b');
    grow('pine', [38, 52, 114, 133], 44, 1.1);
  },
  우즈베키스탄({ grow }) {
    grow('tree', [38, 44, 60, 72], 20, 0.8, '#7da352');
  },
  아랍에미리트({ put, grow }) {
    put('oryx', [[24.2, 54.9, 1.3, 0.3], [24.05, 55.3, 1.15, 0.6], [23.2, 52.9, 1.2, 2.8], [24.85, 55.6, 1.15, 0.2]]);
    put('dune', [[24.6, 55.35, 0.9, 0.3], [25.1, 55.75, 0.7], [24.05, 54.3, 0.9, -0.2], [23.9, 52.5, 0.7, 0.2]], '#dfa95f');
    grow('palm', [24, 25.6, 53.5, 56], 12, 1);
  },
  러시아({ put, grow }) {
    put('reindeer', [[68.5, 75, 2.2, 0.3], [67.6, 80, 1.9, 0.7], [69.8, 112, 2.1, 2.8], [66, 50, 2, 0.3], [67.5, 150, 2, 0.4]]);
    put('bear', [[57, 72, 2.4, 0.3], [58, 105, 2.3, 2.8], [55, 158.5, 1.8, 0.4], [60, 45, 2.2, 0.5]]);
    put('tiger', [[47, 135.5, 1.9, 0.6]]);
    grow('pine', [50, 64, 33, 140], 90, 1.2);
    grow('pine', [62, 70, 34, 150], 30, 1.1, true);
  },
  프랑스({ put, grow }) {
    put('deer', [[47.4, 0.8, 1.35, 0.3], [47.1, 1.5, 1.15, 0.8], [48.9, 5.4, 1.25, 2.8]]);
    put('boar', [[45.4, 0.7, 1.35, 0.3], [45.1, 1.2, 1.15, 0.6]]);
    put('bear', [[44.3, 2.6, 1.3, 2.8]]);
    put('mountain', [[45.2, 2.9, 0.55], [44.9, 3.6, 0.42]], 0.085, 0.1, 1, '#7f8a6b', '#6f9a55');
    grow('tree', [43.6, 50.3, -3.5, 7.4], 60, 1);
    grow('pine', [44.2, 49.5, 2.5, 7.6], 24, 0.95);
  },
  이집트({ put, grow }) {
    put('hippo', [[29.3, 30.6, 1.2, 0.5], [26.7, 32.3, 1.1, 2.6]]);
    put('lion', [[27.9, 29.3, 1.4, 0.3], [25.2, 30.8, 1.25, 2.8]]);
    put('elephant', [[23.6, 31.5, 1.2, 0.3]]);
    put('dune', [[28.9, 28.3, 1.1, 0.2], [26.4, 29.6, 1.1, -0.2], [23, 30.2, 1.05, 0.3], [27.3, 30, 0.8, 0.1]]);
    put('mountain', [[27.7, 32.7, 0.5], [26.2, 33.55, 0.5], [25, 34.2, 0.5]], 0.085, 0.11, 1, '#b0805a', '#c79c68');
    grow('palm', [22.3, 31.3, 30.3, 33.2], 26, 1);
  },
  미국({ put, grow }) {
    put('bison', [[42, -101, 1.9, 0.3], [40.6, -98.6, 1.7, 0.5], [38.4, -101, 1.8, 2.8], [44.8, -98.5, 1.7, 0.2], [36.4, -98, 1.7, 0.4]]);
    put('bear', [[43.8, -119, 1.8, 0.3], [45.5, -91, 1.7, 2.8]]);
    put('deer', [[37.5, -87, 1.8, 0.3], [40.8, -82.6, 1.7, 2.8], [33.2, -94.4, 1.6, 0.5]]);
    put('mountain', [[42, -113.6, 0.6], [35.6, -105.8, 0.55], [44, -72.5, 0.4]], 0.085, 0.13, 0.55, '#857f73', '#8f9264');
    grow('tree', [30.8, 44, -94, -75], 66, 1.15);
    grow('pine', [40, 48.8, -123.5, -110], 26, 1.1);
    grow('pine', [43, 49, -97, -68], 20, 1.1);
  },
  페루({ put, grow }) {
    put('jaguar', [[-7.4, -75.4, 1.4, 0.3], [-11.3, -71.6, 1.25, 2.8]]);
    put('llama', [[-10.2, -77, 1.2, 0.4], [-13.7, -73.2, 1.25, 2.7]]);
    put('mountain', [[-11.6, -74.9, 0.7], [-13.7, -73.9, 0.65], [-14.9, -71, 0.7], [-6.8, -78.3, 0.55]], 0.085, 0.14, 0.5, '#8a806c', '#97905f');
    grow('tree', [-13, -0.8, -77, -69.5], 62, 1.05, '#3c7d42');
    grow('palm', [-11, -1, -76.8, -70.5], 14, 1);
  },
  호주({ put, grow }) {
    put('kangaroo', [[-33.2, 142, 1.5, 0.3], [-24.8, 144.8, 1.4, 2.8], [-31.6, 118.6, 1.4, 0.3]]);
    grow('tree', [-37.5, -13, 141.5, 153], 46, 1.15, '#6d9653');
    grow('tree', [-34.5, -30, 115.5, 122], 12, 1, '#6d9653');
    grow('palm', [-16.5, -11.5, 126, 143], 14, 1.05);
  },
};
