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
      if (document.hidden || !visible || one('dialog[open]')) video.pause();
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
    const observer = new MutationObserver(syncVisibility);
    all('dialog').forEach(dialog => observer.observe(dialog, {attributes:true,attributeFilter:['open']}));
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

  // Администратор подтверждает время в переписке. Сайт только готовит текст.
  const booking = one('#booking');
  const time = one('#time');
  const format = one('#format');
  const channels = {tg: 'https://t.me/beflexifit', wa: 'https://wa.me/79309880007'};
  const intro = 'Здравствуйте! Хочу записаться на пилатес на реформере на бульваре Генерала Карбышева, 16.';
  function updateChats(root, message) {
    all('[data-chat]', root).forEach(link => {
      link.href = channels[link.dataset.chat] + '?text=' + encodeURIComponent(message);
    });
  }
  let pickedTime = '';
  function draft() {
    const when = time.value.trim();
    const option = format.selectedOptions[0];
    const cost = option.dataset.cost || '';
    one('#cost').value = cost;
    const choice = format.value === 'any'
      ? 'Помогите, пожалуйста, выбрать формат занятия.'
      : option.textContent + ' · ' + cost;
    const question = pickedTime ? 'Подтвердите, пожалуйста, можно ли записаться на это время.' : 'Подскажите, пожалуйста, какое время свободно?';
    const message = [intro, choice, when && 'Мне удобно ' + when, question];
    updateChats(booking, message.filter(Boolean).join('\n'));
  }
  updateChats(one('.contacts'), intro + ' Подскажите, пожалуйста, какое время свободно?');
  time.addEventListener('input', () => {
    pickedTime = '';
    draft();
  });
  format.addEventListener('change', () => {
    if (pickedTime) time.value = pickedTime = '';
    draft();
  });
  // При запросе всех цен сразу показываем и абонементы.
  all('#nav a[href="#formats"], .intro .more').forEach(link => link.addEventListener('click', () => {
    one('#plans').open = true;
  }));
  function openBooking(key, slot = '') {
    if (slot || pickedTime) time.value = slot;
    pickedTime = slot;
    format.value = key;
    draft();
    booking.showModal();
    booking.scrollTop = 0;
  }
  all('[data-book]').forEach(link => link.addEventListener('click', event => {
    if (!booking.showModal) return;
    event.preventDefault();
    openBooking(link.dataset.book);
  }));
  one('.close', booking).addEventListener('click', () => booking.close());
  booking.addEventListener('click', event => {
    if (event.target !== booking) return;
    const rect = booking.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) booking.close();
  });

  // Карбышева, 13А и 16 используют одно расписание в Fitbase (клуб 1).
  // Читаем только публичные занятия. Полное расписание и связь со студией
  // доступны и без ответа виджета.
  function setupSchedule() {
    const section = one('#schedule');
    const panel = one('#next-lessons');
    const first = one('.times', panel);
    const rest = one('#more-times');
    const more = one('.show-times', panel);
    const dateLabel = new Intl.DateTimeFormat('ru-RU', {
      timeZone:'Europe/Moscow', day:'numeric', month:'long', weekday:'short'
    });
    const dateKey = new Intl.DateTimeFormat('sv-SE', {
      timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit'
    });
    const clock = new Intl.DateTimeFormat('ru-RU', {
      timeZone:'Europe/Moscow', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
    });

    function getLesson(event) {
      if (!event || Number(event.isOver) || Number(event.cancel) || Number(event.isOnline) || Number(event.stop_registration)) return;
      const title = String(event.title || '').trim();
      const label = (title + ' ' + (event.place || '')).toLowerCase();
      const reformer = /реформер|reformer/.test(label);
      const room16 = /(?:^|[^а-яa-z0-9])(?:[кk]|карбышева|д(?:ом)?\.?|зал)\s*[,№–-]?\s*16(?![а-яa-z0-9:])/.test(label);
      if (!title || !(room16 || reformer) || /13\s*[аa]|коврик|пилатес[\s-]*мат|mat pilates/.test(label)) return;
      const status = event.status_label?.text || '';
      if (/закрыт|отмен|ожидани|нет мест|мест нет|окончен|заверш/i.test(status)) return;
      if (Number(event.max_register) > 0 && Number(event.count_register) >= Number(event.max_register)) return;
      // display_start — время для клиента. start может включать подготовку зала.
      const display = String(event.display_start || '').match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)/);
      const start = display ? Date.parse(display[1] + 'T' + display[2] + ':00+03:00') : Number(event.startTimestamp) * 1000;
      if (!Number.isFinite(start) || start <= Date.now()) return;
      const key = /сплит|вдво[её]м/.test(label) ? 'split'
        : /пробн/.test(label) && /индивидуал|персонал/.test(label) ? 'trial'
        : /индивидуал|персонал/.test(label) ? 'solo'
        : /групп/.test(label) || Number(event.max_register) === 3 ? 'group' : 'any';
      return {title, start, key};
    }

    function lessonRow(lesson) {
      const row = document.createElement('li');
      const info = document.createElement('div');
      const date = document.createElement('time');
      date.dateTime = new Date(lesson.start).toISOString();
      date.textContent = dateLabel.format(lesson.start) + ' · ' + clock.format(lesson.start);
      const name = document.createElement('small');
      name.textContent = lesson.title;
      info.append(date, name);
      const link = document.createElement('a');
      link.href = '#contacts';
      link.className = 'link';
      link.setAttribute('aria-haspopup','dialog');
      link.setAttribute('aria-label', 'Уточнить запись на ' + lesson.title + ', ' + date.textContent);
      link.append('Выбрать', one('.calendar-link .ic', section).cloneNode(true));
      link.addEventListener('click', event => {
        if (!booking.showModal) return;
        event.preventDefault();
        if (lesson.start <= Date.now()) {
          load();
          openBooking('any');
          return;
        }
        openBooking(lesson.key, dateLabel.format(lesson.start) + ' в ' + clock.format(lesson.start));
      });
      row.append(info, link);
      return row;
    }
    function expand(open) {
      rest.hidden = !open;
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'Свернуть' : 'Ещё занятия';
    }
    more.addEventListener('click', () => expand(rest.hidden));

    let loadedAt = 0;
    let pending = false;
    async function load() {
      if (pending) return;
      const now = Date.now();
      const start = dateKey.format(now);
      const end = dateKey.format(now + 13 * 86400000);
      const url = 'https://flexifit.fitbase.io/schedule-fitbase-widget/get-events?&start=' +
        start + '&end=' + end + '&clubId=1';
      pending = true;
      const request = new AbortController();
      const timeout = setTimeout(() => request.abort(), 6500);
      try {
        const response = await fetch(url, {signal:request.signal, credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'});
        if (!response.ok) throw new Error('Fitbase');
        const events = await response.json();
        if (!Array.isArray(events)) throw new Error('Fitbase');
        const rows = events.map(getLesson).filter(item => item && dateKey.format(item.start) <= end)
          .sort((a,b) => a.start-b.start).map(lessonRow);
        first.replaceChildren(...rows.slice(0,4));
        rest.replaceChildren(...rows.slice(4));
        more.hidden = rows.length <= 4;
        expand(false);
        panel.hidden = !rows.length;
        loadedAt = now;
      } catch {
        panel.hidden = true;
        loadedAt = 0;
      } finally {
        clearTimeout(timeout);
        pending = false;
      }
    }
    function refresh() {
      if (!document.hidden && Date.now() - loadedAt > 300000) load();
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) refresh();
      }, {rootMargin:'320px'}).observe(section);
    } else refresh();
    document.addEventListener('visibilitychange', () => {
      if (section.getBoundingClientRect().top < innerHeight && section.getBoundingClientRect().bottom > 0) refresh();
    });
    window.addEventListener('online', refresh);
  }
  setupSchedule();

  // На широком экране показываем один ответ справа. На узком каждый
  // открывается прямо под своей кнопкой, без скачков от сворачивания соседей.
  const reasons = one('.reasons');
  const buttons = all('.reason', reasons);
  const compact = matchMedia('(max-width:760px)');
  let selected = buttons[0];
  function showReason(button, open) {
    button.setAttribute('aria-expanded', String(open));
    document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
    if (open && !compact.matches) button.setAttribute('aria-disabled', 'true');
    else button.removeAttribute('aria-disabled');
  }
  function selectReason(button) {
    selected = button;
    buttons.forEach(item => showReason(item, item === selected));
  }
  reasons.style.setProperty('--rows', buttons.length);
  if (compact.matches) buttons.forEach(button => showReason(button, false));
  else selectReason(selected);
  reasons.classList.add('ready');
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => {
      if (!compact.matches) return selectReason(button);
      selected = button;
      showReason(button, button.getAttribute('aria-expanded') !== 'true');
    });
    button.addEventListener('keydown', event => {
      const keys = {ArrowDown:i + 1, ArrowUp:i - 1, Home:0, End:buttons.length - 1};
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      const next = buttons[(keys[event.key] + buttons.length) % buttons.length];
      next.focus();
      if (!compact.matches) selectReason(next);
    });
  });
  compact.addEventListener('change', () => selectReason(selected));

  const viewer = one('#viewer');
  const photos = all('.studio-grid a');
  const stage = one('.viewer-photo', viewer);
  let current = 0;
  function showPhoto(index) {
    current = (index + photos.length) % photos.length;
    const picture = one('img', photos[current]).cloneNode();
    picture.loading = 'eager';
    picture.draggable = false;
    stage.replaceChildren(picture);
    one('.viewer-controls span', viewer).textContent = (current + 1) + ' из ' + photos.length;
  }
  photos.forEach((link, index) => link.addEventListener('click', event => {
    if (!viewer.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    showPhoto(index);
    viewer.showModal();
  }));
  one('.prev', viewer).addEventListener('click', () => showPhoto(current - 1));
  one('.next', viewer).addEventListener('click', () => showPhoto(current + 1));
  one('.close', viewer).addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') showPhoto(current - 1);
    if (event.key === 'ArrowRight') showPhoto(current + 1);
  });
  let start;
  stage.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchcancel', () => {start = null});
  stage.addEventListener('touchend', event => {
    if (!start || event.touches.length || window.visualViewport?.scale > 1) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.4)) showPhoto(current + (dx > 0 ? -1 : 1));
    start = null;
  }, {passive:true});
})();
