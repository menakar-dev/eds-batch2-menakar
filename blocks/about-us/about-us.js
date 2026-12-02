function getTitleElement(row) {
  return row.querySelector('h1, h2, h3, h4, h5, h6, strong');
}

function getIconSource(titleCell) {
  return titleCell.querySelector('picture, img');
}

function createIcon(titleCell, title) {
  const icon = document.createElement('span');
  icon.className = 'about-us-card-icon';

  const iconSource = getIconSource(titleCell);
  if (iconSource) {
    icon.append(iconSource.cloneNode(true));
    iconSource.remove();
  } else {
    const image = document.createElement('img');
    image.src = title.toLowerCase().includes('mission')
      ? '/icons/about-mission.svg'
      : '/icons/about-story.svg';
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');
    icon.append(image);
  }

  return icon;
}

function decorateCard(row) {
  const cells = [...row.children];
  const titleElement = getTitleElement(row);
  if (!titleElement || cells.length === 0) return;

  const titleCell = cells.find((cell) => cell.contains(titleElement));
  if (!titleCell) return;

  const title = titleElement.textContent.trim();
  const icon = createIcon(titleCell, title);
  titleElement.remove();

  [...row.querySelectorAll('p, div')].reverse().forEach((element) => {
    if (!element.textContent.trim() && !element.querySelector('picture, img, a')) element.remove();
  });

  const heading = document.createElement('h2');
  heading.className = 'about-us-card-title';
  heading.textContent = title;

  const header = document.createElement('div');
  header.className = 'about-us-card-header';
  header.append(icon, heading);

  const body = document.createElement('div');
  body.className = 'about-us-card-body';
  cells.forEach((cell) => {
    while (cell.firstChild) {
      const child = cell.firstChild;
      if (child.nodeType === Node.TEXT_NODE && !child.textContent.trim()) {
        child.remove();
      } else {
        body.append(child);
      }
    }
  });

  row.classList.add('about-us-card');
  row.replaceChildren(header, body);
}

export default function decorate(block) {
  [...block.children].forEach(decorateCard);
}
