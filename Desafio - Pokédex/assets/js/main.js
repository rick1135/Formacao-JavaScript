// ─── Generation configuration ─────────────
const GEN_CONFIG = {
  1: { offset: 0,   total: 151 },
  2: { offset: 151, total: 100 },
  3: { offset: 251, total: 135 },
  4: { offset: 386, total: 107 },
  5: { offset: 493, total: 156 },
  6: { offset: 649, total: 72  },
  7: { offset: 721, total: 88  },
  8: { offset: 809, total: 96  },
  9: { offset: 905, total: 120 },
};

// Type hex colors (for modal header gradient)
const TYPE_COLORS = {
  normal:   '#A6A677', fire:     '#EE7F30', water:    '#6890F0',
  grass:    '#78C850', electric: '#F8D030', ice:      '#98D8D8',
  fighting: '#C03028', poison:   '#A040A0', ground:   '#E0C068',
  flying:   '#A890F0', psychic:  '#F85888', bug:      '#A8B820',
  rock:     '#B8A038', ghost:    '#705898', dragon:   '#7038F8',
  dark:     '#705848', steel:    '#B8B8D0', fairy:    '#EE99AC',
};

// Stats definition for modal bars
const STAT_INFO = [
  { key: 'hp',             label: 'HP',        css: 'stat-hp'   },
  { key: 'attack',         label: 'Ataque',    css: 'stat-atk'  },
  { key: 'defense',        label: 'Defesa',    css: 'stat-def'  },
  { key: 'specialAttack',  label: 'At. Esp.',  css: 'stat-satk' },
  { key: 'specialDefense', label: 'Def. Esp.', css: 'stat-sdef' },
  { key: 'speed',          label: 'Veloc.',    css: 'stat-spd'  },
];

// ─── State ────────────────────────────────
let allPokemons        = [];
let currentGen         = 1;
let genOffset          = 0;        // how many loaded from current gen
const BATCH_SIZE       = 20;

let activeTypeFilter   = 'all';
let searchQuery        = '';
let showFavoritesOnly  = false;
let sortBy             = 'number';
let isLoading          = false;
let currentModalNumber = null;

// Favorites persisted in localStorage
let favorites = new Set(
  JSON.parse(localStorage.getItem('dex-favorites') || '[]')
);

function saveFavorites() {
  localStorage.setItem('dex-favorites', JSON.stringify([...favorites]));
}

// ─── DOM elements ─────────────────────────
const pokemonList  = document.getElementById('pokemonList');
const loadMoreBtn  = document.getElementById('loadMoreButton');
const statsText    = document.getElementById('statsText');
const noResults    = document.getElementById('noResults');
const searchInput  = document.getElementById('searchInput');
const clearSearch  = document.getElementById('clearSearch');
const genSelect    = document.getElementById('generationSelect');
const sortSelect   = document.getElementById('sortSelect');
const favToggle    = document.getElementById('favoritesToggle');
const favCount     = document.getElementById('favCount');
const clearFilters = document.getElementById('clearFiltersBtn');
const modal        = document.getElementById('pokemonModal');
const modalClose   = document.getElementById('closeModal');
const modalPrev    = document.getElementById('modalPrev');
const modalNext    = document.getElementById('modalNext');
const modalFavBtn  = document.getElementById('modalFavBtn');

// ─── Filtering & sorting ──────────────────
function getFilteredPokemons() {
  let list = [...allPokemons];

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(
      (p) => p.name.toLowerCase().includes(q) || String(p.number) === q
    );
  }

  if (activeTypeFilter !== 'all') {
    list = list.filter((p) => p.types.includes(activeTypeFilter));
  }

  if (showFavoritesOnly) {
    list = list.filter((p) => favorites.has(p.number));
  }

  list.sort((a, b) => {
    if (sortBy === 'name')   return a.name.localeCompare(b.name);
    if (sortBy === 'hp')     return b.hp - a.hp;
    if (sortBy === 'attack') return b.attack - a.attack;
    return a.number - b.number;
  });

  return list;
}

// ─── Rendering ────────────────────────────
function renderPokemonList() {
  const filtered = getFilteredPokemons();

  if (filtered.length === 0) {
    pokemonList.innerHTML = '';
    noResults.style.display = 'block';
  } else {
    noResults.style.display = 'none';
    pokemonList.innerHTML = filtered.map(createCardHTML).join('');
  }

  updateStatsBar(filtered.length);
  updateFavCount();
}

