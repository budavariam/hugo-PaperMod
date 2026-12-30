import * as params from '@params';
import Fuse from './fuse.js';

const input = document.getElementById('searchInput');
const list = document.getElementById('searchResults');
const box = document.getElementById('searchbox');

// Fuzzy search with Fuse.js, configured like the previous site version: the
// options of `params.fuseOpts` are passed as they are (Hugo lowercases the keys,
// so only single-word options such as keys, threshold, distance and location apply).
// Keep the `keys` in sync with the fields of layouts/index.json.
const options = params.fuseOpts ?? {
    distance: 100,
    threshold: 0.4,
    ignoreLocation: true,
    keys: ['title', 'permalink', 'summary', 'content'],
};

let fuse = null;
// featured posts rendered by the template; shown while there is no query
const featured = [...list.children];

const render = (results) => {
    const fragment = document.createDocumentFragment();

    for (const { item } of results) {
        const li = document.createElement('li');
        li.className = 'post-entry';

        const header = document.createElement('header');
        header.className = 'entry-header';
        header.textContent = item.title + '\u00a0»';

        const link = document.createElement('a');
        link.className = 'entry-link';
        link.href = item.permalink;
        link.setAttribute('aria-label', item.title);

        li.append(header, link);
        if (item.summary) {
            const summary = document.createElement('div');
            summary.className = 'search-summary';
            summary.textContent = item.summary;
            li.appendChild(summary);
        }
        fragment.appendChild(li);
    }

    list.replaceChildren(fragment);
};

const update = () => {
    if (!fuse) return;
    const query = input.value.trim();
    if (query) render(fuse.search(query)); else list.replaceChildren(...featured);
    // keep the query in the url, so a search can be shared
    const url = new URL(window.location.href);
    if (query) url.searchParams.set('q', query); else url.searchParams.delete('q');
    history.replaceState(null, '', url);
};

const reset = () => {
    input.value = '';
    list.replaceChildren(...featured);
    input.focus();
};

const debounce = (fn, delay) => {
    let timer;
    return () => {
        clearTimeout(timer);
        timer = setTimeout(fn, delay);
    };
};

const loadIndex = async () => {
    try {
        const response = await fetch('../index.json');
        if (!response.ok) throw new Error(`Search index load failed: ${response.status}`);

        const data = await response.json();
        if (!Array.isArray(data)) return;

        fuse = new Fuse(data, options);
        update(); // pick up anything typed while the index was loading
    } catch (error) {
        console.error(error);
    }
};

// Up/Down move between the input and result links; Right opens a result.
const onKeydown = (event) => {
    if (event.key === 'Escape') {
        reset();
        return;
    }

    const active = document.activeElement;
    if (!list.firstElementChild || !box?.contains(active)) return;

    const links = [...list.querySelectorAll('.entry-link')];
    const pos = active === input ? -1 : links.indexOf(active);

    if (event.key === 'ArrowDown') {
        event.preventDefault();
        links[Math.min(pos + 1, links.length - 1)]?.focus();
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        (pos > 0 ? links[pos - 1] : input).focus();
    } else if (event.key === 'ArrowRight' && pos >= 0) {
        active.click();
    }
};

if (input && list) {
    input.disabled = false;
    input.focus();
    // load search from url
    input.value = new URLSearchParams(window.location.search).get('q') ?? '';

    // A search takes ~20 ms even on a slow phone with 500 posts, so a short
    // debounce is enough to skip intermediate keystrokes of fast typing.
    input.addEventListener('input', debounce(update, 50));
    input.addEventListener('search', () => {
        if (!input.value) reset();
    });
    document.addEventListener('keydown', onKeydown);

    // The script is deferred and index.json is preloaded, so don't wait for
    // window `load` (images, fonts) before making search usable.
    loadIndex();
}
