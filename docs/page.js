(() => {
  'use strict';
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const menu = one('.menu');
  const nav = one('#nav');
  const menuOpen = () => nav.classList.contains('open');
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    nav.classList.toggle('open', open);
  }
  menu.addEventListener('click', event => {
    setMenu(!menuOpen());
    if (menuOpen() && event.detail === 0) one('a', nav).focus();
  });
  document.addEventListener('click', event => {
    if (menuOpen() && !menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuOpen()) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (menuOpen() && !nav.contains(event.target) && event.target !== menu) setMenu(false);
  });
  matchMedia('(max-width:970px)').addEventListener('change', () => setMenu(false));

  // Оставляем системный проигрыватель, если скрипты отключены.
  function setupFilm() {
    const frame = one('.film');
    const video = one('#lesson');
    const controls = one('.film-controls', frame);
    const play = one('.play', frame);
    const expand = one('.expand', frame);
    const bar = one('input[type=range]', frame);
    const timer = one('.time', frame);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let automatic = !reduce.matches && !navigator.connection?.saveData;
    let visible = false;
    let stopped = false;

    function syncButton() {
      frame.classList.toggle('playing', !video.paused);
      play.setAttribute('aria-label', video.paused ? 'Смотреть видео' : 'Пауза');
    }
    function syncProgress() {
      if (!Number.isFinite(video.duration) || !video.duration) return;
      const remaining = Math.ceil(video.duration - video.currentTime);
      timer.textContent = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
      bar.max = video.duration;
      bar.value = video.currentTime;
      bar.style.setProperty('--elapsed', (100 * video.currentTime / video.duration) + '%');
      bar.setAttribute('aria-valuetext', Math.floor(video.currentTime) + ' из ' + Math.round(video.duration) + ' секунд');
    }
    function fail() {
      if (!one('.film-error', frame).hidden) return;
      video.controls = false;
      controls.hidden = true;
      one('.film-error a',frame).href = one('source', video).src;
      one('.film-error',frame).hidden = false;
      video.style.visibility = 'hidden';
      frame.style.background = 'center / cover no-repeat url("' + video.poster + '")';
    }
    function start() {
      video.play().catch(error => {
        if (error.name === 'NotSupportedError') fail();
        syncButton();
      });
    }
    function syncVisibility() {
      if (document.hidden || !visible || one('#booking').open) video.pause();
      else if (automatic && !stopped && video.paused) start();
    }
    function toggle() {
      stopped = !video.paused;
      if (stopped) video.pause();
      else {
        automatic = true;
        start();
      }
    }
    function expanded() {
      return document.fullscreenElement === frame || frame.classList.contains('expanded');
    }
    function syncExpand() {
      expand.setAttribute('aria-label', expanded() ? 'Свернуть видео' : 'На весь экран');
      one('path',expand).setAttribute('d',expanded()
        ? 'M4 10h6V4m4 0v6h6m0 4h-6v6m-4 0v-6H4'
        : 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6');
    }
    async function toggleExpand() {
      if (document.fullscreenElement === frame) return document.exitFullscreen();
      if (frame.classList.contains('expanded')) {
        frame.classList.remove('expanded');
        syncExpand();
        return;
      }
      if (frame.requestFullscreen && document.fullscreenEnabled) {
        try {
          await frame.requestFullscreen();
          return;
        } catch { /* Встроенный браузер может запретить полноэкранный режим. */ }
      }
      if (video.webkitEnterFullscreen && video.webkitSupportsFullscreen) {
        try { video.webkitEnterFullscreen(); return; } catch { /* Разворачиваем в окне. */ }
      }
      frame.classList.add('expanded');
      syncExpand();
    }

    video.addEventListener('error', fail);
    all('source', video).at(-1).addEventListener('error', fail);
    if (video.error || video.networkState === video.NETWORK_NO_SOURCE && !all('source',video).some(source => video.canPlayType(source.type))) return fail();
    video.muted = true;
    video.controls = false;
    controls.hidden = false;
    play.addEventListener('click', toggle);
    video.addEventListener('click', toggle);
    video.addEventListener('play', syncButton);
    video.addEventListener('pause', syncButton);
    video.addEventListener('loadedmetadata', syncProgress);
    video.addEventListener('timeupdate', syncProgress);
    bar.addEventListener('input', () => {
      if (video.readyState > 0) video.currentTime = Number(bar.value);
      syncProgress();
    });
    expand.addEventListener('click', toggleExpand);
    document.addEventListener('fullscreenchange', syncExpand);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && frame.classList.contains('expanded')) toggleExpand();
    });
    document.addEventListener('visibilitychange', syncVisibility);
    reduce.addEventListener('change', () => {
      automatic = !reduce.matches;
      if (!automatic) video.pause();
      else syncVisibility();
    });
    new MutationObserver(syncVisibility).observe(one('#booking'), {attributes:true,attributeFilter:['open']});
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.intersectionRatio >= 0.25 || expanded();
        syncVisibility();
      }, {threshold:[0,0.25]}).observe(frame);
    } else {
      visible = true;
      syncVisibility();
    }
    syncButton();
    syncProgress();
  }
  setupFilm();

  const booking = one('#booking');
  const time = one('#time');
  const channels = {tg: 'https://t.me/beflexifit', wa: 'https://wa.me/79309880007'};
  const intro = 'Здравствуйте! Хочу записаться на пилатес на реформере на бульваре Генерала Карбышева, 16.';
  const formats = {
    group: 'Интересует мини-группа до 3 человек.',
    solo: 'Хочу заниматься индивидуально с тренером.',
    any: 'Помогите, пожалуйста, выбрать между мини-группой и индивидуальным занятием.'
  };
  function updateChats(root, message) {
    all('[data-chat]', root).forEach(link => {
      link.href = channels[link.dataset.chat] + '?text=' + encodeURIComponent(message);
    });
  }
  function draft() {
    const format = one('input[name=format]:checked', booking).value;
    const when = time.value.trim();
    const first = booking.dataset.mode === 'price'
      ? 'Здравствуйте! Интересует пилатес на реформере на бульваре Генерала Карбышева, 16.'
      : intro;
    const description = booking.dataset.mode === 'price' && format === 'any'
      ? 'Рассматриваю и мини-группу, и индивидуальные занятия.'
      : formats[format];
    const message = [first, description, when && 'Мне удобно ' + when, 'Подскажите, пожалуйста, стоимость и свободное время.'];
    updateChats(booking, message.filter(Boolean).join('\n'));
  }
  updateChats(one('.contacts'), intro + ' Подскажите, пожалуйста, стоимость и свободное время.');
  booking.addEventListener('input', draft);
  all('[data-book]').forEach(link => link.addEventListener('click', event => {
    if (!booking.showModal) return;
    event.preventDefault();
    const key = link.dataset.book;
    booking.dataset.mode = key;
    const choice = one('input[value="' + (key === 'price' ? 'any' : key) + '"]', booking);
    choice.checked = true;
    one('#booking-title').textContent = key === 'price' ? 'Цены и расписание' : 'Запись на занятие';
    one('#hint').textContent = key === 'price'
      ? 'Отправьте вопрос в удобном мессенджере. Администратор пришлёт цены и расписание.'
      : 'Отправьте сообщение в удобном мессенджере. Администратор уточнит стоимость и подтвердит время.';
    draft();
    booking.showModal();
    booking.scrollTop = 0;
    choice.focus({preventScroll:true});
  }));
  one('.close').addEventListener('click', () => booking.close());
  booking.addEventListener('click', event => {
    if (event.target !== booking) return;
    const rect = booking.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) booking.close();
  });
})();