function updateStatsBar(shown) {
  const total = GEN_CONFIG[currentGen].total;
  if (shown === undefined) shown = getFilteredPokemons().length;
  const hasFilter = activeTypeFilter !== 'all' || searchQuery || showFavoritesOnly;
  statsText.textContent = hasFilter
    ? `${shown} Pokémon encontrados (${allPokemons.length} carregados)`
    : `${allPokemons.length} de ${total} Pokémon da Geração ${currentGen}`;
}

// Create card HTML for one pokemon
function createCardHTML(pokemon) {
  const isFav = favorites.has(pokemon.number);
  const num   = String(pokemon.number).padStart(3, '0');
  return `
    <li class="pokemon ${pokemon.type}" data-number="${pokemon.number}">
      <div class="pokemon-card-inner">
        <button class="card-fav-btn${isFav ? ' fav-active' : ''}"
                data-number="${pokemon.number}"
                aria-label="Favoritar">♥</button>
        <span class="number">#${num}</span>
        <img src="${pokemon.photo || ''}" alt="${pokemon.name}" loading="lazy">
        <span class="name">${pokemon.name}</span>
        <ul class="types">
          ${pokemon.types.map((t) => `<li class="type">${t}</li>`).join('')}
        </ul>
      </div>
    </li>`;
}

// ─── Loading ──────────────────────────────
function setLoadingState(loading) {
  isLoading = loading;
  loadMoreBtn.disabled = loading;
  loadMoreBtn.querySelector('.btn-text').style.display  = loading ? 'none'         : 'inline';
  loadMoreBtn.querySelector('.btn-spinner').style.display = loading ? 'inline-block' : 'none';
}

function loadBatch() {
  if (isLoading) return;
  const gen = GEN_CONFIG[currentGen];
  if (genOffset >= gen.total) {
    loadMoreBtn.style.display = 'none';
    return;
  }

  const limit  = Math.min(BATCH_SIZE, gen.total - genOffset);
  const offset = gen.offset + genOffset;

  setLoadingState(true);

  pokeApi.getPokemons(offset, limit)
    .then((newPokemons) => {
      allPokemons = allPokemons.concat(newPokemons);
      genOffset  += newPokemons.length;
      setLoadingState(false);

      if (genOffset >= gen.total) {
        loadMoreBtn.style.display = 'none';
      } else {
        loadMoreBtn.style.display = 'flex';
      }

      // If no filters are active and sort is by number, just append new cards
      const noFilters = activeTypeFilter === 'all' && !searchQuery && !showFavoritesOnly;
      if (noFilters && sortBy === 'number') {
        pokemonList.innerHTML += newPokemons.map(createCardHTML).join('');
        noResults.style.display = 'none';
        updateStatsBar();
        updateFavCount();
      } else {
        renderPokemonList();
      }
    })
    .catch(() => setLoadingState(false));
}

// Reset all state and load first batch for a generation
function resetAndLoad(gen) {
  currentGen   = gen;
  genOffset    = 0;
  allPokemons  = [];
  pokemonList.innerHTML = '';
  noResults.style.display = 'none';
  loadMoreBtn.style.display = 'none';
  statsText.textContent = 'Carregando Pokémon...';
  loadBatch();
}

// ─── Events: Controls ─────────────────────
genSelect.addEventListener('change', () => {
  resetAndLoad(parseInt(genSelect.value, 10));
});

sortSelect.addEventListener('change', () => {
  sortBy = sortSelect.value;
  renderPokemonList();
});

favToggle.addEventListener('click', () => {
  showFavoritesOnly = !showFavoritesOnly;
  favToggle.classList.toggle('active', showFavoritesOnly);
  renderPokemonList();
});

function updateFavCount() {
  favCount.textContent = favorites.size;
  favToggle.classList.toggle('active', showFavoritesOnly);
}

// ─── Events: Type filters ─────────────────
document.getElementById('typeFilters').addEventListener('click', (e) => {
  const btn = e.target.closest('.type-filter-btn');
  if (!btn) return;
  document.querySelectorAll('.type-filter-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  activeTypeFilter = btn.dataset.type;
  renderPokemonList();
});

// ─── Events: Search ───────────────────────
let searchTimer;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  const val = searchInput.value.trim();
  clearSearch.style.display = val ? 'block' : 'none';
  searchTimer = setTimeout(() => {
    searchQuery = val.toLowerCase();
    renderPokemonList();
  }, 280);
});

clearSearch.addEventListener('click', () => {
  searchInput.value = '';
  clearSearch.style.display = 'none';
  searchQuery = '';
  renderPokemonList();
});

