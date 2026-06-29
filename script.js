const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY_HERE";

let currentCategory = "NBA Basketball";
let characters = [];

const categoryDescriptions = {
  "NBA Basketball": "The ultimate ranking of NBA legends based on stats, achievements and impact.",
  "Marvel": "Ranking Marvel characters based on power, feats and cultural impact.",
  "DC": "Ranking DC characters based on power, feats and cultural impact.",
  "Naruto": "Ranking Naruto characters based on power, feats and jutsu mastery."
};

const categoryEmojis = {
  "NBA Basketball": "🏀",
  "Marvel": "🦸",
  "DC": "🦇",
  "Naruto": "🍥"
};

// CATEGORY SWITCHING
document.querySelectorAll('.nav-item[data-cat]').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    currentCategory = item.dataset.cat;
    document.getElementById('categoryTitle').textContent = categoryEmojis[currentCategory] + ' ' + currentCategory;
    document.getElementById('categoryDesc').textContent = categoryDescriptions[currentCategory];
    characters = [];
    renderChips();
    clearTiers();
    clearDetailPanel();
  });
});

// ADD CHARACTER
function addCharacter() {
  const input = document.getElementById('searchInput');
  const val = input.value.trim();
  if (!val) return;
  const parts = val.split(',').map(s => s.trim()).filter(Boolean);
  parts.forEach(p => {
    if (!characters.find(c => c.name.toLowerCase() === p.toLowerCase())) {
      characters.push({ name: p, tier: null, image: null, stats: null });
    }
  });
  input.value = '';
  renderChips();
}

// ENTER KEY
document.getElementById('searchInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') addCharacter();
});

// RENDER CHIPS
function renderChips() {
  const row = document.getElementById('chipsRow');
  row.innerHTML = '';
  characters.forEach((c, i) => {
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.innerHTML = `
      ${c.image ? `<img src="${c.image}" alt="${c.name}" onerror="this.style.display='none'"/>` : ''}
      <span>${c.name}</span>
      <span class="remove" onclick="removeCharacter(${i})">×</span>
    `;
    row.appendChild(chip);
  });
}

// REMOVE CHARACTER
function removeCharacter(i) {
  characters.splice(i, 1);
  renderChips();
  clearTiers();
  clearDetailPanel();
}

// CLEAR TIERS
function clearTiers() {
  ['S','A','B','C','D','F'].forEach(t => {
    document.getElementById('tier-' + t).innerHTML = '';
  });
}

// CLEAR DETAIL PANEL
function clearDetailPanel() {
  document.getElementById('detailPanel').innerHTML = '<p class="detail-empty">Select a character to see their stats</p>';
}

// RANK ALL
async function rankAll() {
  if (characters.length === 0) {
    alert('Add at least one character first!');
    return;
  }

  clearTiers();
  clearDetailPanel();

  const names = characters.map(c => c.name).join(', ');

  const prompt = `You are ranking ${currentCategory} characters/players for a tier list.
Rank each of these: ${names}

For each one return:
- tier: S, A, B, C, D, or F
- nickname: a famous nickname or title (e.g. "The GOAT", "Black Mamba")
- meta: short description like "Chicago Bulls • #23 • SG" or "Spider-Man • Marvel Hero"
- quote: one famous real quote by them or about them (max 20 words)
- stats: an object with these keys and values from 0-100:
  peakPerformance, careerLongevity, championships, individualAwards, impactLegacy, clutchFactor
- statBoxes: array of 4 objects with "label" and "value" (e.g. championships won, MVP awards etc - use real numbers)

Base rankings on pure stats, feats, achievements and GOAT status.
S = all time GOAT. F = weakest.

Respond ONLY with a valid JSON array. No markdown, no backticks, no explanation.
Example:
[{"name":"LeBron James","tier":"S","nickname":"King James","meta":"LA Lakers • #23 • SF","quote":"I like pressure.","stats":{"peakPerformance":95,"careerLongevity":98,"championships":80,"individualAwards":92,"impactLegacy":96,"clutchFactor":88},"statBoxes":[{"label":"Championships","value":"4"},{"label":"MVP Awards","value":"4"},{"label":"All-Star","value":"21"},{"label":"Points","value":"40K+"}]}]`;

  // Show loading
  ['S','A','B','C','D','F'].forEach(t => {
    document.getElementById('tier-' + t).innerHTML = '<span style="color:#444; font-size:13px;">ranking...</span>';
  });

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    const data = await response.json();
    let text = data.candidates[0].content.parts[0].text;
    text = text.replace(/```json|```/g, '').trim();
    const rankings = JSON.parse(text);

    // Fetch Wikipedia images for each character
    await Promise.all(rankings.map(async (r) => {
      const img = await getWikipediaImage(r.name);
      r.image = img;
      const char = characters.find(c => c.name.toLowerCase() === r.name.toLowerCase());
      if (char) {
        char.tier = r.tier;
        char.image = img;
        char.stats = r;
      }
    }));

    renderChips();
    clearTiers();
    renderRankings(rankings);

  } catch (err) {
    console.error(err);
    clearTiers();
    alert('Something went wrong. Check your API key or try again.');
  }
}

