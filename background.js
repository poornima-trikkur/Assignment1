// Tab Grouper Pro — Background Service Worker (v2: Dynamic Categorization)

// ── Stopwords ────────────────────────────────────────────────────────────────
const STOPWORDS = new Set([
  'the','a','an','and','or','but','is','are','was','were','in','on','at','to',
  'for','of','with','by','from','up','about','your','my','that','this','it',
  'be','how','what','when','where','who','which','he','she','they','we','you',
  'not','all','as','if','so','do','did','does','has','have','had','can','will',
  'would','could','should','may','might','shall','than','then','its','more',
  'no','yes','get','got','goes','go','new','home','page','site','web','http',
  'https','www','com','org','net','just','also','sign','into','login','out',
  'free','open','view','show','make','using','use','our','their','here','there',
  'tab','tabs','window','browser','google','search','result','results',
]);

// ── Color palette (Chrome supported colors) ───────────────────────────────────
const COLORS = ['blue','red','yellow','green','pink','purple','cyan','orange','grey'];

// ── Icon detection via keyword heuristics ─────────────────────────────────────
function detectIcon(text) {
  const t = text.toLowerCase();
  if (/\b(github|gitlab|bitbucket|stackoverflow|code|coding|programming|developer|api|devdoc|npm|pypi|docker|kubernetes|terraform|git|commit|repo|repository|pull.?request|deploy|ci.?cd|jest|webpack|vite|react|angular|vue|node|python|javascript|typescript|rust|golang|java)\b/.test(t)) return '🔧';
  if (/\b(youtube|netflix|twitch|spotify|hulu|disney|prime.?video|vimeo|soundcloud|tiktok|podcast|stream|watch|episode|season|music|song|playlist|album|video|film|movie|tv|anime|series)\b/.test(t)) return '🎬';
  if (/\b(news|article|report|breaking|headline|bbc|cnn|reuters|guardian|times|journal|magazine|techcrunch|verge|wired|medium|blog|post|story|press|publish)\b/.test(t)) return '📰';
  if (/\b(twitter|facebook|instagram|linkedin|discord|slack|telegram|whatsapp|messenger|reddit|social|community|forum|chat|dm|friend|follow|share|like|comment)\b/.test(t)) return '💬';
  if (/\b(amazon|ebay|walmart|etsy|shopify|shop|buy|cart|order|checkout|product|price|deal|discount|coupon|sale|store|payment|shipping|flipkart|aliexpress|myntra)\b/.test(t)) return '🛒';
  if (/\b(course|learn|tutorial|lecture|study|education|training|university|college|school|coursera|udemy|edx|khan|skillshare|pluralsight|freecodecamp|mdn|docs|documentation|guide|howto|lesson|exercise|quiz)\b/.test(t)) return '📚';
  if (/\b(gmail|mail|email|outlook|calendar|drive|docs|sheets|slides|notion|trello|asana|jira|confluence|airtable|monday|figma|linear|slack|meeting|task|project|kanban|sprint|todo|workflow)\b/.test(t)) return '📧';
  if (/\b(bank|finance|pay|paypal|stripe|money|invest|stock|crypto|trading|wallet|bitcoin|ethereum|zerodha|robinhood|coinbase|binance|portfolio|fund|budget|loan|tax|invoice)\b/.test(t)) return '💰';
  if (/\b(ai|gpt|chatgpt|claude|gemini|llm|openai|langchain|copilot|bard|llama|mistral|hugging.?face|diffusion|stable.?diffusion|midjourney|dall.?e|artificial.?intelligence|machine.?learning|deep.?learning|neural)\b/.test(t)) return '🤖';
  if (/\b(map|location|travel|flight|hotel|trip|vacation|booking|airbnb|uber|lyft|directions|navigate|airport|destination|itinerary|tour|visa)\b/.test(t)) return '🗺️';
  if (/\b(health|fitness|medical|doctor|hospital|workout|exercise|diet|nutrition|wellness|symptom|medicine|yoga|gym|mental.?health|therapy|clinic)\b/.test(t)) return '🏥';
  if (/\b(game|gaming|play|steam|epic|minecraft|fortnite|lol|valorant|roblox|twitch|esport|console|xbox|playstation|nintendo|rpg|fps)\b/.test(t)) return '🎮';
  if (/\b(design|figma|sketch|canva|dribbble|behance|adobe|photoshop|illustrator|ui|ux|prototype|wireframe|mockup|creative|art|illustration|logo|brand|color.?palette)\b/.test(t)) return '🎨';
  if (/\b(science|research|paper|journal|arxiv|pubmed|study|experiment|data|analysis|statistics|math|physics|chemistry|biology|nature|space|nasa|astronomy)\b/.test(t)) return '🔬';
  if (/\b(food|recipe|restaurant|cook|meal|diet|pizza|burger|coffee|tea|wine|beer|nutrition|grocery|kitchen|chef)\b/.test(t)) return '🍕';
  if (/\b(sport|football|soccer|basketball|cricket|tennis|golf|nba|nfl|ipl|match|score|team|league|athlete|olympic|f1|racing)\b/.test(t)) return '⚽';
  if (/\b(photo|image|picture|gallery|camera|photography|flickr|unsplash|instagram|pixabay|lens|exposure|portrait|landscape|filter)\b/.test(t)) return '📸';
  return '🌐';
}

