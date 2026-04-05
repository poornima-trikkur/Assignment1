/* =============================================
   Tab Grouper Pro — Popup Controller (v4)
   ============================================= */

// Chrome tab group color → CSS class mapping
const COLOR_CLASS = {
  grey: 'color-grey', blue: 'color-blue', red: 'color-red',
  yellow: 'color-yellow', green: 'color-green', pink: 'color-pink',
  purple: 'color-purple', cyan: 'color-cyan', orange: 'color-orange',
};

// ── DOM refs ──────────────────────────────────────────────────────────────────
const tabCountEl         = document.getElementById('tabCount');
const openTabsCountEl    = document.getElementById('openTabsCount');
const groupedTabsCountEl = document.getElementById('groupedTabsCount');
const groupsCountEl      = document.getElementById('groupsCount');
const groupBtn           = document.getElementById('groupBtn');
const ungroupBtn         = document.getElementById('ungroupBtn');
const statusWrap         = document.getElementById('statusWrap');
const statusMsg          = document.getElementById('statusMsg');
const groupsSection      = document.getElementById('groupsSection');
const groupsBadge        = document.getElementById('groupsBadge');
const groupsList         = document.getElementById('groupsList');
const tabsList           = document.getElementById('tabsList');
const refreshBtn         = document.getElementById('refreshBtn');
const allWindowsToggle   = document.getElementById('allWindowsToggle');
const searchInput        = document.getElementById('searchInput');
const searchClear        = document.getElementById('searchClear');
const searchResultsChip  = document.getElementById('searchResultsChip');
const allTabsSection     = document.getElementById('allTabsSection');

let currentWindowId  = null;
let validTabs        = [];    // all non-chrome tabs
let lastGroups       = [];    // last grouping result, to restore after clearing search
let groupsSectionWasVisible = false; // track visibility before search

// ── Init ──────────────────────────────────────────────────────────────────────
(async () => {
  const win = await chrome.windows.getCurrent();
  currentWindowId = win.id;
  await loadTabs();
})();

// ── Load & render all tabs ────────────────────────────────────────────────────
async function loadTabs() {
  tabsList.innerHTML = `<div class="loading"><div class="spinner"></div><span>Loading…</span></div>`;

  const allWindows = allWindowsToggle.checked;
  const query      = allWindows ? {} : { windowId: currentWindowId };
  const allTabs    = await chrome.tabs.query(query);

  validTabs = allTabs.filter(t =>
    t.url &&
    !t.url.startsWith('chrome://') &&
    !t.url.startsWith('chrome-extension://') &&
    !t.url.startsWith('about:')
  );

  const grouped          = validTabs.filter(t => t.groupId !== -1);
  const distinctGroupIds = [...new Set(grouped.map(t => t.groupId))];

  tabCountEl.textContent         = allTabs.length;
  openTabsCountEl.textContent    = validTabs.length;
  groupedTabsCountEl.textContent = grouped.length;
  groupsCountEl.textContent      = distinctGroupIds.length;

  // Re-apply search if active, otherwise show all
  if (searchInput.value.trim()) {
    applySearch(searchInput.value);
  } else {
    renderTabList(validTabs);
  }
}

