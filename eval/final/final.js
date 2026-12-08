// 한 장씩 넘기기: ←/→, PageUp/PageDown, 스페이스, Home/End, 화면 아래 단추. 주소 끝 #번호로 그 장을 바로 연다
// 1280×800(16:10) 무대를 창 크기에 맞춰 비율 그대로 늘리고 줄인다. F 키로 전체 화면
const stage = document.querySelector('.stage');
const slides = [...document.querySelectorAll('.slide')];
const prev = document.getElementById('prev');
const next = document.getElementById('next');
const count = document.getElementById('count');
const live = document.getElementById('live');
let cur = -1;

function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 800);
  stage.style.transform = `scale(${s}) translate(-50%, -50%)`;
}

function show(i) {
  i = Math.max(0, Math.min(slides.length - 1, i));
  if (i === cur) return;
  cur = i;
  slides.forEach((s, n) => { s.hidden = n !== cur; });
  count.textContent = `${cur + 1} / ${slides.length}`;
  prev.disabled = cur === 0;
  next.disabled = cur === slides.length - 1;
  history.replaceState(null, '', `#${cur + 1}`);
  // 스크린리더에 바뀐 장의 제목을 알린다
  live.textContent = slides[cur].getAttribute('aria-label');
}

const fromHash = () => show((parseInt(location.hash.slice(1), 10) || 1) - 1);
addEventListener('hashchange', fromHash);
addEventListener('resize', fit);
prev.addEventListener('click', () => show(cur - 1));
next.addEventListener('click', () => show(cur + 1));
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'f' || e.key === 'F') {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
    return;
  }
  const step = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (e.key === 'Home') show(0);
  else if (e.key === 'End') show(slides.length - 1);
  else if (step) show(cur + (e.shiftKey && e.key === ' ' ? -1 : step));
  else return;
  e.preventDefault();
});
fit();
fromHash();
