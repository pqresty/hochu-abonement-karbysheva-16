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

  const gallery = one('.gallery');
  const slides = all('.slide');
  const digits = n => String(n).padStart(2, '0');
  let active = 0;
  function show(index) {
    active = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.classList.toggle('active', i === active);
      slide.setAttribute('aria-hidden', String(i !== active));
    });
    one('#current').textContent = digits(active + 1);
    one('#announcement').textContent = (active + 1) + ' из ' + slides.length + '. ' + slides[active].alt;
  }
  one('#total').textContent = digits(slides.length);
  one('#prev').addEventListener('click', () => show(active - 1));
  one('#next').addEventListener('click', () => show(active + 1));
  gallery.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(active - 1);
    if (event.key === 'ArrowRight') show(active + 1);
  });
  let swipe;
  gallery.addEventListener('touchstart', event => {
    swipe = event.touches.length === 1 && !event.target.closest('button') ? event.touches[0] : null;
  }, {passive: true});
  gallery.addEventListener('touchcancel', () => { swipe = null; });
  gallery.addEventListener('touchend', event => {
    if (!swipe) return;
    const dx = event.changedTouches[0].clientX - swipe.clientX;
    const dy = event.changedTouches[0].clientY - swipe.clientY;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.4)) show(active + (dx > 0 ? -1 : 1));
    swipe = null;
  }, {passive: true});

  const parts = all('[data-part]');
  parts.forEach(button => button.addEventListener('click', () => {
    parts.forEach(item => {
      item.setAttribute('aria-pressed', String(item === button));
      document.getElementById(item.dataset.part).hidden = button !== item;
    });
    one('.diagram').dataset.active = button.dataset.part;
  }));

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
