const pokeApi = {};

function convertPokeApiDetailToPokemon(pokeDetail) {
  const pokemon = new Pokemon();
  pokemon.number = pokeDetail.id;
  pokemon.name = pokeDetail.name;

  const types = pokeDetail.types.map((slot) => slot.type.name);
  const [type] = types;
  pokemon.types = types;
  pokemon.type = type;

  // prefer official artwork, fall back to dream_world, then default sprite
  const sprites = pokeDetail.sprites.other;
  pokemon.photo =
    sprites['official-artwork']?.front_default ||
    sprites.dream_world?.front_default ||
    pokeDetail.sprites.front_default;

  const stats = pokeDetail.stats;
  pokemon.hp             = stats[0].base_stat;
  pokemon.attack         = stats[1].base_stat;
  pokemon.defense        = stats[2].base_stat;
  pokemon.specialAttack  = stats[3].base_stat;
  pokemon.specialDefense = stats[4].base_stat;
  pokemon.speed          = stats[5].base_stat;

  pokemon.height  = (pokeDetail.height / 10).toFixed(1) + ' m';
  pokemon.weight  = (pokeDetail.weight / 10).toFixed(1) + ' kg';

  pokemon.abilities = pokeDetail.abilities.map((slot) => slot.ability.name);
  pokemon.speciesUrl = pokeDetail.species.url;

  return pokemon;
}

pokeApi.getPokemonDetail = (pokemon) => {
  return fetch(pokemon.url)
    .then((res) => res.json())
    .then(convertPokeApiDetailToPokemon);
};

pokeApi.getPokemonById = (id) => {
  return fetch(`https://pokeapi.co/api/v2/pokemon/${id}`)
    .then((res) => res.json())
    .then(convertPokeApiDetailToPokemon);
};

pokeApi.getPokemons = (offset = 0, limit = 20) => {
  const url = `https://pokeapi.co/api/v2/pokemon?offset=${offset}&limit=${limit}`;
  return fetch(url)
    .then((res) => res.json())
    .then((body) => body.results)
    .then((list) => list.map(pokeApi.getPokemonDetail))
    .then((requests) => Promise.all(requests));
};

pokeApi.getSpeciesData = (speciesUrl) => {
  return fetch(speciesUrl)
    .then((res) => res.json())
    .then((data) => {
      // Description: try pt-BR, pt, then en
      const entry =
        data.flavor_text_entries.find((e) => e.language.name === 'pt-BR') ||
        data.flavor_text_entries.find((e) => e.language.name === 'pt') ||
        data.flavor_text_entries.find((e) => e.language.name === 'en');

      const description = entry
        ? entry.flavor_text.replace(/[\f\n]/g, ' ')
        : '';

      const genusEntry =
        data.genera.find((g) => g.language.name === 'pt-BR') ||
        data.genera.find((g) => g.language.name === 'pt') ||
        data.genera.find((g) => g.language.name === 'en');
      const category = genusEntry ? genusEntry.genus : '';

      return {
        description,
        category,
        evolutionChainUrl: data.evolution_chain.url,
      };
    });
};

pokeApi.getEvolutionChain = (chainUrl) => {
  return fetch(chainUrl)
    .then((res) => res.json())
    .then((data) => {
      const chain = [];
      let node = data.chain;
      while (node) {
        const id = node.species.url.split('/').filter(Boolean).pop();
        chain.push({ name: node.species.name, id: parseInt(id, 10) });
        node = node.evolves_to?.[0];
      }
      return chain;
    });
};