// ── Render tab list (optional highlight query) ────────────────────────────────
function renderTabList(tabs, query = '') {
  if (tabs.length === 0) {
    if (query) {
      tabsList.innerHTML = `
        <div class="search-empty">
          <div class="search-empty-icon">🔍</div>
          <span>No tabs match "<strong>${escapeHtml(query)}</strong>"</span>
        </div>`;
    } else {
      tabsList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📭</div>
          <span>No groupable tabs open</span>
        </div>`;
    }
    return;
  }

  tabsList.innerHTML = '';
  for (const tab of tabs) {
    const item = document.createElement('div');
    item.className = 'tab-item';
    item.title = tab.url;

    // Favicon
    const faviconWrap = document.createElement('div');
    if (tab.favIconUrl) {
      const img = document.createElement('img');
      img.src = tab.favIconUrl;
      img.className = 'tab-favicon';
      img.onerror = () => img.replaceWith(fallbackFavicon());
      faviconWrap.appendChild(img);
    } else {
      faviconWrap.appendChild(fallbackFavicon());
    }

    // Info
    const info = document.createElement('div');
    info.className = 'tab-info';

    const titleEl = document.createElement('div');
    titleEl.className = 'tab-title';

    const urlEl = document.createElement('div');
    urlEl.className = 'tab-url';

    let hostname = '';
    try { hostname = new URL(tab.url).hostname.replace(/^www\./, ''); } catch {}

    if (query) {
      titleEl.innerHTML = highlight(tab.title || 'Untitled', query);
      urlEl.innerHTML   = highlight(hostname || tab.url, query);
    } else {
      titleEl.textContent = tab.title || 'Untitled';
      urlEl.textContent   = hostname || tab.url;
    }

    info.appendChild(titleEl);
    info.appendChild(urlEl);
    item.appendChild(faviconWrap);
    item.appendChild(info);

    // Group badge
    if (tab.groupId !== -1) {
      chrome.tabGroups.get(tab.groupId).then(group => {
        const badge = document.createElement('span');
        badge.className = `tab-group-badge ${COLOR_CLASS[group.color] || 'color-grey'}`;
        badge.textContent = group.title || 'Group';
        item.appendChild(badge);
      }).catch(() => {});
    }

    // Click → switch to tab
    item.addEventListener('click', () => {
      chrome.tabs.update(tab.id, { active: true });
      chrome.windows.update(tab.windowId, { focused: true });
    });

    tabsList.appendChild(item);
  }
}

// ── Search ────────────────────────────────────────────────────────────────────
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c =>
    ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])
  );
}
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function highlight(text, query) {
  const safe  = escapeHtml(text);
  const regex = new RegExp(`(${escapeRegex(escapeHtml(query))})`, 'gi');
  return safe.replace(regex, '<mark>$1</mark>');
}

function applySearch(rawQuery) {
  const q = rawQuery.trim().toLowerCase();

  if (!q) {
    // ── Clear search ──
    searchResultsChip.style.display = 'none';
    searchClear.style.display       = 'none';
    searchInput.value               = '';

    // Restore groups section if it was visible before search
    if (groupsSectionWasVisible && lastGroups.length > 0) {
      groupsSection.style.display = '';
    }
    // Show the open tabs header
    allTabsSection.querySelector('.section-header span.section-title').textContent = 'Open Tabs';

    renderTabList(validTabs);
    return;
  }

  // ── Active search ──
  searchClear.style.display = '';

  // Hide groups section while searching — give full space to results
  groupsSectionWasVisible = groupsSection.style.display !== 'none';
  groupsSection.style.display = 'none';

  // Change header label to "Search Results"
  allTabsSection.querySelector('.section-header span.section-title').textContent = 'Search Results';

  const filtered = validTabs.filter(t => {
    const title    = (t.title || '').toLowerCase();
    let   hostname = '';
    try { hostname = new URL(t.url).hostname.toLowerCase(); } catch {}
    const url = (t.url || '').toLowerCase();
    return title.includes(q) || hostname.includes(q) || url.includes(q);
  });

  // Update chip
  searchResultsChip.style.display = '';
  searchResultsChip.textContent   = `${filtered.length} result${filtered.length !== 1 ? 's' : ''}`;

  renderTabList(filtered, rawQuery.trim());
}

// ── Fallback favicon ──────────────────────────────────────────────────────────
function fallbackFavicon() {
  const el = document.createElement('div');
  el.className = 'tab-favicon-placeholder';
  el.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#52526A" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>`;
  return el;
}

// ── Render groups summary ─────────────────────────────────────────────────────
function renderGroupsSummary(groups) {
  lastGroups = groups || [];

  if (!groups || groups.length === 0) {
    groupsSection.style.display = 'none';
    return;
  }

  groupsSection.style.display = '';
  groupsBadge.textContent     = groups.length;
  groupsList.innerHTML        = '';

  for (const g of groups) {
    const item = document.createElement('div');
    item.className = `group-item color-${g.color}`;

    const iconBox = document.createElement('div');
    iconBox.className   = 'group-icon';
    iconBox.textContent = g.icon || '🌐';

    const info = document.createElement('div');
    info.className = 'group-info';

    const name = document.createElement('div');
    name.className   = 'group-name';
    name.textContent = g.label || g.name;

    const meta = document.createElement('div');
    meta.className = 'group-meta';

    const pip = document.createElement('div');
    pip.className = 'group-color-pip';

    const count = document.createElement('span');
    count.className   = 'group-count';
    count.textContent = `${g.count} tab${g.count !== 1 ? 's' : ''}`;

    meta.appendChild(pip);
    meta.appendChild(count);

    if (g.isMisc) {
      const badge = document.createElement('span');
      badge.className   = 'group-misc-badge';
      badge.textContent = 'misc';
      meta.appendChild(badge);
    }

    info.appendChild(name);
    info.appendChild(meta);
    item.appendChild(iconBox);
    item.appendChild(info);
    groupsList.appendChild(item);
  }
}

// ── Status helpers ────────────────────────────────────────────────────────────
function showStatus(msg, type = 'info', duration = 4000) {
  statusMsg.textContent    = msg;
  statusMsg.className      = `status ${type}`;
  statusWrap.style.display = '';
  if (duration > 0) setTimeout(() => { statusWrap.style.display = 'none'; }, duration);
}

function setLoading(loading) {
  groupBtn.disabled   = loading;
  ungroupBtn.disabled = loading;
  if (loading) {
    groupBtn.innerHTML = `<div class="spinner" style="width:14px;height:14px;border-width:2px;"></div> Grouping…`;
  } else {
    groupBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M4 6h16M4 12h8M4 18h12"/>
      </svg>
      Group Tabs`;
  }
}

// ── Search event handlers ─────────────────────────────────────────────────────
searchInput.addEventListener('input', () => {
  applySearch(searchInput.value);
});

searchInput.addEventListener('keydown', e => {
  if (e.key === 'Escape') { applySearch(''); searchInput.blur(); }
});

searchClear.addEventListener('click', () => {
  applySearch('');
  searchInput.focus();
});

// ── Group Tabs ────────────────────────────────────────────────────────────────
groupBtn.addEventListener('click', async () => {
  setLoading(true);
  groupsSection.style.display = 'none';
  statusWrap.style.display    = 'none';
  // Clear any active search first
  if (searchInput.value) { applySearch(''); }

  const windowId = allWindowsToggle.checked ? undefined : currentWindowId;

  chrome.runtime.sendMessage({ action: 'groupTabs', windowId }, async (res) => {
    setLoading(false);
    if (chrome.runtime.lastError) {
      showStatus('❌ Error: ' + chrome.runtime.lastError.message, 'error'); return;
    }
    if (!res || !res.success) {
      showStatus('❌ ' + (res?.error || 'Unknown error'), 'error'); return;
    }

    if (res.groups.length === 0) {
      showStatus('ℹ️ No groups formed — open more tabs to see grouping in action.', 'info');
    } else {
      const miscGroup = res.groups.find(g => g.isMisc);
      const mainCount = res.groups.length - (miscGroup ? 1 : 0);
      let msg = `✅ Grouped ${res.grouped} of ${res.total} tabs into ${mainCount} smart group${mainCount !== 1 ? 's' : ''}`;
      if (miscGroup) msg += ` + 1 Miscellaneous (${miscGroup.count} tab${miscGroup.count !== 1 ? 's' : ''})`;
      showStatus(msg + '.', 'success');
      renderGroupsSummary(res.groups);
    }

    await loadTabs();
  });
});

// ── Ungroup All ───────────────────────────────────────────────────────────────
ungroupBtn.addEventListener('click', async () => {
  ungroupBtn.disabled         = true;
  groupsSection.style.display = 'none';
  statusWrap.style.display    = 'none';
  lastGroups                  = [];
  if (searchInput.value) { applySearch(''); }

  const windowId = allWindowsToggle.checked ? undefined : currentWindowId;

  chrome.runtime.sendMessage({ action: 'ungroupAll', windowId }, async (res) => {
    ungroupBtn.disabled = false;
    if (chrome.runtime.lastError || !res?.success) {
      showStatus('❌ ' + (res?.error || chrome.runtime.lastError?.message), 'error'); return;
    }
    showStatus(`↩️ Ungrouped ${res.ungrouped} tab${res.ungrouped !== 1 ? 's' : ''}.`, 'info');
    await loadTabs();
  });
});

// ── Refresh ───────────────────────────────────────────────────────────────────
refreshBtn.addEventListener('click', async () => {
  refreshBtn.style.transform  = 'rotate(360deg)';
  refreshBtn.style.transition = 'transform 0.4s ease';
  applySearch('');
  await loadTabs();
  setTimeout(() => {
    refreshBtn.style.transform  = '';
    refreshBtn.style.transition = '';
  }, 400);
});

// ── All Windows toggle ────────────────────────────────────────────────────────
allWindowsToggle.addEventListener('change', async () => {
  applySearch('');
  lastGroups = [];
  groupsSection.style.display = 'none';
  await loadTabs();
});