// ─── Events: Load more ────────────────────
loadMoreBtn.addEventListener('click', loadBatch);

// ─── Events: Clear filters ────────────────
clearFilters.addEventListener('click', () => {
  searchQuery       = '';
  activeTypeFilter  = 'all';
  showFavoritesOnly = false;
  sortBy            = 'number';
  searchInput.value = '';
  clearSearch.style.display = 'none';
  sortSelect.value  = 'number';
  document.querySelectorAll('.type-filter-btn').forEach((b) => b.classList.remove('active'));
  document.querySelector('.type-filter-btn[data-type="all"]').classList.add('active');
  favToggle.classList.remove('active');
  renderPokemonList();
});

// ─── Events: Card click ───────────────────
pokemonList.addEventListener('click', (e) => {
  // Favorite button
  const favBtn = e.target.closest('.card-fav-btn');
  if (favBtn) {
    e.stopPropagation();
    const num = parseInt(favBtn.dataset.number, 10);
    toggleFavorite(num);
    favBtn.classList.toggle('fav-active', favorites.has(num));
    if (showFavoritesOnly) renderPokemonList();
    return;
  }
  // Open modal on card click
  const card = e.target.closest('.pokemon');
  if (card) openModal(parseInt(card.dataset.number, 10));
});

// ─── Favorites ────────────────────────────
function toggleFavorite(number) {
  favorites.has(number) ? favorites.delete(number) : favorites.add(number);
  saveFavorites();
  updateFavCount();
}

// ─── Modal ────────────────────────────────
function openModal(pokemonNumber) {
  currentModalNumber = pokemonNumber;

  // Scroll modal to top
  const container = document.getElementById('modalContainer');
  container.scrollTop = 0;

  const cached = allPokemons.find((p) => p.number === pokemonNumber);
  if (cached) {
    populateModal(cached);
  } else {
    // Show loading state and fetch
    document.getElementById('modalName').textContent = '...';
    document.getElementById('modalImage').src = '';
    pokeApi.getPokemonById(pokemonNumber).then(populateModal);
  }

  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  updateModalNavBtns();
}

function closeModal() {
  modal.style.display = 'none';
  document.body.style.overflow = '';
  currentModalNumber = null;
}

function populateModal(pokemon) {
  if (currentModalNumber !== pokemon.number) return; // stale

  const color     = TYPE_COLORS[pokemon.type] || '#888';
  const colorDark = shadeHex(color, -30);
  const num       = String(pokemon.number).padStart(3, '0');
  const isFav     = favorites.has(pokemon.number);

  // Header background color
  document.getElementById('modalHeaderBg').style.background =
    `linear-gradient(145deg, ${color}, ${colorDark})`;

  // Basic info
  document.getElementById('modalNumber').textContent   = `#${num}`;
  document.getElementById('modalName').textContent     = pokemon.name;
  document.getElementById('modalImage').src            = pokemon.photo || '';
  document.getElementById('modalImage').alt            = pokemon.name;
  document.getElementById('modalHeight').textContent   = pokemon.height   || '—';
  document.getElementById('modalWeight').textContent   = pokemon.weight   || '—';
  document.getElementById('modalAbilities').textContent = pokemon.abilities.join(', ') || '—';
  document.getElementById('modalCategory').textContent = '...';
  document.getElementById('modalDescription').textContent = '';

  // Types
  document.getElementById('modalTypes').innerHTML = pokemon.types
    .map((t) => `<span class="modal-type-badge">${t}</span>`)
    .join('');

  // Favorite button
  modalFavBtn.classList.toggle('fav-active', isFav);

  // Async sections: show loading placeholders
  document.getElementById('modalStats').innerHTML =
    '<div class="loading-stats">Carregando...</div>';
  document.getElementById('evolutionChain').innerHTML =
    '<div class="loading-stats">Carregando...</div>';

  // Render stat bars after modal is painted (enables CSS transition)
  requestAnimationFrame(() => renderStatBars(pokemon));

  // Fetch species + evolution chain
  if (pokemon.speciesUrl) {
    pokeApi.getSpeciesData(pokemon.speciesUrl)
      .then((species) => {
        if (currentModalNumber !== pokemon.number) return null;
        document.getElementById('modalDescription').textContent = species.description || '';
        document.getElementById('modalCategory').textContent    = species.category    || '—';
        return pokeApi.getEvolutionChain(species.evolutionChainUrl);
      })
      .then((chain) => {
        if (!chain || currentModalNumber !== pokemon.number) return;
        renderEvoChain(chain, pokemon.number);
      })
      .catch(() => {
        if (currentModalNumber !== pokemon.number) return;
        document.getElementById('evolutionChain').innerHTML =
          '<span style="color:#9ca3af;font-size:.85rem">Indisponível</span>';
      });
  }
}

