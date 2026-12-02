const INDEX_PAGE_SIZE = 100;
let categoryIndexRequest;

function loadCategoryIndex(offset = 0, entries = []) {
  const url = new URL('/category-index.json', window.location.origin);
  url.searchParams.set('offset', String(offset));
  url.searchParams.set('limit', String(INDEX_PAGE_SIZE));

  return fetch(url.href)
    .then((response) => {
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
      return response.json();
    })
    .then((payload) => {
      if (!payload || !Array.isArray(payload.data)) {
        throw new Error('The category index must contain a data array.');
      }

      const allEntries = entries.concat(payload.data);
      const total = Number.isFinite(Number(payload.total)) ? Number(payload.total) : null;
      const pageLimit = Number(payload.limit || INDEX_PAGE_SIZE);
      if (
        !payload.data.length
        || (total !== null && allEntries.length >= total)
        || (total === null && payload.data.length < pageLimit)
      ) return allEntries;

      return loadCategoryIndex(offset + payload.data.length, allEntries);
    });
}

export function fetchCategoryIndex() {
  if (!categoryIndexRequest) {
    categoryIndexRequest = loadCategoryIndex().catch((error) => {
      categoryIndexRequest = null;
      throw error;
    });
  }
  return categoryIndexRequest;
}

export function readIndexedCategories(entries) {
  return entries
    .map((row) => {
      if (!row || typeof row !== 'object') return null;

      const name = String(row['category-name'] || '').trim();
      const path = String(row.path || '').trim();
      if (!name || !path.startsWith('/') || path.startsWith('//')) return null;

      return {
        title: name,
        path,
        image: String(row['category-image'] || row.image || '').trim(),
        description: String(row['category-description'] || row.description || '').trim(),
      };
    })
    .filter(Boolean);
}
