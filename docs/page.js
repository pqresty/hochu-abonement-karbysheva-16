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

  const booking = one('#booking');
  const format = one('#format');
  const time = one('#time');
  const preference = one('#preference');
  const startChoice = one('#start');
  const startDate = one('#start-date');
  const availability = one('#availability');
  const section = one('#schedule');
  const panel = one('#next-lessons');
  const first = one('.times', panel);
  const rest = one('#more-times');
  const more = one('.show-times', panel);
  const channels = {tg: 'https://t.me/beflexifit', wa: 'https://wa.me/79309880007'};
  const locationName = 'на бульваре Генерала Карбышева, 16';
  const intro = 'Здравствуйте! Хочу записаться на пилатес на реформере ' + locationName + '.';
  const dateLabel = new Intl.DateTimeFormat('ru-RU', {
    timeZone:'Europe/Moscow', day:'numeric', month:'long', weekday:'short'
  });
  const dateKey = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit'
  });
  const clock = new Intl.DateTimeFormat('ru-RU', {
    timeZone:'Europe/Moscow', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  });
  const lessonNames = {group:'Мини-группа', solo:'Индивидуально', split:'Вдвоём', trial:'Пробное'};
  const when = lesson => dateLabel.format(lesson.start) + ' в ' + clock.format(lesson.start);
  const plan = () => format.selectedOptions[0].dataset.plan;
  let lessons = [];
  let selectedSlot = '';
  let scheduleState = 'loading';
  let loadedAt = 0;
  let pending;
  let revision = 0;
  let checking = false;

  // Один клуб в FitBase объединяет два адреса. Нужен именно зал в доме 16.
  function getLesson(event) {
    if (!event || !Number.isSafeInteger(Number(event.event_id)) || Number(event.event_id) <= 0) return;
    const place = String(event.place || '').toLowerCase();
    const title = String(event.title || '').trim();
    const label = (title + ' ' + place).toLowerCase();
    if (!/(?:^|[^а-яa-z0-9])(?:[кk]|карбышева|д(?:ом)?\.?|зал)\s*[,№–-]?\s*16(?![а-яa-z0-9:])/.test(place)
        || !/реформер|reformer/.test(label) || /13\s*[аa]|union park|коврик|пилатес[\s-]*мат|mat pilates/.test(label)) return;
    if (event.status_label?.text?.trim() !== 'Доступно' || Number(event.need_register) !== 1
        || Number(event.isOver) || Number(event.cancel) || Number(event.isOnline) || Number(event.stop_registration)
        || event.transfer || event.time_open || Number(event.count_register_waiting) > 0) return;
    const capacity = Number(event.max_register);
    const taken = Number(event.count_register);
    if (!/^\d+$/.test(event.count_register) || !Number.isSafeInteger(capacity) || capacity <= taken) return;
    const key = /сплит|вдво[её]м/i.test(title) ? 'split'
      : /индивидуал|персонал/i.test(title) ? (/пробн/i.test(title) ? 'trial' : 'solo')
      : /групп/i.test(title) ? 'group' : null;
    if (!key || (key === 'group' ? capacity > 3 : key === 'split' ? capacity > 2 || taken > 0 : capacity !== 1)) return;
    // start включает время подготовки зала. Клиенту показываем display_start по Москве.
    const display = String(event.display_start || '').match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)(?::\d\d)?$/);
    if (!display) return;
    const start = Date.parse(display[1] + 'T' + display[2] + ':00+03:00');
    if (!Number.isFinite(start) || start <= Date.now() || dateKey.format(start) !== display[1]) return;
    return {id: event.event_id + '-' + key + '-' + start, key, start};
  }

  function lessonRow(lesson) {
    const row = document.createElement('li');
    const info = document.createElement('div');
    const date = document.createElement('time');
    date.dateTime = new Date(lesson.start).toISOString();
    date.textContent = dateLabel.format(lesson.start) + ' · ' + clock.format(lesson.start);
    const name = document.createElement('small');
    name.textContent = lessonNames[lesson.key];
    info.append(date, name);
    const link = document.createElement('a');
    link.href = '#contacts';
    link.className = 'link';
    link.setAttribute('aria-haspopup','dialog');
    link.setAttribute('aria-label', 'Выбрать занятие, ' + name.textContent + ', ' + date.textContent);
    link.append('Выбрать', one('.calendar-link .ic', section).cloneNode(true));
    link.addEventListener('click', event => {
      if (!booking.showModal) return;
      event.preventDefault();
      openBooking(lesson.key, lesson.id);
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
  function displaySchedule() {
    const rows = lessons.map(lessonRow);
    first.replaceChildren(...rows.slice(0,4));
    rest.replaceChildren(...rows.slice(4));
    more.hidden = rows.length <= 4;
    expand(!rest.hidden && !more.hidden);
    panel.hidden = !rows.length;
  }

  function loadSchedule(fresh = false) {
    if (pending && !fresh) return pending;
    const now = Date.now();
    const end = dateKey.format(now + 13 * 86400000);
    const url = 'https://flexifit.fitbase.io/schedule-fitbase-widget/get-events?&start=' +
      dateKey.format(now) + '&end=' + end + '&clubId=1';
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 6500);
    const task = fetch(url, {signal:request.signal, credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'})
      .then(response => {
        if (!response.ok) throw new Error('FitBase');
        return response.json();
      }).then(events => {
        if (pending !== task) return;
        if (!Array.isArray(events)) throw new Error('FitBase');
        const available = events.map(getLesson).filter(item => item && dateKey.format(item.start) <= end);
        lessons = Array.from(new Map(available.map(item => [item.id, item])).values()).sort((a,b) => a.start-b.start);
        loadedAt = now;
        scheduleState = 'ready';
      }).catch(() => {
        if (pending !== task) return;
        lessons = [];
        scheduleState = 'error';
        loadedAt = 0;
      }).finally(() => {
        clearTimeout(timeout);
        if (pending !== task) return;
        pending = null;
        displaySchedule();
        if (booking.open && !plan()) renderTimes();
      });
    pending = task;
    return task;
  }

  function matches(lesson) {
    // Для пробного запрашиваем свободное индивидуальное время. Тариф подтверждает администратор.
    return lesson.start > Date.now() && (format.value === 'any' || format.value === lesson.key ||
      (format.value === 'trial' && lesson.key === 'solo'));
  }
  function picked() {
    return lessons.find(item => item.id === selectedSlot && matches(item));
  }
  function updateChats(root, message) {
    all('[data-chat]',root).forEach(link => {
      link.href = channels[link.dataset.chat] + '?text=' + encodeURIComponent(message);
    });
  }
  updateChats(one('.contacts'), intro + ' Подскажите, пожалуйста, какое время свободно?');

  function draft() {
    const option = format.selectedOptions[0];
    const cost = option.dataset.cost || '';
    one('#cost').value = cost;
    const hint = one('#hint');
    if (plan()) {
      const exact = startChoice.value === 'date';
      one('#date-field').hidden = !exact;
      startDate.required = exact;
      const start = exact ? startDate.value.split('-').reverse().join('.') :
        startChoice.value ? startChoice.selectedOptions[0].textContent.toLowerCase() : '';
      const message = ['Здравствуйте! Хочу приобрести абонемент на ' + plan() + ' на реформере ' + locationName + ' за ' + cost + '.',
        start && 'Планирую начать ' + start + '.', 'Подскажите, пожалуйста, как оформить абонемент?'];
      hint.textContent = 'Отправьте сообщение в мессенджере. Администратор поможет оформить абонемент.';
      updateChats(booking, message.filter(Boolean).join('\n'));
      return;
    }
    const lesson = picked();
    const manual = time.value === 'custom';
    const text = manual && preference.value.trim();
    const choice = format.value === 'any' ? 'Помогите, пожалуйста, выбрать формат занятия.' :
      format.value === 'split' ? 'Хотим прийти вдвоём на занятие с тренером за ' + cost + '.' : option.textContent + ' · ' + cost;
    const message = [intro, choice, lesson ? when(lesson) : text && 'Мне удобно ' + text,
      lesson ? 'Подтвердите, пожалуйста, запись на это время.' : 'Подскажите, пожалуйста, какое время свободно?'];
    hint.textContent = lesson ? 'Отправьте сообщение администратору. Администратор подтвердит запись.' :
      'Отправьте сообщение в мессенджере. Администратор поможет подобрать удобное время.';
    updateChats(booking, message.filter(Boolean).join('\n'));
  }

  function renderTimes() {
    const manual = time.value === 'custom';
    const loading = scheduleState === 'loading';
    const slots = loading ? [] : lessons.filter(matches);
    const lost = !loading && selectedSlot && !picked();
    if (lost) selectedSlot = '';
    time.replaceChildren();
    if (loading || slots.length) time.add(new Option(loading ? 'Проверяем свободные места…' : 'Выберите время', ''));
    for (const lesson of slots) {
      const name = format.value === 'any' ? ' · ' + lessonNames[lesson.key] : '';
      time.add(new Option(when(lesson) + name, lesson.id));
    }
    if (!loading) time.add(new Option('Подобрать с администратором','custom'));
    time.disabled = loading;
    time.value = loading ? '' : selectedSlot || (manual || !slots.length ? 'custom' : '');
    one('#custom-fields').hidden = time.value !== 'custom';
    availability.classList.toggle('warn', Boolean(lost) || scheduleState === 'error');
    availability.textContent = loading ? '' :
      scheduleState === 'error' ? 'Не удалось проверить места. Укажите удобное время, и администратор сверится с расписанием.' :
      lost ? 'Это время больше недоступно. Выберите другое или напишите администратору.' :
      !slots.length ? 'На ближайшие две недели свободного времени для этого формата в расписании нет.' :
      format.value === 'trial' ? 'Здесь свободное время для индивидуальных занятий. Пробный тариф подтвердит администратор.' : '';
    draft();
  }
  function changeFormat(refresh = false) {
    revision++;
    const isPlan = Boolean(plan());
    one('#booking-title').textContent = isPlan ? 'Выбор абонемента' : 'Выбор занятия';
    one('#format-label').textContent = isPlan ? 'Абонемент' : 'Формат занятия';
    one('#lesson-fields').hidden = isPlan;
    one('#plan-fields').hidden = !isPlan;
    one('.calendar-link', booking).hidden = isPlan;
    if (isPlan) {
      selectedSlot = '';
      time.value = '';
      const duration = format.value === 'solo8' ? 60 : 30;
      one('#plan-note').textContent = 'Срок действия — ' + duration + ' дней с первого занятия. Отсчёт начнётся не позднее чем через 7 дней после покупки.';
      draft();
    } else {
      startDate.required = false;
      if (!refresh && !picked()) selectedSlot = '';
      if (refresh || scheduleState === 'error' || !lessons.length || Date.now() - loadedAt > 60000) {
        scheduleState = 'loading';
        loadSchedule();
      }
      renderTimes();
    }
  }

  format.addEventListener('change', () => {
    time.value = '';
    changeFormat(!one('#plan-fields').hidden);
  });
  time.addEventListener('change', () => {
    revision++;
    selectedSlot = time.value === 'custom' ? '' : time.value;
    if (selectedSlot && format.value === 'any' && picked()) format.value = picked().key;
    renderTimes();
  });
  preference.addEventListener('input', draft);
  startChoice.addEventListener('change', () => {
    draft();
    if (startChoice.value === 'date') startDate.focus();
  });
  startDate.addEventListener('input', draft);

  // Перед переходом в мессенджер заново сверяем идентификатор, формат и время.
  // При смене выбора или закрытии формы старый запрос не должен открыть чат.
  all('[data-chat]',booking).forEach(link => link.addEventListener('click', async event => {
    if (plan()) {
      startDate.min = dateKey.format(Date.now());
      if (startChoice.value === 'date' && !startDate.reportValidity()) event.preventDefault();
      else draft();
      return;
    }
    if (checking || scheduleState === 'loading') {
      event.preventDefault();
      availability.textContent = 'Проверяем свободные места…';
      return;
    }
    if (!selectedSlot) return;
    event.preventDefault();
    const id = selectedSlot;
    const version = revision;
    checking = true;
    availability.textContent = 'Проверяем свободные места…';
    link.setAttribute('aria-disabled', 'true');
    try {
      await loadSchedule(true);
      if (!booking.open || version !== revision || plan()) return;
      if (id !== selectedSlot || !picked()) {
        time.focus();
        return;
      }
      // Открываем в этой же вкладке, чтобы браузер не блокировал переход после проверки.
      window.location.assign(link.href);
    } finally {
      checking = false;
      link.removeAttribute('aria-disabled');
    }
  }));

  all('#nav a[href="#formats"], .intro .more').forEach(link => link.addEventListener('click', () => {
    one('#plans').open = true;
  }));
  function openBooking(key, id = '') {
    format.value = key;
    time.value = '';
    selectedSlot = id;
    startDate.min = dateKey.format(Date.now());
    startDate.value = '';
    startChoice.value = '';
    preference.value = '';
    changeFormat(true);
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

  const callbackStep = one('#callback-step');
  const callbackHost = one('#callback-host');
  const callbackStatus = one('#callback-status');
  const previewForm = one('#callback-preview');
  const directCallback = one('[data-callback]');
  let callbackBusy = false;
  let callbackSlot = '';

  // В Tilda используем штатную форму BF204N и её получателей. Локальный HTML
  // и GitHub Pages работают без серверной формы и открывают черновик письма.
  function mountForm() {
    const field = document.querySelector('form.js-form-proccess input[name="callback_time"]');
    const form = field?.form;
    const record = form?.closest('.t-rec');
    if (!record || !form.elements.chto_vybrali || callbackHost.contains(form)) return;
    const policy = one('.agreement a', previewForm).cloneNode(true);
    form.elements.phone.placeholder = '+7 (___) ___-__-__';
    policy.className = 'privacy-link';
    one('.t-input-group_cb',form)?.append(policy);
    if (!form.contains(policy)) form.append(policy);
    callbackHost.replaceChildren(record);
    form.addEventListener('tildaform:aftersuccess', () => {
      callbackStatus.textContent = '';
      booking.close();
    });
  }
  mountForm();
  window.addEventListener('load', mountForm);

  function callbackView(active) {
    one('#booking-step').hidden = active;
    callbackStep.hidden = !active;
    booking.setAttribute('aria-labelledby',active ? 'callback-title' : 'booking-title');
    booking.setAttribute('aria-describedby',active ? 'request-info' : 'hint');
    booking.scrollTop = 0;
  }
  function callbackText(direct) {
    const text = ['Пилатес на реформере · бульвар Генерала Карбышева, 16'];
    if (direct) return text[0];
    const option = format.selectedOptions[0];
    const cost = option.dataset.cost;
    if (plan()) {
      text.push('Абонемент на ' + plan() + ' · ' + cost);
      if (startChoice.value) text.push('Начало занятий — ' + (startChoice.value === 'date'
        ? startDate.value.split('-').reverse().join('.') : startChoice.selectedOptions[0].textContent.toLowerCase()));
    } else {
      text.push(cost ? option.textContent + ' · ' + cost : 'Помогите выбрать формат');
      if (picked()) text.push(when(picked()) + ' по Москве');
      else if (time.value === 'custom' && preference.value.trim()) text.push('Пожелание по времени — ' + preference.value.trim());
    }
    return text.join('\n');
  }
  async function showCallback(direct) {
    if (checking || callbackBusy) return;
    if (!direct && plan() && startChoice.value === 'date' && !startDate.reportValidity()) return;
    callbackSlot = !direct && !plan() ? selectedSlot : '';
    if (callbackSlot) {
      const current = revision;
      checking = true;
      availability.textContent = 'Проверяем свободные места…';
      await loadSchedule(true);
      checking = false;
      if (!booking.open || current !== revision || callbackSlot !== selectedSlot || !picked()) return;
    }
    const info = callbackText(direct);
    one('#request-info').textContent = info;
    one('[name="chto_vybrali"]',callbackHost).value = 'Перезвоните мне · ' + info.replaceAll('\n', ' · ');
    callbackStatus.textContent = '';
    callbackView(true);
    if (!booking.open) booking.showModal();
    one('[name="name"]',callbackHost).focus({preventScroll:true});
  }
  directCallback.addEventListener('click', event => {
    if (!booking.showModal) return;
    event.preventDefault();
    format.value = 'any';
    selectedSlot = '';
    time.value = '';
    preference.value = '';
    startChoice.value = startDate.value = '';
    showCallback(true);
  });
  one('#callback-open').addEventListener('click', () => showCallback(false));
  one('#callback-back').addEventListener('click', () => {
    callbackView(false);
    changeFormat(true);
    format.focus();
  });
  // Сохранённое пожелание не является бронью. Проверка не затрагивает телефон.
  async function confirmSlot() {
    if (!callbackSlot) return true;
    const id = callbackSlot;
    callbackStatus.textContent = 'Проверяем свободные места…';
    await loadSchedule(true);
    if (!booking.open || callbackStep.hidden || callbackSlot !== id) return false;
    callbackStatus.textContent = '';
    if (selectedSlot === id && picked()) return true;
    callbackView(false);
    time.focus();
    return false;
  }
  // Нативный обработчик Tilda запускается только после сверки выбранного занятия.
  let verified = false;
  callbackHost.addEventListener('click', async event => {
    const submit = event.target.closest('.t-submit');
    if (!submit || verified || !callbackSlot) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (callbackBusy) return;
    callbackBusy = true;
    try {
      if (await confirmSlot()) {
        verified = true;
        submit.click();
      }
    } finally {
      verified = false;
      callbackBusy = false;
    }
  },true);
  const number = one('#phone-number',previewForm);
  number.addEventListener('input', () => number.setCustomValidity(''));
  previewForm.addEventListener('submit',async event => {
    event.preventDefault();
    const phone = number.value.replace(/\D/g,'');
    if (!/^[+\d\s()–-]+$/.test(number.value.trim()) || !/^(?:7|8)?[3489]\d{9}$/.test(phone)) {
      number.setCustomValidity('Укажите номер с кодом города или оператора.');
      number.reportValidity();
      return;
    }
    if (callbackBusy) return;
    callbackBusy = true;
    try {
      if (!await confirmSlot()) return;
      const fields = new FormData(previewForm);
      const convenient = fields.get('callback_time').trim();
      const body = ['Здравствуйте! Перезвоните мне, пожалуйста.', fields.get('name').trim(),
        '+7' + phone.slice(-10), convenient && 'Удобное время звонка — ' + convenient,
        one('#request-info').textContent].filter(Boolean).join('\n');
      window.location.assign('mailto:hochuabonementup@yandex.ru?subject=' +
        encodeURIComponent('Обратный звонок · бульвар Генерала Карбышева, 16') + '&body=' + encodeURIComponent(body));
      callbackStatus.textContent = 'Если почта не открылась, напишите нам на hochuabonementup@yandex.ru или позвоните по телефону +7 930 988-00-07.';
    } finally {
      callbackBusy = false;
    }
  });
  booking.addEventListener('close', () => {
    revision++;
    callbackSlot = '';
    one('form',callbackHost).reset();
    number.setCustomValidity('');
    callbackView(false);
  });

  function refresh() {
    if (document.hidden || checking || pending) return;
    const rect = section.getBoundingClientRect();
    const relevant = booking.open ? !plan() && callbackStep.hidden : rect.top < innerHeight + 320 && rect.bottom > -320;
    if (relevant && Date.now() - loadedAt > 60000) loadSchedule();
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(refresh, {rootMargin:'320px'}).observe(section);
  } else loadSchedule();
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', refresh);
  setInterval(refresh, 60000);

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
