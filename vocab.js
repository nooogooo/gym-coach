// 음성 조각 목록. 앱과 음성 제작 도구가 같이 쓴다.
const ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
const TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
const SINO = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
export const nativeNum = n => n === 100 ? '백' : TENS[Math.floor(n / 10)] + ONES[n % 10];
export const sinoNum = n => {
  const t = Math.floor(n / 10);
  return (t > 1 ? SINO[t] : '') + (t ? '십' : '') + SINO[n % 10];
};

// 종목 이름. 전체 이름이 없으면 아래 낱말을 이어 붙여 읽는다.
export const NAMES = `벤치프레스 인클라인벤치프레스 디클라인벤치프레스 덤벨벤치프레스 인클라인덤벨프레스 체스트프레스 체스트플라이 덤벨플라이
케이블플라이 케이블크로스오버 펙덱플라이 푸시업 딥스 스쿼트 백스쿼트 프론트스쿼트 고블릿스쿼트 핵스쿼트 스플릿스쿼트 불가리안스플릿스쿼트 레그프레스
레그익스텐션 레그컬 라잉레그컬 시티드레그컬 런지 워킹런지 리버스런지 스텝업 카프레이즈 힙쓰러스트 힙어브덕션 힙어덕션 글루트브릿지 킥백
데드리프트 루마니안데드리프트 스모데드리프트 스티프레그데드리프트 굿모닝 백익스텐션 랫풀다운 풀업 친업 턱걸이 바벨로우 덤벨로우 시티드로우
케이블로우 티바로우 펜들레이로우 원암덤벨로우 암풀다운 풀오버 페이스풀 숄더프레스 오버헤드프레스 밀리터리프레스 덤벨숄더프레스 아놀드프레스 푸시프레스
사이드레터럴레이즈 레터럴레이즈 프론트레이즈 리어델트플라이 벤트오버레터럴레이즈 업라이트로우 슈러그 바이셉스컬 바벨컬 덤벨컬 해머컬 프리처컬
케이블컬 컨센트레이션컬 트라이셉스익스텐션 트라이셉스푸시다운 케이블푸시다운 라잉트라이셉스익스텐션 오버헤드트라이셉스익스텐션 스컬크러셔 클로즈그립벤치프레스
크런치 케이블크런치 바이시클크런치 싯업 윗몸일으키기 레그레이즈 행잉레그레이즈 러시안트위스트 플랭크 사이드플랭크 데드버그 버드독 마운틴클라이머 버피
케틀벨스윙 파머스워크 점핑잭 로잉머신 트레드밀 사이클 박스점프 월싯 슈퍼맨 클램쉘 우드챱 팔로프프레스`.split(/\s+/);
export const WORDS = `머신 스미스머신 케이블 바벨 덤벨 케틀벨 밴드 이지바 인클라인 디클라인 시티드 라잉 스탠딩 원암 원레그 싱글레그 와이드 와이드그립 클로즈그립
리버스 리버스그립 언더그립 뉴트럴그립 로우 하이 맨몸 어시스트 중량 프레스 플라이 레이즈 익스텐션 컬 풀다운 푸시다운 벤트오버 숄더 체스트 레그
사이드 프론트 리어 오버헤드 벤치 힙 카프 해머 루마니안 불가리안 바이셉스 트라이셉스 랙풀 홀드 워킹`.split(/\s+/);

const ALIAS = { 렛풀다운: '랫풀다운', 래풀다운: '랫풀다운', 랫풀: '랫풀다운', 푸쉬업: '푸시업', 푸쉬: '푸시', 팔굽혀펴기: '푸시업', 데드: null,
  숄더: null, 쇼울더: '숄더', 레트럴: '레터럴', 래터럴: '레터럴', 래터럴레이즈: '레터럴레이즈', 사이드레터럴: '사이드레터럴레이즈', 힙스러스트: '힙쓰러스트', 힙트러스트: '힙쓰러스트', 팩덱: '펙덱',
  롤마니안: '루마니안', 바벨로: '바벨로우', 덤벨로: '덤벨로우', 삼두: '트라이셉스', 이두: '바이셉스', 케이블푸쉬다운: '케이블푸시다운', 싱글암: '원암', 프리쳐: '프리처', 숄더프래스: '숄더프레스', 플라이즈: '플라이', 버피테스트: '버피', 브릿지: '글루트브릿지' };
const ENGLISH = { benchpress: '벤치프레스', inclinebenchpress: '인클라인벤치프레스', squat: '스쿼트', backsquat: '백스쿼트', frontsquat: '프론트스쿼트',
  deadlift: '데드리프트', romaniandeadlift: '루마니안데드리프트', rdl: '루마니안데드리프트', latpulldown: '랫풀다운', pullup: '풀업', chinup: '친업', pushup: '푸시업',
  legpress: '레그프레스', legextension: '레그익스텐션', legcurl: '레그컬', lunge: '런지', overheadpress: '오버헤드프레스', ohp: '오버헤드프레스', shoulderpress: '숄더프레스',
  barbellrow: '바벨로우', dumbbellrow: '덤벨로우', seatedrow: '시티드로우', cablerow: '케이블로우', lateralraise: '레터럴레이즈', facepull: '페이스풀', plank: '플랭크',
  bicepscurl: '바이셉스컬', hammercurl: '해머컬', hipthrust: '힙쓰러스트', calfraise: '카프레이즈', dips: '딥스', crunch: '크런치' };

export const PHRASES = {
  go: '시작하세요', generic: '이번 종목', next: '다음은', nextGeneric: '다음 종목을 준비하세요', ten: '십 초 전',
  done: '모든 운동이 끝났습니다. 수고하셨습니다.', restNow: '쉬세요'
};
export function allClips() {
  const c = { ...PHRASES };
  for (let i = 1; i <= 100; i++) c['c' + i] = nativeNum(i);
  for (let i = 1; i <= 20; i++) c['set' + i] = sinoNum(i) + ' 세트, 시작하세요';
  for (let i = 1; i <= 10; i++) { c['m' + i] = sinoNum(i) + ' 분'; c['mr' + i] = sinoNum(i) + ' 분 쉬세요'; }
  for (let i = 1; i < 60; i++) c['sr' + i] = sinoNum(i) + ' 초 쉬세요';
  for (const n of new Set([...NAMES, ...WORDS])) c['n_' + n] = n;
  return c;
}

const VOC = [...new Set([...NAMES, ...WORDS])].sort((a, b) => b.length - a.length);
const VOCSET = new Set(VOC);
/** 종목 이름을 음성 조각 키 목록으로 바꾼다. 읽을 수 없으면 null */
export function nameKeys(name) {
  let s = String(name).normalize('NFC').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^0-9a-z가-힣]/g, '');
  if (ENGLISH[s]) s = ENGLISH[s];
  if (ENGLISH[s.replace(/s$/, '')]) s = ENGLISH[s.replace(/s$/, '')];
  const split = str => {
    if (!str) return [];
    if (VOCSET.has(str)) return [str];
    for (const w of VOC) if (str.startsWith(w)) { const r = split(str.slice(w.length)); if (r) return [w, ...r]; }
    return null;
  };
  let r = split(s);
  if (!r) {
    for (const [a, b] of Object.entries(ALIAS).sort((x, y) => y[0].length - x[0].length)) {
      if (b && s.includes(a) && !s.includes(b)) s = s.replace(a, b);
    }
    r = split(s);
  }
  return r && r.length ? r.map(w => 'n_' + w) : null;
}
export function restKeys(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  if (!m) return ['sr' + s];
  return s ? ['m' + m, 'sr' + s] : ['mr' + m];
}
