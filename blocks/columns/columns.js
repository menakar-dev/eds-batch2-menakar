export default function decorate(block) {
  const cols = [...block.firstElementChild.children];
  block.classList.add(`columns-${cols.length}-cols`);

  const headings = [...block.querySelectorAll('h1, h2, h3, h4, h5, h6')]
    .map((heading) => heading.textContent.trim().toLowerCase());
  if (headings.includes('plants make life better')) block.classList.add('columns-plant-promo');
  if (['secure payment', 'healthy plants', 'free shipping'].every((title) => headings.includes(title))) {
    block.classList.add('columns-benefits');
  }
  const isStatistics = cols.length >= 2 && cols.every((column) => {
    const heading = column.querySelector('h1, h2, h3, h4, h5, h6');
    return column.querySelector('picture')
      && heading
      && /^\d[\d,]*\+?$/.test(heading.textContent.trim())
      && [...column.querySelectorAll('p')].some((paragraph) => (
        !paragraph.querySelector('picture') && paragraph.textContent.trim()
      ));
  });
  if (isStatistics) block.classList.add('columns-statistics');

  // setup image columns
  [...block.children].forEach((row) => {
    [...row.children].forEach((col) => {
      const pic = col.querySelector('picture');
      if (pic) {
        const picWrapper = pic.closest('div');
        if (picWrapper && picWrapper.children.length === 1) {
          // picture is only content in column
          picWrapper.classList.add('columns-img-col');
        }
      }
    });
  });
}
