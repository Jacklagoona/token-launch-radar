(() => {
  'use strict';

  const data = window.RADAR;
  const host = document.querySelector('#board');
  if (!data || !host) return;

  const view = { query: '', category: 'all', kind: 'pre-token', order: 'value', direction: -1, focus: null };
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  function usd(amount) {
    if (amount === null || amount === undefined || !Number.isFinite(amount)) return 'n/a';
    const scale = Math.abs(amount);
    if (scale >= 1e9) return `$${(amount / 1e9).toFixed(2)}B`;
    if (scale >= 1e6) return `$${(amount / 1e6).toFixed(1)}M`;
    if (scale >= 1e3) return `$${Math.round(amount / 1e3)}K`;
    return money.format(amount);
  }

  function percent(value) {
    if (value === null || value === undefined || !Number.isFinite(value)) return 'n/a';
    return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
  }

  function age(days) {
    if (days === null || days === undefined) return 'unknown';
    return days >= 365 ? `${(days / 365).toFixed(1)}y` : `${Math.max(0, Math.round(days))}d`;
  }

  function element(tag, attributes = {}, ...children) {
    const item = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
      if (value === null || value === undefined) continue;
      if (key === 'class') item.className = value;
      else if (key === 'text') item.textContent = value;
      else if (key.startsWith('on')) item.addEventListener(key.slice(2).toLowerCase(), value);
      else item.setAttribute(key, value);
    }
    for (const child of children.flat(Infinity)) {
      if (child instanceof Node) item.appendChild(child);
      else if (child !== null && child !== undefined) item.appendChild(document.createTextNode(String(child)));
    }
    return item;
  }

  function linkState() {
    const query = new URLSearchParams();
    if (view.query) query.set('q', view.query);
    if (view.category !== 'all') query.set('category', view.category);
    if (view.focus) query.set('p', view.focus);
    const hash = query.toString();
    history.replaceState(null, '', hash ? `#${hash}` : location.pathname + location.search);
  }

  function restoreState() {
    const params = new URLSearchParams(location.hash.slice(1));
    view.query = params.get('q') || '';
    view.category = params.get('category') || 'all';
    view.focus = params.get('p');
  }

  function visibleRows() {
    const needle = view.query.trim().toLocaleLowerCase();
    return data.rows.filter((row) => {
      if (view.category !== 'all' && row.category !== view.category) return false;
      if (!needle) return true;
      return [row.name, row.slug, row.category, ...(row.chains || [])]
        .join(' ')
        .toLocaleLowerCase()
        .includes(needle);
    });
  }

  function orderedRows(rows) {
    const keyOf = (row) => {
      if (view.order === 'name') return row.name.toLocaleLowerCase();
      if (view.order === 'tvl') return row.tvl_usd;
      if (view.order === 'growth') return row.change_7d ?? Number.NEGATIVE_INFINITY;
      if (view.order === 'age') return row.age_days ?? Number.POSITIVE_INFINITY;
      return row.implied_value_usd;
    };
    return [...rows].sort((left, right) => {
      const a = keyOf(left);
      const b = keyOf(right);
      if (a < b) return -view.direction;
      if (a > b) return view.direction;
      return left.slug.localeCompare(right.slug);
    });
  }

  function brandBar() {
    return element('header', { class: 'top' },
      element('div', { class: 'brand' },
        element('span', { class: 'mark', 'aria-hidden': 'true' }),
        element('span', { class: 'brand-name', text: 'Token Radar' })),
      element('div', { class: 'top-meta' },
        element('span', { text: `Snapshot ${data.as_of}` }),
        element('span', { text: 'DefiLlama protocol index' }),
        element('span', { text: `${data.model_version} model` })));
  }

  function overview() {
    const facts = [
      ['Watchlist covered', `${data.watchlist_size} / ${data.watchlist_size}`],
      ['Pre-token rows scored', String(data.board_size)],
      ['Early rows below the floor', String(data.early_size)],
      ['Live-token protocols set aside', String(data.live_size)],
    ];
    return element('section', { class: 'lede' },
      element('div', {},
        element('h1', { text: `${data.watchlist_size} watchlist protocols, ranked by implied value` }),
        element('p', { text: `The watchlist is the floor: every protocol with at least ${usd(data.floor_usd)} of TVL and no token on record. The radar adds ${data.early_size} pre-token protocols below that floor. Implied value is a model, not a promise.` })),
      element('div', { class: 'facts' }, facts.map(([label, amount]) =>
        element('div', { class: 'fact' }, element('span', { text: label }), element('b', { text: amount })))));
  }

  function chooseCategory(select) {
    view.category = select.value;
    linkState();
    paint();
  }

  function controls() {
    const categories = [...new Set(data.rows.map((row) => row.category || 'Other'))].sort();
    const search = element('input', { id: 'query', type: 'search', placeholder: 'Search name, category or chain', 'aria-label': 'Search the board' });
    search.value = view.query;
    search.addEventListener('input', () => {
      view.query = search.value;
      linkState();
      paint();
      const replacement = host.querySelector('#query');
      replacement?.focus();
      replacement?.setSelectionRange(replacement.value.length, replacement.value.length);
    });

    const category = element('select', { id: 'category', 'aria-label': 'Filter by category' },
      element('option', { value: 'all', text: 'All categories' }),
      categories.map((name) => element('option', { value: name, text: name })));
    category.value = view.category;
    category.addEventListener('change', () => chooseCategory(category));

    const pre = element('button', { type: 'button', 'aria-pressed': String(view.kind === 'pre-token'), text: 'Pre-token', onclick: () => { view.kind = 'pre-token'; paint(); } });
    const live = element('button', { type: 'button', 'aria-pressed': String(view.kind === 'live'), text: 'Live token', onclick: () => { view.kind = 'live'; paint(); } });
    const count = view.kind === 'live' ? `${data.live.length} live-token protocols` : `${visibleRows().length} rows shown`;

    return element('div', { class: 'controls' },
      element('div', { class: 'field' }, element('label', { for: 'query', text: 'Search' }), search),
      element('div', { class: 'field' }, element('label', { for: 'category', text: 'Category' }), category),
      element('div', { class: 'field' }, element('span', { class: 'sub', text: 'Token status' }), element('div', { class: 'tabs' }, pre, live)),
      element('span', { class: 'count', text: count }));
  }

  function sortButton(label, key) {
    const active = view.order === key;
    const marker = active ? (view.direction < 0 ? ' v' : ' ^') : '';
    return element('th', { scope: 'col', 'aria-sort': active ? (view.direction < 0 ? 'descending' : 'ascending') : 'none' },
      element('button', {
        type: 'button',
        text: label + marker,
        onclick: () => {
          if (active) view.direction *= -1;
          else { view.order = key; view.direction = -1; }
          paint();
        },
      }));
  }

  function scoreBar(row, top) {
    const track = element('div', { class: 'bar', 'aria-hidden': 'true' });
    const fill = element('i');
    fill.style.width = `${Math.max(3, Math.round((row.implied_value_usd / top) * 100))}%`;
    track.appendChild(fill);
    return element('div', { class: 'implied' }, track, element('span', { class: 'num', text: usd(row.implied_value_usd) }));
  }

  function table(rows, live = false) {
    const body = element('tbody');
    if (!live && rows.length === 0) {
      return element('div', { class: 'panel' }, element('div', { class: 'empty' },
        element('h2', { text: 'No protocol matches that filter' }),
        element('p', { text: 'Change the search or category to return to the radar.' }),
        element('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: () => {
          view.query = '';
          view.category = 'all';
          linkState();
          paint();
        } })));
    }

    if (live) {
      data.live.forEach((row) => body.appendChild(element('tr', {},
        element('td', { class: 'num', text: 'live' }),
        element('td', {}, element('div', { class: 'name' },
          element('b', { text: row.name }),
          element('span', { class: 'sub', text: `${row.category || 'Other'} on ${(row.chains || []).slice(0, 2).join(', ') || 'an unnamed chain'}` }))),
        element('td', { class: 'num', text: usd(row.tvl_usd) }),
        element('td', { class: `num ${row.change_7d >= 0 ? 'pos' : 'neg'}`, text: percent(row.change_7d) }),
        element('td', { class: 'num', text: usd(row.mcap_usd) }),
        element('td', {}, element('span', { class: 'status', text: 'already trades' })))));
    } else {
      const maximum = rows[0]?.implied_value_usd || 1;
      rows.forEach((row) => {
        const change = row.change_7d === null ? '' : row.change_7d >= 0 ? 'pos' : 'neg';
        const record = element('tr', { tabindex: '0', 'data-selected': String(view.focus === row.slug) },
          element('td', { class: 'num', text: String(row.rank) }),
          element('td', {}, element('div', { class: 'name' },
            element('b', { text: row.name }),
            element('span', { class: 'sub', text: `${row.category || 'Other'} on ${(row.chains || []).slice(0, 2).join(', ') || 'an unnamed chain'}` }))),
          element('td', { class: 'num', text: usd(row.tvl_usd) }),
          element('td', { class: `num ${change}`, text: percent(row.change_7d) }),
          element('td', { class: 'num', text: age(row.age_days) }),
          element('td', {}, scoreBar(row, maximum)),
          element('td', {}, element('span', { class: 'status', text: 'no token on record' })));
        const open = () => showDetails(row.slug);
        record.addEventListener('click', open);
        record.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            open();
          }
        });
        body.appendChild(record);
      });
    }

    const headings = live
      ? [element('th', { scope: 'col', text: 'Status' }), element('th', { scope: 'col', text: 'Protocol' }), element('th', { scope: 'col', text: 'TVL' }), element('th', { scope: 'col', text: '7d' }), element('th', { scope: 'col', text: 'Market cap' }), element('th', { scope: 'col', text: 'Token' })]
      : [sortButton('Rank', 'value'), sortButton('Protocol', 'name'), sortButton('TVL', 'tvl'), sortButton('7d', 'growth'), sortButton('Age', 'age'), sortButton('Implied value', 'value'), element('th', { scope: 'col', text: 'Token' })];
    const caption = live
      ? 'These protocols already trade; their market caps are facts, not forecasts.'
      : 'Select a row to inspect the model inputs and its farm plan.';
    return element('div', { class: 'panel' },
      element('div', { class: 'table-wrap' },
        element('table', {}, element('caption', { class: 'sub', text: caption }),
          element('thead', {}, element('tr', {}, headings)),
          body)));
  }

  function modelNotes() {
    const model = data.model;
    const formula = `implied = round(TVL × peer multiple × (1 + clamp(7d change, ${model.growth_floor}, ${model.growth_cap}) / 100 × ${model.growth_weight}) × (${model.maturity_floor} + min(age, ${model.maturity_days}) / ${model.maturity_days} × ${model.maturity_range}))`;
    return element('section', { class: 'panel model' },
      element('h2', { text: 'How implied value is computed' }),
      element('p', { class: 'sub', text: 'Tokenized protocols in this sealed snapshot provide market-cap-to-TVL comparisons. Category medians shrink toward the global median; no protocol name is hand-picked.' }),
      element('div', { class: 'formula', text: formula }),
      element('p', { class: 'sub', text: `The global median is ${model.base_multiple.toFixed(3)}x from ${data.global_peer_count} peers. Category estimates use ${model.peer_shrinkage} global pseudo-peers and are capped at ${model.multiple_cap}x. Age is only a track-record proxy. The snapshot cannot confirm a launch, eligibility, or future returns.` }));
  }

  function estimate(row) {
    const model = data.model;
    const change = Math.min(model.growth_cap, Math.max(model.growth_floor, row.change_7d ?? 0));
    const growth = 1 + change * model.growth_weight / 100;
    const years = row.age_days ?? model.unknown_age_days;
    const maturity = model.maturity_floor + Math.min(Math.max(years, 0), model.maturity_days) / model.maturity_days * model.maturity_range;
    return Math.max(1, Math.round(row.tvl_usd * row.peer_multiple * growth * maturity));
  }

  function showDetails(slug) {
    const row = data.rows.find((candidate) => candidate.slug === slug);
    if (!row) return;
    view.focus = slug;
    linkState();
    const dialog = host.querySelector('dialog.detail');
    dialog.replaceChildren();

    const close = element('button', {
      class: 'close',
      type: 'button',
      'aria-label': 'Close details',
      text: 'Close',
      onclick: () => {
        view.focus = null;
        linkState();
        dialog.close();
      },
    });
    dialog.appendChild(element('div', { class: 'detail-head' },
      element('div', {},
        element('span', { class: 'brand-name', text: `Rank ${row.rank} of ${data.board_size}` }),
        element('h2', { id: 'detail-title', text: row.name }),
        element('p', { class: 'sub', text: `${row.category || 'Other'} on ${(row.chains || []).join(', ') || 'an unnamed chain'}` })),
      close));

    const values = [
      ['TVL', usd(row.tvl_usd)],
      ['Seven-day growth', percent(row.change_7d)],
      ['Protocol track record', age(row.age_days)],
      [`Peer multiple · ${row.peer_source} (${row.peer_count})`, `${row.peer_multiple.toFixed(3)}x`],
      ['Growth multiplier', String(row.growth_multiplier)],
      ['Maturity multiplier', String(row.maturity_multiplier)],
      ['Implied value', usd(row.implied_value_usd)],
    ];
    const estimateText = estimate(row) === row.implied_value_usd
      ? `The page recomputes this as ${usd(estimate(row))}, matching board.json.`
      : `The page computes ${usd(estimate(row))}; the board carries a different value.`;
    dialog.appendChild(element('section', { class: 'detail-section' },
      element('h3', { text: 'Implied value' }),
      element('div', { class: 'equation' }, values.map(([label, value]) =>
        element('div', {}, element('span', { text: label }), element('b', { class: 'num', text: value })))),
      element('p', { class: 'sub', text: `Model ${data.model_version}. ${estimateText} This is an estimate, not a price.` })));

    const actions = row.farm_steps.map((step) => {
      const split = step.indexOf(' Cost: ');
      const title = split < 0 ? step : step.slice(0, split);
      const detail = split < 0 ? '' : step.slice(split + 1);
      return element('li', {}, element('b', { text: title }), element('span', { class: 'cost', text: detail }));
    });
    dialog.appendChild(element('section', { class: 'detail-section' },
      element('h3', { text: 'Farm plan' }),
      element('ol', { class: 'steps' }, actions)));
    if (!dialog.open) dialog.showModal();
  }

  function paint() {
    const page = element('div', { class: 'shell' },
      brandBar(),
      overview(),
      controls(),
      view.kind === 'live' ? table(data.live, true) : table(orderedRows(visibleRows())),
      view.kind === 'pre-token' ? modelNotes() : null,
      element('dialog', { class: 'detail', 'aria-labelledby': 'detail-title' }));
    page.querySelector('dialog').addEventListener('close', () => {
      view.focus = null;
      linkState();
    });
    host.replaceChildren(page);
    host.setAttribute('aria-busy', 'false');
    if (view.focus && view.kind === 'pre-token') showDetails(view.focus);
  }

  restoreState();
  paint();
})();