// ── Keyword extraction from a tab title ───────────────────────────────────────
function extractKeywords(title = '') {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 3 && !STOPWORDS.has(w));
}

// ── Domain helpers ────────────────────────────────────────────────────────────
function getDomain(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
}
function getBaseDomain(domain) {
  if (!domain) return null;
  const parts = domain.split('.');
  return parts.length >= 2 ? parts.slice(-2).join('.') : domain;
}
function prettifyDomain(base) {
  // e.g. "github.com" → "GitHub", "google.com" → "Google"
  const known = {
    'github.com':'GitHub','gitlab.com':'GitLab','stackoverflow.com':'Stack Overflow',
    'youtube.com':'YouTube','netflix.com':'Netflix','spotify.com':'Spotify',
    'twitter.com':'Twitter','x.com':'X (Twitter)','facebook.com':'Facebook',
    'instagram.com':'Instagram','linkedin.com':'LinkedIn','reddit.com':'Reddit',
    'amazon.com':'Amazon','flipkart.com':'Flipkart','ebay.com':'eBay',
    'google.com':'Google','gmail.com':'Gmail','notion.so':'Notion',
    'trello.com':'Trello','figma.com':'Figma','discord.com':'Discord',
    'slack.com':'Slack','medium.com':'Medium','dev.to':'Dev.to',
    'codepen.io':'CodePen','replit.com':'Replit','vercel.com':'Vercel',
    'openai.com':'OpenAI','claude.ai':'Claude','gemini.google.com':'Gemini',
    'chatgpt.com':'ChatGPT',
  };
  if (known[base]) return known[base];
  const stripped = base.replace(/\.(com|org|net|io|co|ai|dev|edu|gov|in|uk)$/, '');
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

// ── Filter tabs we can group ───────────────────────────────────────────────────
function filterValidTabs(tabs) {
  return tabs.filter(t =>
    !t.pinned && t.url &&
    !t.url.startsWith('chrome://') &&
    !t.url.startsWith('chrome-extension://') &&
    !t.url.startsWith('about:') &&
    !t.url.startsWith('edge://')
  );
}

// ── CORE: Dynamic categorization ─────────────────────────────────────────────
function buildDynamicClusters(tabs) {
  const valid = filterValidTabs(tabs);
  if (valid.length === 0) return [];

  const assignedIds = new Set();
  const clusters = [];

  // ── Phase 1: Domain clustering (same base domain → group) ─────────────────
  const domainMap = new Map();
  for (const tab of valid) {
    const base = getBaseDomain(getDomain(tab.url));
    if (!base) continue;
    if (!domainMap.has(base)) domainMap.set(base, []);
    domainMap.get(base).push(tab);
  }

  for (const [base, domTabs] of domainMap) {
    if (domTabs.length < 2) continue;
    const allText = domTabs.map(t => `${t.title} ${t.url}`).join(' ');
    const icon = detectIcon(allText + ' ' + base);
    clusters.push({
      icon,
      label: prettifyDomain(base),
      name: `${icon} ${prettifyDomain(base)}`,
      tabs: domTabs,
    });
    domTabs.forEach(t => assignedIds.add(t.id));
  }

  // ── Phase 2: Keyword clustering for remaining tabs ─────────────────────────
  const remaining = valid.filter(t => !assignedIds.has(t.id));

  if (remaining.length > 1) {
    // Build keyword → tab[] map
    const kwMap = new Map();
    for (const tab of remaining) {
      const kws = extractKeywords(tab.title);
      for (const kw of kws) {
        if (!kwMap.has(kw)) kwMap.set(kw, []);
        kwMap.get(kw).push(tab);
      }
    }

    // Sort by frequency desc
    const sorted = [...kwMap.entries()]
      .filter(([, ts]) => ts.length >= 2)
      .sort((a, b) => b[1].length - a[1].length);

    for (const [kw, kwTabs] of sorted) {
      const eligible = kwTabs.filter(t => !assignedIds.has(t.id));
      if (eligible.length < 2) continue;

      const allText = eligible.map(t => `${t.title} ${t.url}`).join(' ') + ' ' + kw;
      const icon = detectIcon(allText);
      const label = kw.charAt(0).toUpperCase() + kw.slice(1);
      clusters.push({
        icon,
        label,
        name: `${icon} ${label}`,
        tabs: eligible,
      });
      eligible.forEach(t => assignedIds.add(t.id));
    }
  }

  // ── Phase 3: Miscellaneous — remaining singletons ──────────────────────────
  const misc = valid.filter(t => !assignedIds.has(t.id));
  if (misc.length > 0) {
    clusters.push({
      icon: '📦',
      label: 'Miscellaneous',
      name: '📦 Miscellaneous',
      tabs: misc,
      isMisc: true,
    });
  }

  // ── Assign colors round-robin ──────────────────────────────────────────────
  clusters.forEach((c, i) => { c.color = COLORS[i % COLORS.length]; });

  return clusters;
}

// ── Main groupTabs ────────────────────────────────────────────────────────────
async function groupTabs(windowId) {
  const query = windowId != null ? { windowId } : {};
  const tabs   = await chrome.tabs.query(query);
  const valid  = filterValidTabs(tabs);

  if (valid.length === 0) return { grouped: 0, total: 0, groups: [] };

  // Ungroup existing
  const grouped = valid.filter(t => t.groupId !== -1);
  if (grouped.length > 0) {
    await chrome.tabs.ungroup(grouped.map(t => t.id));
  }

  // Re-fetch after ungroup
  const freshTabs = await chrome.tabs.query(query);

  // Build clusters dynamically
  const clusters = buildDynamicClusters(freshTabs);

  const groupsCreated = [];
  for (const cluster of clusters) {
    const tabIds = cluster.tabs.map(t => t.id);
    try {
      const groupId = await chrome.tabs.group({ tabIds });
      await chrome.tabGroups.update(groupId, {
        title: cluster.name,
        color: cluster.color,
      });
      groupsCreated.push({
        name:    cluster.name,
        icon:    cluster.icon,
        label:   cluster.label,
        color:   cluster.color,
        count:   cluster.tabs.length,
        isMisc:  cluster.isMisc || false,
        groupId,
      });
    } catch (err) {
      console.error(`Error creating group "${cluster.name}":`, err);
    }
  }

  return {
    grouped: groupsCreated.reduce((s, g) => s + g.count, 0),
    total:   filterValidTabs(freshTabs).length,
    groups:  groupsCreated,
  };
}

// ── Ungroup all ───────────────────────────────────────────────────────────────
async function ungroupAllTabs(windowId) {
  const query = windowId != null ? { windowId } : {};
  const tabs  = await chrome.tabs.query(query);
  const grouped = tabs.filter(t => t.groupId !== -1 && !t.pinned);
  if (grouped.length > 0) await chrome.tabs.ungroup(grouped.map(t => t.id));
  return { ungrouped: grouped.length };
}

// ── Message listener ──────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.action === 'groupTabs') {
    groupTabs(msg.windowId ?? null)
      .then(r => sendResponse({ success: true, ...r }))
      .catch(e => sendResponse({ success: false, error: e.message }));
    return true;
  }
  if (msg.action === 'ungroupAll') {
    ungroupAllTabs(msg.windowId ?? null)
      .then(r => sendResponse({ success: true, ...r }))
      .catch(e => sendResponse({ success: false, error: e.message }));
    return true;
  }
  if (msg.action === 'getTabs') {
    chrome.tabs.query(msg.windowId != null ? { windowId: msg.windowId } : {})
      .then(tabs => sendResponse({ success: true, tabs }))
      .catch(e  => sendResponse({ success: false, error: e.message }));
    return true;
  }
});