function renderStatBars(pokemon) {
  const container = document.getElementById('modalStats');
  container.innerHTML = STAT_INFO.map(({ key, label, css }) => {
    const val = pokemon[key] || 0;
    const pct = Math.round((val / 255) * 100);
    return `
      <div class="stat-row">
        <span class="stat-name">${label}</span>
        <div class="stat-bar-track">
          <div class="stat-bar-fill ${css}" style="width:0" data-w="${pct}%"></div>
        </div>
        <span class="stat-val">${val}</span>
      </div>`;
  }).join('');

  // Animate after a short delay so CSS transition fires
  setTimeout(() => {
    container.querySelectorAll('.stat-bar-fill').forEach((bar) => {
      bar.style.width = bar.dataset.w;
    });
  }, 60);
}

function renderEvoChain(chain, currentNumber) {
  const container = document.getElementById('evolutionChain');

  if (chain.length <= 1) {
    container.innerHTML =
      '<span style="color:#9ca3af;font-size:.85rem">Pokémon sem evoluções.</span>';
    return;
  }

  const ART = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/';

  container.innerHTML = chain.map((stage, i) => `
    ${i > 0 ? '<span class="evo-arrow">›</span>' : ''}
    <button class="evo-pokemon${stage.id === currentNumber ? ' evo-current' : ''}"
            data-id="${stage.id}"
            style="${stage.id === currentNumber ? 'background:#f0f2f5' : ''}">
      <img src="${ART}${stage.id}.png" alt="${stage.name}" loading="lazy">
      <span>${stage.name}</span>
      <span class="evo-number">#${String(stage.id).padStart(3, '0')}</span>
    </button>`
  ).join('');

  container.querySelectorAll('.evo-pokemon').forEach((btn) => {
    btn.addEventListener('click', () => openModal(parseInt(btn.dataset.id, 10)));
  });
}

// ─── Modal navigation ─────────────────────
function updateModalNavBtns() {
  if (!currentModalNumber) return;
  const list = getFilteredPokemons();
  const idx  = list.findIndex((p) => p.number === currentModalNumber);
  modalPrev.style.opacity = idx <= 0                ? '0.3' : '1';
  modalNext.style.opacity = idx >= list.length - 1  ? '0.3' : '1';
  modalPrev.disabled      = idx <= 0;
  modalNext.disabled      = idx >= list.length - 1;
}

modalPrev.addEventListener('click', () => {
  const list = getFilteredPokemons();
  const idx  = list.findIndex((p) => p.number === currentModalNumber);
  if (idx > 0) openModal(list[idx - 1].number);
});

modalNext.addEventListener('click', () => {
  const list = getFilteredPokemons();
  const idx  = list.findIndex((p) => p.number === currentModalNumber);
  if (idx < list.length - 1) openModal(list[idx + 1].number);
});

modalClose.addEventListener('click', closeModal);

modal.addEventListener('click', (e) => {
  // Close when clicking the dark overlay or the transparent wrapper around the container
  if (!e.target.closest('.modal-container') && !e.target.closest('.modal-nav')) closeModal();
});

document.addEventListener('keydown', (e) => {
  if (modal.style.display === 'none') return;
  if (e.key === 'Escape')      closeModal();
  if (e.key === 'ArrowLeft')   modalPrev.click();
  if (e.key === 'ArrowRight')  modalNext.click();
});

// Modal favorite button
modalFavBtn.addEventListener('click', () => {
  if (!currentModalNumber) return;
  toggleFavorite(currentModalNumber);
  modalFavBtn.classList.toggle('fav-active', favorites.has(currentModalNumber));
  // Sync card in list
  const cardBtn = pokemonList.querySelector(
    `.card-fav-btn[data-number="${currentModalNumber}"]`
  );
  if (cardBtn) cardBtn.classList.toggle('fav-active', favorites.has(currentModalNumber));
  if (showFavoritesOnly) renderPokemonList();
});

// ─── Utilities ────────────────────────────
// Darken/lighten a hex color by `amount` (negative = darker)
function shadeHex(hex, amount) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, (n >> 16)         + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xFF) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xFF)        + amount));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// ─── Initialise ───────────────────────────
updateFavCount();
resetAndLoad(1);
