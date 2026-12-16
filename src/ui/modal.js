import { el, showCoach } from './hud.js';

function sheetHTML(title, tip, body) {
  return '<div class="sheet-head"><div><h2>' + title + '</h2>' +
    (tip ? '<p class="tip">' + tip + '</p>' : '') +
    '</div><button class="close" data-close>✕</button></div>' +
    '<div class="sheet-body">' + body + '</div>';
}

export function openSheet(title, tip, body) {
  el.sheet.innerHTML = sheetHTML(title, tip, body);
  el.modal.classList.add('open');
  el.toasts.classList.add('up');
  const c = document.querySelector('.coach');
  if (c) c.remove();
}

export function closeSheet() {
  el.modal.classList.remove('open');
  el.toasts.classList.remove('up');
  setTimeout(() => showCoach(false), 500);
}

export function initModal() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { closeSheet(); }
  });
  el.modal.addEventListener('click', (e) => {
    if (e.target === el.modal) closeSheet();
  });
  // 手机软键盘弹出时自动顶起弹层，防止输入框与按钮被遮挡
  if (window.visualViewport) {
    const syncKb = () => {
      const diff = window.innerHeight - window.visualViewport.height;
      const kbOpen = diff > 120;
      el.modal.classList.toggle('kb-up', kbOpen);
      el.modal.style.paddingBottom = kbOpen ? (diff + 16) + 'px' : '';
    };
    window.visualViewport.addEventListener('resize', syncKb);
  }
}
