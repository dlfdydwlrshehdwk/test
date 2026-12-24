// 나라마다 하나씩 있는 작은 공항. 모양은 모두 같고 자리와 크기만 다르다.
// 공항 좌표: 가로(u)는 활주로 방향, 세로(v)는 남쪽이 +. 활주로 길이가 약 1.1이다.

const AIRPORT = {
  runwayV: 0.1, // 활주로의 세로 위치. 비행기는 그 가운데(가로 0)에 선다.
  liftU: 0.45, // 바퀴가 뜨거나 닿는 자리
  plane: 0.58, // 비행기 길이
  top: 0.035, // 땅에서 활주로 표면까지의 높이
};

// 실제 국제공항 근처에서, 땅 밖으로 넘치지 않는 자리.
// spot: 위도·경도, size: 활주로 길이(나라 모형 폭이 약 1.2일 때), turn: 방향
const AIRPORTS = {
  대한민국: { spot: [37.03, 127.55], size: 0.17, turn: 0 }, // 인천. 바닷가라서 땅 안쪽으로 들였다.
  일본: { spot: [36.8, 139.35], size: 0.12, turn: 0 }, // 도쿄. 바닷가라서 땅이 넓은 북쪽으로 들였다.
  이탈리아: { spot: [43.15, 12.3], size: 0.16, turn: 0 }, // 로마. 반도가 좁아서 조금 북쪽
  영국: { spot: [53, -1.25], size: 0.16, turn: 0 }, // 런던 자리에는 빅벤이 있어서 조금 북쪽
  인도: { spot: [29.2, 76.6], size: 0.16, turn: 0 }, // 델리
  캄보디아: { spot: [11.55, 104.84], size: 0.18, turn: 0 }, // 프놈펜
  중국: { spot: [39.4, 114.77], size: 0.18, turn: 0 }, // 베이징
  우즈베키스탄: { spot: [40.1, 65.6], size: 0.17, turn: 0 }, // 나보이. 타슈켄트는 땅이 좁아 넘친다.
  아랍에미리트: { spot: [23.99, 54.65], size: 0.18, turn: 0 }, // 아부다비
  러시아: { spot: [54.8, 38], size: 0.18, turn: 0 }, // 모스크바
  프랑스: { spot: [49, 3.5], size: 0.18, turn: 0 }, // 파리
  이집트: { spot: [30.41, 31.62], size: 0.18, turn: 0 }, // 카이로
  미국: { spot: [33.64, -84.43], size: 0.18, turn: 0 }, // 애틀랜타
  페루: { spot: [-11.3, -75.37], size: 0.17, turn: 0 }, // 리마
  호주: { spot: [-33.5, 148.17], size: 0.18, turn: 0 }, // 시드니
};

// 공항 좌표 → 나라 모형의 [동쪽, 남쪽] 좌표
function airportPlace(name) {
  const { spot, size, turn } = AIRPORTS[name];
  const [x, z] = projector(COUNTRY_SHAPES[name]).to(spot);
  const long = size * countryGrain(name);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return {
    long,
    center: [x, z],
    to: (u, v) => [x + (u * c + v * s) * long, z + (v * c - u * s) * long],
  };
}

function buildAirport(kit) {
  const { runwayV, top } = AIRPORT;
  kit.sheet(1.14, top, 0.15, 0, 0, runwayV, '#444952');
  for (let i = 0; i < 7; i += 1) kit.sheet(0.07, 0.003, 0.012, (i - 3) * 0.15, top, runwayV, '#f2f3f0');

  // 주기장, 터미널, 관제탑
  kit.sheet(0.62, top - 0.004, 0.13, 0, 0, -0.03, '#b2b6b5');
  kit.sheet(0.46, 0.1, 0.12, -0.04, 0, -0.16, '#eef0ef');
  kit.sheet(0.44, 0.045, 0.124, -0.04, 0.035, -0.16, '#5f93b0');
  kit.sheet(0.5, 0.014, 0.15, -0.04, 0.1, -0.16, '#fafbfa');
  kit.tube(0.022, 0.028, 0.2, 0.28, 0, -0.16, '#eef0ef', 10);
  kit.tube(0.05, 0.04, 0.045, 0.28, 0.2, -0.16, '#3f6f8c', 10);
  kit.tube(0.036, 0.052, 0.014, 0.28, 0.245, -0.16, '#fafbfa', 10);
}