// GET WIKIPEDIA IMAGE
async function getWikipediaImage(name) {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`;
    const res = await fetch(url);
    const data = await res.json();
    return data.thumbnail?.source || null;
  } catch {
    return null;
  }
}

// RENDER RANKINGS
function renderRankings(rankings) {
  rankings.forEach(r => {
    const tier = r.tier.toUpperCase();
    const el = document.getElementById('tier-' + tier);
    if (!el) return;

    const card = document.createElement('div');
    card.className = 'char-card';
    card.innerHTML = `
      ${r.image ? `<img src="${r.image}" alt="${r.name}" onerror="this.style.display='none'"/>` : ''}
      <div class="char-info">
        <div class="char-name">${r.name}</div>
        <div class="char-nickname">${r.nickname || ''}</div>
      </div>
    `;
    card.addEventListener('click', () => showDetail(r));
    el.appendChild(card);
  });
}

// SHOW DETAIL PANEL
function showDetail(r) {
  document.querySelectorAll('.char-card').forEach(c => c.classList.remove('selected'));
  event.currentTarget.classList.add('selected');

  const statLabels = {
    peakPerformance: 'Peak Performance',
    careerLongevity: 'Career Longevity',
    championships: 'Championships',
    individualAwards: 'Individual Awards',
    impactLegacy: 'Impact & Legacy',
    clutchFactor: 'Clutch Factor'
  };

  const statBoxesHTML = (r.statBoxes || []).map(s => `
    <div class="stat-box">
      <div class="stat-value">${s.value}</div>
      <div class="stat-label">${s.label}</div>
    </div>
  `).join('');

  const statBarsHTML = Object.entries(r.stats || {}).map(([key, val]) => `
    <div class="stat-bar-row">
      <div class="stat-bar-header">
        <span>${statLabels[key] || key}</span>
        <span>${val}/100</span>
      </div>
      <div class="stat-bar-bg">
        <div class="stat-bar-fill" style="width: ${val}%"></div>
      </div>
    </div>
  `).join('');

  document.getElementById('detailPanel').innerHTML = `
    ${r.image ? `<img class="detail-img" src="${r.image}" alt="${r.name}" onerror="this.style.display='none'"/>` : ''}
    <div class="detail-name">${r.name}</div>
    <div class="detail-meta">${r.meta || ''}</div>
    <div class="detail-tier-badge">${r.tier} TIER — ${r.nickname || ''}</div>
    <div class="stat-grid">${statBoxesHTML}</div>
    <div class="stat-breakdown">${statBarsHTML}</div>
    ${r.quote ? `<div class="detail-quote">"${r.quote}"</div>` : ''}
  `;
}
