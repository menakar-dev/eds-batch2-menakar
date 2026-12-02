export default function decorate(block) {
  const rows = [...block.children].filter((row) => row.children.length > 0);
  if (!rows.length) return;

  rows.forEach((slide, index) => {
    const cells = [...slide.children];
    const imageCell = cells.find((cell) => cell.querySelector('picture, img'));
    const contentCell = cells.find((cell) => cell !== imageCell);

    slide.classList.add('hero-slide');
    slide.setAttribute('role', 'group');
    slide.setAttribute('aria-roledescription', 'slide');
    slide.setAttribute('aria-label', `Slide ${index + 1} of ${rows.length}`);

    if (imageCell) imageCell.classList.add('hero-image');
    if (contentCell) contentCell.classList.add('hero-content');
  });

  const viewport = document.createElement('div');
  viewport.className = 'hero-viewport';

  const track = document.createElement('div');
  track.className = 'hero-track';
  track.append(...rows);
  viewport.append(track);

  const controls = document.createElement('div');
  controls.className = 'hero-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Carousel controls');

  const createButton = (className, label, text) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.setAttribute('aria-label', label);
    button.textContent = text;
    return button;
  };

  const previous = createButton('hero-control hero-previous', 'Show previous slide', '←');
  const next = createButton('hero-control hero-next', 'Show next slide', '→');
  const pause = createButton('hero-control hero-pause', 'Pause automatic slide show', 'Pause');

  const pagination = document.createElement('div');
  pagination.className = 'hero-pagination';
  pagination.setAttribute('role', 'group');
  pagination.setAttribute('aria-label', 'Choose slide');

  const dots = rows.map((slide, index) => {
    const dot = createButton('hero-dot', `Go to slide ${index + 1}`, '');
    pagination.append(dot);
    return dot;
  });

  controls.append(previous, pagination, pause, next);
  block.classList.add('hero-carousel');
  block.setAttribute('role', 'region');
  block.setAttribute('aria-roledescription', 'carousel');
  block.setAttribute('aria-label', 'Featured plants');
  block.replaceChildren(viewport, controls);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeIndex = 0;
  let paused = reducedMotion.matches;
  let focusInside = false;
  let autoplayTimer;

  const updatePauseButton = () => {
    pause.textContent = paused ? 'Play' : 'Pause';
    pause.setAttribute('aria-label', paused ? 'Start automatic slide show' : 'Pause automatic slide show');
  };

  const showSlide = (index) => {
    activeIndex = (index + rows.length) % rows.length;
    track.style.transform = `translateX(-${activeIndex * 100}%)`;

    rows.forEach((slide, slideIndex) => {
      const active = slideIndex === activeIndex;
      slide.setAttribute('aria-hidden', String(!active));
      slide.inert = !active;
      slide.classList.toggle('is-active', active);
      if (active) dots[slideIndex].setAttribute('aria-current', 'true');
      else dots[slideIndex].removeAttribute('aria-current');
    });
  };

  const clearAutoplay = () => {
    window.clearTimeout(autoplayTimer);
  };

  const scheduleAutoplay = () => {
    clearAutoplay();
    if (paused || focusInside || document.hidden || rows.length < 2) return;

    autoplayTimer = window.setTimeout(() => {
      showSlide(activeIndex + 1);
      scheduleAutoplay();
    }, 3000);
  };

  previous.addEventListener('click', () => {
    showSlide(activeIndex - 1);
    scheduleAutoplay();
  });
  next.addEventListener('click', () => {
    showSlide(activeIndex + 1);
    scheduleAutoplay();
  });
  dots.forEach((dot, index) => {
    dot.addEventListener('click', () => {
      showSlide(index);
      scheduleAutoplay();
    });
  });
  pause.addEventListener('click', () => {
    if (paused) {
      paused = false;
      focusInside = false;
    } else {
      paused = true;
    }
    updatePauseButton();
    scheduleAutoplay();
  });

  block.addEventListener('focusin', () => {
    focusInside = true;
    clearAutoplay();
  });
  block.addEventListener('focusout', (event) => {
    if (!block.contains(event.relatedTarget)) {
      focusInside = false;
      scheduleAutoplay();
    }
  });
  document.addEventListener('visibilitychange', scheduleAutoplay);
  reducedMotion.addEventListener('change', (event) => {
    if (event.matches) {
      paused = true;
      updatePauseButton();
      clearAutoplay();
    }
  });

  if (rows.length < 2) controls.hidden = true;
  updatePauseButton();
  showSlide(0);
  scheduleAutoplay();
}
