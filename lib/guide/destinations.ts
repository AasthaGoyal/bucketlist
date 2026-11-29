/**
 * Built-in travel guide: typical daily budgets, suggested days, busy months and top places.
 *
 * Budgets are APPROXIMATE per-person daily averages in USD covering stay + food + local transport +
 * activities, for three styles. They are general estimates, not live prices; the UI labels them as such.
 * Months are 0-based (0 = Jan). `code` is the ISO 3166-1 numeric id used by the world map (3-digit string).
 */

export type Tiers = [backpacker: number, comfortable: number, luxury: number];

export type Highlight = {
  name: string;
  days: number;
  blurb: string;
  lat: number;
  lng: number;
  aliases?: string[];
  /** Override when a city is notably pricier/cheaper than the country average. */
  dailyUsd?: Tiers;
  busy?: number[];
};

export type Country = {
  id: string;
  name: string;
  iso2: string;
  code: string;
  currency: string;
  lat: number;
  lng: number;
  days: { min: number; ideal: number; max: number };
  dailyUsd: Tiers;
  busy: number[];
  aliases?: string[];
  /** Where most travellers arrive (a highlight name); the route starts here unless coming from another stop. */
  gateway?: string;
  /** Month-specific heads-ups shown when someone picks that month. */
  notes?: Partial<Record<number, string>>;
  highlights: Highlight[];
};

const c = (x: Country) => x;

export const COUNTRIES: Country[] = [
  // ─────────────── Europe ───────────────
  c({ id: "switzerland", gateway: "Zurich", name: "Switzerland", iso2: "CH", code: "756", currency: "CHF", lat: 46.8, lng: 8.2,
    days: { min: 4, ideal: 6, max: 10 }, dailyUsd: [110, 250, 550], busy: [6, 7], aliases: ["swiss", "suisse", "schweiz"],
    notes: { 3: "Between seasons: some mountain lifts and passes still closed", 10: "Grey 'off-season': many mountain lifts closed for maintenance", 11: "Christmas markets & ski season start; book ahead" },
    highlights: [
      { name: "Interlaken", days: 2, blurb: "Jungfrau region, lakes & paragliding", lat: 46.686, lng: 7.863 },
      { name: "Lucerne", days: 1, blurb: "Chapel Bridge, Mt Pilatus & Rigi", lat: 47.05, lng: 8.309, aliases: ["luzern"] },
      { name: "Zermatt", days: 2, blurb: "Matterhorn views & hiking", lat: 46.02, lng: 7.749 },
      { name: "Zurich", days: 1, blurb: "Old town, lake & great food", lat: 47.377, lng: 8.54, aliases: ["zürich"] },
      { name: "Lauterbrunnen", days: 1, blurb: "72 waterfalls valley", lat: 46.593, lng: 7.909 },
      { name: "Geneva", days: 1, blurb: "Lake Geneva & Jet d'Eau", lat: 46.204, lng: 6.143, aliases: ["genève", "geneve"] },
    ] }),
  c({ id: "france", gateway: "Paris", name: "France", iso2: "FR", code: "250", currency: "EUR", lat: 46.6, lng: 2.4,
    days: { min: 4, ideal: 8, max: 14 }, dailyUsd: [80, 190, 450], busy: [6, 7],
    notes: { 7: "August: many locals on holiday, some Paris restaurants close" },
    highlights: [
      { name: "Paris", days: 3, blurb: "Louvre, Eiffel Tower, cafés & Montmartre", lat: 48.857, lng: 2.352, dailyUsd: [100, 230, 550] },
      { name: "Nice", days: 2, blurb: "Riviera beaches & old town", lat: 43.71, lng: 7.262, aliases: ["french riviera", "côte d'azur"] },
      { name: "Provence", days: 2, blurb: "Lavender fields (late June–July), hill villages", lat: 43.836, lng: 5.04, aliases: ["avignon"] },
      { name: "Lyon", days: 2, blurb: "France's food capital", lat: 45.764, lng: 4.836 },
      { name: "Mont-Saint-Michel", days: 1, blurb: "Island abbey on the tidal flats", lat: 48.636, lng: -1.511 },
      { name: "Chamonix", days: 2, blurb: "Mont Blanc & alpine hikes", lat: 45.924, lng: 6.87 },
    ] }),
  c({ id: "italy", gateway: "Rome", name: "Italy", iso2: "IT", code: "380", currency: "EUR", lat: 42.8, lng: 12.5,
    days: { min: 5, ideal: 10, max: 16 }, dailyUsd: [75, 180, 420], busy: [5, 6, 7], aliases: ["italia"],
    notes: { 7: "August: very hot, Ferragosto (15th) closes many local shops", 10: "November: rainiest month, Venice acqua alta possible" },
    highlights: [
      { name: "Rome", days: 3, blurb: "Colosseum, Vatican & trattorias", lat: 41.903, lng: 12.496, aliases: ["roma"] },
      { name: "Florence", days: 2, blurb: "Renaissance art & Tuscan food", lat: 43.77, lng: 11.256, aliases: ["firenze"] },
      { name: "Venice", days: 2, blurb: "Canals, islands & cicchetti", lat: 45.441, lng: 12.316, aliases: ["venezia"], dailyUsd: [95, 220, 520] },
      { name: "Amalfi Coast", days: 3, blurb: "Cliffside towns & boat days", lat: 40.634, lng: 14.602, aliases: ["positano", "amalfi"], dailyUsd: [100, 240, 600] },
      { name: "Cinque Terre", days: 2, blurb: "Five colourful seaside villages", lat: 44.128, lng: 9.71 },
      { name: "Lake Como", days: 2, blurb: "Lakeside villas & ferries", lat: 45.987, lng: 9.257, aliases: ["como", "bellagio"] },
      { name: "Milan", days: 1, blurb: "Duomo, Last Supper & fashion", lat: 45.464, lng: 9.19, aliases: ["milano"] },
      { name: "Dolomites", days: 3, blurb: "Dramatic peaks & hiking", lat: 46.41, lng: 11.84 },
    ] }),
  c({ id: "spain", gateway: "Barcelona", name: "Spain", iso2: "ES", code: "724", currency: "EUR", lat: 40.2, lng: -3.7, aliases: ["españa", "espana"],
    days: { min: 4, ideal: 9, max: 14 }, dailyUsd: [60, 150, 350], busy: [6, 7],
    notes: { 6: "July: inland cities like Seville often top 40°C", 7: "August: very hot inland; coast is packed" },
    highlights: [
      { name: "Barcelona", days: 3, blurb: "Gaudí, beaches & tapas", lat: 41.385, lng: 2.173 },
      { name: "Madrid", days: 2, blurb: "Prado, Retiro & late dinners", lat: 40.417, lng: -3.704 },
      { name: "Seville", days: 2, blurb: "Alcázar, flamenco & orange trees", lat: 37.389, lng: -5.984, aliases: ["sevilla"] },
      { name: "Granada", days: 2, blurb: "The Alhambra", lat: 37.177, lng: -3.599 },
      { name: "Mallorca", days: 3, blurb: "Coves, mountains & beaches", lat: 39.57, lng: 2.65, aliases: ["majorca", "palma"] },
      { name: "San Sebastián", days: 2, blurb: "Pintxos & La Concha beach", lat: 43.318, lng: -1.981, aliases: ["san sebastian", "donostia"] },
    ] }),
  c({ id: "portugal", gateway: "Lisbon", name: "Portugal", iso2: "PT", code: "620", currency: "EUR", lat: 39.6, lng: -8.0,
    days: { min: 4, ideal: 7, max: 12 }, dailyUsd: [55, 130, 300], busy: [6, 7],
    highlights: [
      { name: "Lisbon", days: 3, blurb: "Tiles, trams, viewpoints & pastéis", lat: 38.722, lng: -9.139, aliases: ["lisboa"] },
      { name: "Porto", days: 2, blurb: "Port cellars & riverside Ribeira", lat: 41.158, lng: -8.629, aliases: ["oporto"] },
      { name: "Sintra", days: 1, blurb: "Fairytale palaces", lat: 38.8, lng: -9.381 },
      { name: "Algarve", days: 3, blurb: "Golden cliffs & sea caves", lat: 37.089, lng: -8.25, aliases: ["lagos", "faro"] },
    ] }),
  c({ id: "germany", gateway: "Berlin", name: "Germany", iso2: "DE", code: "276", currency: "EUR", lat: 51.2, lng: 10.4, aliases: ["deutschland"],
    days: { min: 4, ideal: 8, max: 14 }, dailyUsd: [70, 160, 380], busy: [6, 7, 11],
    notes: { 11: "Christmas markets: magical but crowded", 8: "Late Sep: Oktoberfest makes Munich very busy & pricey" },
    highlights: [
      { name: "Berlin", days: 3, blurb: "History, art & nightlife", lat: 52.52, lng: 13.405 },
      { name: "Munich", days: 2, blurb: "Beer gardens & Bavarian culture", lat: 48.135, lng: 11.582, aliases: ["münchen", "munchen"] },
      { name: "Neuschwanstein", days: 1, blurb: "The fairytale castle", lat: 47.558, lng: 10.75, aliases: ["fussen", "füssen"] },
      { name: "Hamburg", days: 2, blurb: "Harbour, canals & music", lat: 53.551, lng: 9.994 },
      { name: "Black Forest", days: 2, blurb: "Forests, cuckoo clocks & cake", lat: 48.0, lng: 8.2 },
    ] }),
  c({ id: "austria", gateway: "Vienna", name: "Austria", iso2: "AT", code: "040", currency: "EUR", lat: 47.5, lng: 14.6, aliases: ["österreich"],
    days: { min: 3, ideal: 6, max: 10 }, dailyUsd: [75, 170, 400], busy: [6, 7, 11],
    highlights: [
      { name: "Vienna", days: 3, blurb: "Palaces, coffee houses & concerts", lat: 48.208, lng: 16.373, aliases: ["wien"] },
      { name: "Salzburg", days: 2, blurb: "Mozart's old town & Alps", lat: 47.81, lng: 13.055 },
      { name: "Hallstatt", days: 1, blurb: "Lakeside postcard village", lat: 47.562, lng: 13.649 },
      { name: "Innsbruck", days: 2, blurb: "Alpine city, skiing & hikes", lat: 47.269, lng: 11.404 },
    ] }),
  c({ id: "netherlands", gateway: "Amsterdam", name: "Netherlands", iso2: "NL", code: "528", currency: "EUR", lat: 52.1, lng: 5.3, aliases: ["holland"],
    days: { min: 2, ideal: 4, max: 7 }, dailyUsd: [85, 190, 430], busy: [3, 6, 7],
    notes: { 3: "April: tulip season (Keukenhof) — busy but beautiful" },
    highlights: [
      { name: "Amsterdam", days: 3, blurb: "Canals, museums & bikes", lat: 52.368, lng: 4.904, dailyUsd: [100, 220, 500] },
      { name: "Rotterdam", days: 1, blurb: "Bold architecture & food halls", lat: 51.924, lng: 4.478 },
      { name: "Utrecht", days: 1, blurb: "Canal wharves & cafés", lat: 52.091, lng: 5.121 },
    ] }),
  c({ id: "belgium", gateway: "Brussels", name: "Belgium", iso2: "BE", code: "056", currency: "EUR", lat: 50.6, lng: 4.6,
    days: { min: 2, ideal: 4, max: 6 }, dailyUsd: [75, 170, 380], busy: [6, 7],
    highlights: [
      { name: "Brussels", days: 1, blurb: "Grand-Place, waffles & comics", lat: 50.85, lng: 4.352 },
      { name: "Bruges", days: 2, blurb: "Medieval canals & chocolate", lat: 51.209, lng: 3.224, aliases: ["brugge"] },
      { name: "Ghent", days: 1, blurb: "Castle, canals & student buzz", lat: 51.054, lng: 3.717 },
    ] }),
  c({ id: "uk", gateway: "London", name: "United Kingdom", iso2: "GB", code: "826", currency: "GBP", lat: 54.0, lng: -2.5,
    aliases: ["uk", "england", "britain", "great britain", "scotland"],
    days: { min: 4, ideal: 8, max: 14 }, dailyUsd: [90, 210, 500], busy: [6, 7],
    highlights: [
      { name: "London", days: 4, blurb: "Museums, markets & royal sights", lat: 51.507, lng: -0.128, dailyUsd: [110, 250, 600] },
      { name: "Edinburgh", days: 2, blurb: "Castle, closes & the Royal Mile", lat: 55.953, lng: -3.188, busy: [7] },
      { name: "Scottish Highlands", days: 3, blurb: "Lochs, glens & Isle of Skye", lat: 57.12, lng: -4.71, aliases: ["highlands", "skye"] },
      { name: "Bath", days: 1, blurb: "Roman baths & Georgian streets", lat: 51.381, lng: -2.359 },
      { name: "Cotswolds", days: 2, blurb: "Honey-stone villages", lat: 51.83, lng: -1.8 },
    ] }),
  c({ id: "ireland", gateway: "Dublin", name: "Ireland", iso2: "IE", code: "372", currency: "EUR", lat: 53.4, lng: -8.0,
    days: { min: 3, ideal: 7, max: 10 }, dailyUsd: [85, 200, 450], busy: [6, 7],
    highlights: [
      { name: "Dublin", days: 2, blurb: "Pubs, Trinity College & music", lat: 53.35, lng: -6.26 },
      { name: "Galway", days: 2, blurb: "Live music & Cliffs of Moher trips", lat: 53.271, lng: -9.049 },
      { name: "Ring of Kerry", days: 2, blurb: "Coastal scenic drive", lat: 51.95, lng: -9.9, aliases: ["kerry", "killarney"] },
    ] }),
  c({ id: "greece", gateway: "Athens", name: "Greece", iso2: "GR", code: "300", currency: "EUR", lat: 39.1, lng: 22.9, aliases: ["hellas"],
    days: { min: 4, ideal: 8, max: 14 }, dailyUsd: [55, 140, 350], busy: [6, 7],
    notes: { 10: "Many island hotels & ferries shut for winter (Nov–Mar)", 0: "Islands very quiet; many places closed", 1: "Islands very quiet; many places closed" },
    highlights: [
      { name: "Athens", days: 2, blurb: "Acropolis & lively tavernas", lat: 37.984, lng: 23.728 },
      { name: "Santorini", days: 2, blurb: "Caldera sunsets", lat: 36.393, lng: 25.461, dailyUsd: [90, 230, 550] },
      { name: "Mykonos", days: 2, blurb: "Beaches & nightlife", lat: 37.446, lng: 25.329, dailyUsd: [100, 250, 600] },
      { name: "Crete", days: 3, blurb: "Gorges, beaches & Minoan ruins", lat: 35.24, lng: 24.81 },
      { name: "Naxos", days: 2, blurb: "Relaxed island, great food", lat: 37.105, lng: 25.376 },
    ] }),
  c({ id: "croatia", gateway: "Dubrovnik", name: "Croatia", iso2: "HR", code: "191", currency: "EUR", lat: 45.1, lng: 15.2, aliases: ["hrvatska"],
    days: { min: 4, ideal: 7, max: 12 }, dailyUsd: [60, 140, 330], busy: [6, 7],
    highlights: [
      { name: "Dubrovnik", days: 2, blurb: "Old-town walls by the sea", lat: 42.65, lng: 18.094, dailyUsd: [80, 180, 420] },
      { name: "Split", days: 2, blurb: "Diocletian's Palace & island hops", lat: 43.508, lng: 16.44 },
      { name: "Plitvice Lakes", days: 1, blurb: "Turquoise lakes & waterfalls", lat: 44.865, lng: 15.582, aliases: ["plitvice"] },
      { name: "Hvar", days: 2, blurb: "Lavender, beaches & beach clubs", lat: 43.172, lng: 16.443 },
    ] }),
  c({ id: "czechia", gateway: "Prague", name: "Czechia", iso2: "CZ", code: "203", currency: "CZK", lat: 49.8, lng: 15.5, aliases: ["czech republic"],
    days: { min: 2, ideal: 4, max: 7 }, dailyUsd: [50, 110, 280], busy: [6, 7, 11],
    highlights: [
      { name: "Prague", days: 3, blurb: "Castle, bridges & beer halls", lat: 50.075, lng: 14.437, aliases: ["praha"] },
      { name: "Český Krumlov", days: 1, blurb: "Storybook riverside town", lat: 48.811, lng: 14.315, aliases: ["cesky krumlov"] },
    ] }),
  c({ id: "hungary", name: "Hungary", iso2: "HU", code: "348", currency: "HUF", lat: 47.2, lng: 19.5,
    days: { min: 2, ideal: 4, max: 6 }, dailyUsd: [45, 100, 260], busy: [6, 7],
    highlights: [{ name: "Budapest", days: 3, blurb: "Thermal baths, ruin bars & Danube views", lat: 47.498, lng: 19.04 }] }),
  c({ id: "poland", name: "Poland", iso2: "PL", code: "616", currency: "PLN", lat: 52.0, lng: 19.1, aliases: ["polska"],
    days: { min: 3, ideal: 6, max: 10 }, dailyUsd: [40, 95, 230], busy: [6, 7],
    highlights: [
      { name: "Kraków", days: 3, blurb: "Old town, Wawel & day trips", lat: 50.065, lng: 19.945, aliases: ["krakow", "cracow"] },
      { name: "Warsaw", days: 2, blurb: "Rebuilt old town & museums", lat: 52.23, lng: 21.012, aliases: ["warszawa"] },
      { name: "Gdańsk", days: 2, blurb: "Hanseatic port on the Baltic", lat: 54.352, lng: 18.646, aliases: ["gdansk"] },
    ] }),
  c({ id: "norway", gateway: "Oslo", name: "Norway", iso2: "NO", code: "578", currency: "NOK", lat: 61.0, lng: 8.5, aliases: ["norge"],
    days: { min: 4, ideal: 8, max: 14 }, dailyUsd: [110, 240, 520], busy: [6, 7],
    notes: { 0: "Polar nights in the north: great for northern lights, short days", 11: "Polar nights in the north: great for northern lights, short days" },
    highlights: [
      { name: "Bergen", days: 2, blurb: "Gateway to the fjords", lat: 60.391, lng: 5.322 },
      { name: "Oslo", days: 2, blurb: "Museums, opera house & fjord", lat: 59.914, lng: 10.752 },
      { name: "Tromsø", days: 3, blurb: "Northern lights (Sep–Mar) & midnight sun", lat: 69.649, lng: 18.955, aliases: ["tromso"] },
      { name: "Lofoten", days: 3, blurb: "Dramatic islands & fishing villages", lat: 68.2, lng: 13.9 },
      { name: "Geirangerfjord", days: 1, blurb: "Iconic fjord & waterfalls", lat: 62.1, lng: 7.09, aliases: ["geiranger"] },
    ] }),
  c({ id: "sweden", gateway: "Stockholm", name: "Sweden", iso2: "SE", code: "752", currency: "SEK", lat: 62.0, lng: 15.0, aliases: ["sverige"],
    days: { min: 3, ideal: 6, max: 10 }, dailyUsd: [85, 190, 420], busy: [6, 7],
    highlights: [
      { name: "Stockholm", days: 3, blurb: "Islands, Gamla Stan & design", lat: 59.329, lng: 18.069 },
      { name: "Gothenburg", days: 2, blurb: "Archipelago & seafood", lat: 57.709, lng: 11.975, aliases: ["göteborg"] },
      { name: "Swedish Lapland", days: 3, blurb: "Ice hotel, huskies & auroras", lat: 67.856, lng: 20.225, aliases: ["kiruna", "abisko"] },
    ] }),
  c({ id: "denmark", name: "Denmark", iso2: "DK", code: "208", currency: "DKK", lat: 56.0, lng: 10.0, aliases: ["danmark"],
    days: { min: 2, ideal: 4, max: 7 }, dailyUsd: [95, 210, 460], busy: [6, 7],
    highlights: [{ name: "Copenhagen", days: 3, blurb: "Nyhavn, bikes & New Nordic food", lat: 55.676, lng: 12.568, aliases: ["københavn"] }] }),
  c({ id: "iceland", gateway: "Reykjavík", name: "Iceland", iso2: "IS", code: "352", currency: "ISK", lat: 64.9, lng: -18.6,
    days: { min: 4, ideal: 8, max: 12 }, dailyUsd: [120, 260, 550], busy: [6, 7],
    notes: { 11: "~4 hours of daylight; great for northern lights, some roads closed", 0: "~5 hours of daylight; some highland roads closed" },
    highlights: [
      { name: "Reykjavík", days: 2, blurb: "Colourful capital & lagoons", lat: 64.147, lng: -21.942, aliases: ["reykjavik"] },
      { name: "Golden Circle", days: 1, blurb: "Geysers, waterfalls & rift valley", lat: 64.255, lng: -20.52 },
      { name: "South Coast", days: 2, blurb: "Black beaches & glaciers", lat: 63.53, lng: -19.51, aliases: ["vik"] },
      { name: "Snæfellsnes", days: 1, blurb: "Iceland in miniature", lat: 64.88, lng: -23.4, aliases: ["snaefellsnes"] },
    ] }),
  c({ id: "finland", gateway: "Helsinki", name: "Finland", iso2: "FI", code: "246", currency: "EUR", lat: 64.0, lng: 26.0, aliases: ["suomi"],
    days: { min: 3, ideal: 6, max: 9 }, dailyUsd: [85, 180, 400], busy: [6, 11],
    highlights: [
      { name: "Helsinki", days: 2, blurb: "Design, saunas & sea fortress", lat: 60.17, lng: 24.938 },
      { name: "Rovaniemi", days: 3, blurb: "Lapland, Santa & northern lights", lat: 66.503, lng: 25.729, aliases: ["lapland"] },
    ] }),
  c({ id: "turkey", gateway: "Istanbul", name: "Türkiye", iso2: "TR", code: "792", currency: "TRY", lat: 39.0, lng: 35.2, aliases: ["turkey", "turkiye"],
    days: { min: 4, ideal: 9, max: 14 }, dailyUsd: [40, 100, 280], busy: [6, 7],
    highlights: [
      { name: "Istanbul", days: 3, blurb: "Bazaars, mosques & the Bosphorus", lat: 41.008, lng: 28.978 },
      { name: "Cappadocia", days: 2, blurb: "Balloons over fairy chimneys", lat: 38.643, lng: 34.828, aliases: ["goreme", "göreme"] },
      { name: "Antalya", days: 2, blurb: "Turquoise coast & old town", lat: 36.897, lng: 30.713 },
      { name: "Pamukkale", days: 1, blurb: "White travertine terraces", lat: 37.92, lng: 29.12 },
    ] }),

  // ─────────────── Africa & Middle East ───────────────
  c({ id: "morocco", gateway: "Marrakech", name: "Morocco", iso2: "MA", code: "504", currency: "MAD", lat: 31.8, lng: -7.1, aliases: ["maroc"],
    days: { min: 4, ideal: 8, max: 12 }, dailyUsd: [35, 90, 260], busy: [2, 3, 9, 10],
    notes: { 6: "Very hot inland (Marrakech often 40°C+)", 7: "Very hot inland (Marrakech often 40°C+)" },
    highlights: [
      { name: "Marrakech", days: 3, blurb: "Souks, riads & Jemaa el-Fnaa", lat: 31.63, lng: -7.99, aliases: ["marrakesh"] },
      { name: "Fes", days: 2, blurb: "Medieval medina & tanneries", lat: 34.033, lng: -5.0, aliases: ["fez"] },
      { name: "Sahara (Merzouga)", days: 2, blurb: "Camel trek & desert camp", lat: 31.1, lng: -4.01, aliases: ["merzouga", "sahara"] },
      { name: "Chefchaouen", days: 1, blurb: "The blue town", lat: 35.17, lng: -5.27 },
    ] }),
  c({ id: "egypt", gateway: "Cairo & Giza", name: "Egypt", iso2: "EG", code: "818", currency: "EGP", lat: 26.8, lng: 30.8,
    days: { min: 5, ideal: 9, max: 14 }, dailyUsd: [35, 90, 250], busy: [11, 0, 1],
    notes: { 5: "Scorching heat in Luxor/Aswan (40°C+)", 6: "Scorching heat in Luxor/Aswan (40°C+)", 7: "Scorching heat in Luxor/Aswan (40°C+)" },
    highlights: [
      { name: "Cairo & Giza", days: 3, blurb: "Pyramids & the Egyptian Museum", lat: 30.044, lng: 31.236, aliases: ["cairo", "giza"] },
      { name: "Luxor", days: 2, blurb: "Valley of the Kings & Karnak", lat: 25.687, lng: 32.64 },
      { name: "Aswan", days: 2, blurb: "Nile felucca & Abu Simbel", lat: 24.089, lng: 32.9 },
      { name: "Red Sea (Hurghada)", days: 3, blurb: "Snorkelling & diving", lat: 27.257, lng: 33.812, aliases: ["hurghada", "sharm el sheikh"] },
    ] }),
  c({ id: "uae", gateway: "Dubai", name: "United Arab Emirates", iso2: "AE", code: "784", currency: "AED", lat: 24.0, lng: 54.0, aliases: ["uae", "emirates"],
    days: { min: 3, ideal: 5, max: 7 }, dailyUsd: [80, 200, 550], busy: [11, 0, 1],
    notes: { 5: "Extreme heat (40°C+): plan indoor activities", 6: "Extreme heat (40°C+): plan indoor activities", 7: "Extreme heat (40°C+): plan indoor activities" },
    highlights: [
      { name: "Dubai", days: 4, blurb: "Skyline, souks & desert safari", lat: 25.205, lng: 55.271 },
      { name: "Abu Dhabi", days: 1, blurb: "Grand Mosque & Louvre Abu Dhabi", lat: 24.454, lng: 54.377 },
    ] }),
  c({ id: "south-africa", gateway: "Cape Town", name: "South Africa", iso2: "ZA", code: "710", currency: "ZAR", lat: -30.6, lng: 22.9,
    days: { min: 7, ideal: 12, max: 18 }, dailyUsd: [45, 110, 300], busy: [11, 0],
    highlights: [
      { name: "Cape Town", days: 4, blurb: "Table Mountain, beaches & winelands", lat: -33.925, lng: 18.424 },
      { name: "Kruger National Park", days: 3, blurb: "Big Five safari", lat: -24.0, lng: 31.5, aliases: ["kruger"] },
      { name: "Garden Route", days: 3, blurb: "Coastal road trip", lat: -34.0, lng: 22.5 },
    ] }),
  c({ id: "kenya", gateway: "Nairobi", name: "Kenya", iso2: "KE", code: "404", currency: "KES", lat: 0.0, lng: 37.9,
    days: { min: 5, ideal: 9, max: 14 }, dailyUsd: [60, 160, 450], busy: [6, 7, 8],
    notes: { 3: "Long rains: some safari camps close", 4: "Long rains: some safari camps close" },
    highlights: [
      { name: "Maasai Mara", days: 3, blurb: "Great Migration (Jul–Oct)", lat: -1.5, lng: 35.15, aliases: ["masai mara"] },
      { name: "Nairobi", days: 1, blurb: "Giraffe centre & national park", lat: -1.286, lng: 36.817 },
      { name: "Diani Beach", days: 3, blurb: "White sand Indian Ocean beach", lat: -4.28, lng: 39.59, aliases: ["diani"] },
    ] }),

  // ─────────────── Asia ───────────────
  c({ id: "india", gateway: "Delhi", name: "India", iso2: "IN", code: "356", currency: "INR", lat: 22.0, lng: 79.0, aliases: ["bharat"],
    days: { min: 6, ideal: 12, max: 21 }, dailyUsd: [25, 70, 220], busy: [11, 0],
    notes: { 4: "Very hot in the north (40°C+)", 5: "Pre-monsoon heat; monsoon starts in the south", 6: "Monsoon: heavy rain in most regions", 7: "Monsoon: heavy rain in most regions" },
    highlights: [
      { name: "Delhi", days: 2, blurb: "Old Delhi bazaars & Mughal monuments", lat: 28.614, lng: 77.209, aliases: ["new delhi"] },
      { name: "Agra", days: 1, blurb: "Taj Mahal at sunrise", lat: 27.175, lng: 78.042 },
      { name: "Jaipur", days: 2, blurb: "Pink City forts & palaces", lat: 26.912, lng: 75.787 },
      { name: "Udaipur", days: 2, blurb: "City of lakes", lat: 24.585, lng: 73.712 },
      { name: "Goa", days: 3, blurb: "Beaches & Portuguese heritage", lat: 15.3, lng: 74.12 },
      { name: "Kerala", days: 3, blurb: "Backwaters & spice hills", lat: 9.5, lng: 76.34, aliases: ["alleppey", "munnar", "kochi"] },
      { name: "Varanasi", days: 2, blurb: "Ghats on the Ganges", lat: 25.318, lng: 82.974 },
    ] }),
  c({ id: "thailand", gateway: "Bangkok", name: "Thailand", iso2: "TH", code: "764", currency: "THB", lat: 15.9, lng: 100.9,
    days: { min: 5, ideal: 10, max: 18 }, dailyUsd: [30, 80, 250], busy: [11, 0],
    highlights: [
      { name: "Bangkok", days: 3, blurb: "Temples, street food & rooftop bars", lat: 13.756, lng: 100.502 },
      { name: "Chiang Mai", days: 3, blurb: "Old city temples & mountains", lat: 18.788, lng: 98.985 },
      { name: "Phuket", days: 3, blurb: "Beaches & island trips", lat: 7.88, lng: 98.39 },
      { name: "Krabi", days: 3, blurb: "Limestone cliffs & Railay", lat: 8.086, lng: 98.906, aliases: ["railay", "ao nang"] },
      { name: "Koh Samui", days: 3, blurb: "Palm-lined Gulf island", lat: 9.512, lng: 100.014, aliases: ["samui"] },
    ] }),
  c({ id: "vietnam", gateway: "Hanoi", name: "Vietnam", iso2: "VN", code: "704", currency: "VND", lat: 16.0, lng: 107.8, aliases: ["viet nam"],
    days: { min: 6, ideal: 12, max: 18 }, dailyUsd: [25, 65, 200], busy: [0, 1],
    highlights: [
      { name: "Hanoi", days: 2, blurb: "Old Quarter & street food", lat: 21.028, lng: 105.854 },
      { name: "Ha Long Bay", days: 2, blurb: "Overnight cruise among karsts", lat: 20.91, lng: 107.18, aliases: ["halong"] },
      { name: "Hoi An", days: 3, blurb: "Lantern-lit old town & tailors", lat: 15.88, lng: 108.335 },
      { name: "Ho Chi Minh City", days: 2, blurb: "Buzzing Saigon & Mekong trips", lat: 10.823, lng: 106.63, aliases: ["saigon", "hcmc"] },
      { name: "Sapa", days: 2, blurb: "Rice terraces & trekking", lat: 22.336, lng: 103.844 },
    ] }),
  c({ id: "indonesia", gateway: "Bali", name: "Indonesia", iso2: "ID", code: "360", currency: "IDR", lat: -2.5, lng: 118.0,
    days: { min: 5, ideal: 10, max: 16 }, dailyUsd: [30, 80, 260], busy: [6, 7],
    highlights: [
      { name: "Bali", days: 5, blurb: "Rice terraces, temples & surf", lat: -8.409, lng: 115.189, aliases: ["ubud", "seminyak", "canggu"] },
      { name: "Nusa Penida", days: 2, blurb: "Cliffs & manta rays", lat: -8.727, lng: 115.544 },
      { name: "Gili Islands", days: 2, blurb: "Car-free islands & turtles", lat: -8.35, lng: 116.04, aliases: ["gili trawangan", "gili t"] },
      { name: "Yogyakarta", days: 2, blurb: "Borobudur & Prambanan temples", lat: -7.797, lng: 110.37, aliases: ["jogja", "borobudur"] },
      { name: "Komodo", days: 2, blurb: "Dragons & pink beach", lat: -8.55, lng: 119.49, aliases: ["labuan bajo"] },
    ] }),
  c({ id: "japan", gateway: "Tokyo", name: "Japan", iso2: "JP", code: "392", currency: "JPY", lat: 36.2, lng: 138.3, aliases: ["nippon"],
    days: { min: 6, ideal: 12, max: 18 }, dailyUsd: [70, 170, 420], busy: [3, 4, 10],
    notes: { 3: "Cherry blossom season: book months ahead", 6: "Hot & humid; typhoons possible", 7: "Hot & humid; typhoons possible" },
    highlights: [
      { name: "Tokyo", days: 4, blurb: "Neon, food & neighbourhoods", lat: 35.676, lng: 139.65 },
      { name: "Kyoto", days: 3, blurb: "Temples, geisha district & gardens", lat: 35.012, lng: 135.768 },
      { name: "Osaka", days: 2, blurb: "Street food capital", lat: 34.694, lng: 135.502 },
      { name: "Hakone", days: 1, blurb: "Onsen & Mt Fuji views", lat: 35.232, lng: 139.107, aliases: ["fuji", "mt fuji"] },
      { name: "Nara", days: 1, blurb: "Deer park & giant Buddha", lat: 34.685, lng: 135.805 },
      { name: "Hiroshima", days: 1, blurb: "Peace Park & Miyajima", lat: 34.385, lng: 132.455, aliases: ["miyajima"] },
    ] }),
  c({ id: "south-korea", gateway: "Seoul", name: "South Korea", iso2: "KR", code: "410", currency: "KRW", lat: 36.5, lng: 127.9, aliases: ["korea"],
    days: { min: 4, ideal: 8, max: 12 }, dailyUsd: [60, 140, 350], busy: [3, 9],
    highlights: [
      { name: "Seoul", days: 4, blurb: "Palaces, markets & K-culture", lat: 37.567, lng: 126.978 },
      { name: "Busan", days: 2, blurb: "Beaches & seafood", lat: 35.18, lng: 129.076 },
      { name: "Jeju", days: 3, blurb: "Volcanic island & hikes", lat: 33.499, lng: 126.531 },
    ] }),
  c({ id: "singapore", name: "Singapore", iso2: "SG", code: "702", currency: "SGD", lat: 1.352, lng: 103.82,
    days: { min: 2, ideal: 4, max: 5 }, dailyUsd: [70, 170, 450], busy: [5, 6, 11],
    highlights: [{ name: "Singapore", days: 4, blurb: "Hawker food, gardens & skyline", lat: 1.29, lng: 103.85 }] }),
  c({ id: "sri-lanka", name: "Sri Lanka", iso2: "LK", code: "144", currency: "LKR", lat: 7.9, lng: 80.8,
    days: { min: 6, ideal: 10, max: 16 }, dailyUsd: [30, 75, 220], busy: [11, 0, 1],
    highlights: [
      { name: "Sigiriya", days: 2, blurb: "Lion Rock & ancient cities", lat: 7.957, lng: 80.76 },
      { name: "Kandy", days: 2, blurb: "Temple of the Tooth", lat: 7.291, lng: 80.634 },
      { name: "Ella", days: 2, blurb: "Tea hills & the famous train", lat: 6.867, lng: 81.046 },
      { name: "Galle", days: 2, blurb: "Dutch fort & south-coast beaches", lat: 6.033, lng: 80.217, aliases: ["mirissa"] },
    ] }),
  c({ id: "maldives", name: "Maldives", iso2: "MV", code: "462", currency: "USD", lat: 3.2, lng: 73.2,
    days: { min: 4, ideal: 6, max: 10 }, dailyUsd: [120, 300, 800], busy: [11, 0, 1, 2],
    highlights: [{ name: "Maldives", days: 6, blurb: "Overwater villas & reefs", lat: 4.175, lng: 73.509, aliases: ["male"] }] }),
  c({ id: "nepal", gateway: "Kathmandu", name: "Nepal", iso2: "NP", code: "524", currency: "NPR", lat: 28.4, lng: 84.1,
    days: { min: 6, ideal: 12, max: 21 }, dailyUsd: [25, 55, 180], busy: [9, 10, 2, 3],
    notes: { 5: "Monsoon: mountain views hidden, trails muddy", 6: "Monsoon: mountain views hidden, trails muddy", 7: "Monsoon: mountain views hidden, trails muddy" },
    highlights: [
      { name: "Kathmandu", days: 3, blurb: "Temples & Durbar squares", lat: 27.717, lng: 85.324 },
      { name: "Pokhara", days: 3, blurb: "Lakeside & Annapurna views", lat: 28.209, lng: 83.986 },
      { name: "Chitwan", days: 2, blurb: "Rhinos & jungle safari", lat: 27.53, lng: 84.35 },
    ] }),

  // ─────────────── Americas & Oceania ───────────────
  c({ id: "usa", gateway: "New York City", name: "United States", iso2: "US", code: "840", currency: "USD", lat: 39.8, lng: -98.6, aliases: ["usa", "us", "america", "united states of america"],
    days: { min: 5, ideal: 10, max: 21 }, dailyUsd: [100, 230, 550], busy: [5, 6, 7],
    highlights: [
      { name: "New York City", days: 4, blurb: "Museums, parks & neighbourhoods", lat: 40.713, lng: -74.006, aliases: ["new york", "nyc", "manhattan"], dailyUsd: [140, 300, 700] },
      { name: "San Francisco", days: 3, blurb: "Golden Gate & food scene", lat: 37.775, lng: -122.419 },
      { name: "Los Angeles", days: 3, blurb: "Beaches, Hollywood & tacos", lat: 34.052, lng: -118.244, aliases: ["la"] },
      { name: "Grand Canyon", days: 2, blurb: "Rim viewpoints & hikes", lat: 36.107, lng: -112.113 },
      { name: "Yosemite", days: 2, blurb: "Granite cliffs & waterfalls", lat: 37.865, lng: -119.538 },
      { name: "Hawaii", days: 5, blurb: "Volcanoes, surf & beaches", lat: 20.8, lng: -156.33, aliases: ["maui", "honolulu", "oahu"] },
      { name: "Miami", days: 3, blurb: "Art Deco & beaches", lat: 25.762, lng: -80.192 },
    ] }),
  c({ id: "canada", gateway: "Toronto", name: "Canada", iso2: "CA", code: "124", currency: "CAD", lat: 56.1, lng: -106.3,
    days: { min: 5, ideal: 10, max: 18 }, dailyUsd: [85, 190, 420], busy: [6, 7],
    highlights: [
      { name: "Banff", days: 3, blurb: "Turquoise lakes & Rockies", lat: 51.178, lng: -115.571, aliases: ["lake louise", "jasper"] },
      { name: "Vancouver", days: 3, blurb: "Mountains meet the sea", lat: 49.283, lng: -123.121 },
      { name: "Toronto", days: 2, blurb: "City & Niagara Falls trips", lat: 43.653, lng: -79.383, aliases: ["niagara"] },
      { name: "Montreal", days: 2, blurb: "French flair & bagels", lat: 45.502, lng: -73.567, aliases: ["montréal", "quebec"] },
    ] }),
  c({ id: "mexico", gateway: "Mexico City", name: "Mexico", iso2: "MX", code: "484", currency: "MXN", lat: 23.6, lng: -102.5, aliases: ["méxico"],
    days: { min: 5, ideal: 10, max: 16 }, dailyUsd: [40, 100, 280], busy: [11, 2, 3],
    notes: { 8: "Peak hurricane season on the Caribbean coast", 9: "Hurricane season on the Caribbean coast" },
    highlights: [
      { name: "Mexico City", days: 3, blurb: "Museums, markets & tacos", lat: 19.433, lng: -99.133, aliases: ["cdmx"] },
      { name: "Oaxaca", days: 3, blurb: "Mole, mezcal & ruins", lat: 17.073, lng: -96.726 },
      { name: "Tulum", days: 3, blurb: "Cenotes & beach ruins", lat: 20.211, lng: -87.465, aliases: ["cancun", "playa del carmen", "yucatan"] },
      { name: "San Miguel de Allende", days: 2, blurb: "Colonial charm", lat: 20.914, lng: -100.744 },
    ] }),
  c({ id: "peru", gateway: "Lima", name: "Peru", iso2: "PE", code: "604", currency: "PEN", lat: -9.2, lng: -75.0, aliases: ["perú"],
    days: { min: 6, ideal: 10, max: 16 }, dailyUsd: [35, 90, 250], busy: [5, 6, 7],
    notes: { 1: "Inca Trail closed in February; heavy rain in the Andes", 0: "Rainy season in the Andes", 2: "Rainy season in the Andes" },
    highlights: [
      { name: "Cusco", days: 3, blurb: "Inca capital & Sacred Valley", lat: -13.532, lng: -71.967, aliases: ["cuzco", "sacred valley"] },
      { name: "Machu Picchu", days: 1, blurb: "The lost Inca citadel", lat: -13.163, lng: -72.545 },
      { name: "Lima", days: 2, blurb: "World-class food city", lat: -12.046, lng: -77.043 },
      { name: "Lake Titicaca", days: 2, blurb: "Floating reed islands", lat: -15.84, lng: -70.02, aliases: ["puno", "titicaca"] },
    ] }),
  c({ id: "brazil", gateway: "Rio de Janeiro", name: "Brazil", iso2: "BR", code: "076", currency: "BRL", lat: -14.2, lng: -51.9, aliases: ["brasil"],
    days: { min: 6, ideal: 12, max: 18 }, dailyUsd: [45, 110, 300], busy: [11, 0, 1],
    highlights: [
      { name: "Rio de Janeiro", days: 4, blurb: "Beaches, Sugarloaf & samba", lat: -22.907, lng: -43.173, aliases: ["rio"] },
      { name: "Iguazu Falls", days: 2, blurb: "Massive waterfalls", lat: -25.695, lng: -54.437, aliases: ["iguacu", "foz do iguacu"] },
      { name: "Salvador", days: 2, blurb: "Afro-Brazilian culture", lat: -12.977, lng: -38.501 },
    ] }),
  c({ id: "argentina", gateway: "Buenos Aires", name: "Argentina", iso2: "AR", code: "032", currency: "ARS", lat: -38.4, lng: -63.6,
    days: { min: 7, ideal: 12, max: 18 }, dailyUsd: [40, 100, 260], busy: [11, 0, 1],
    highlights: [
      { name: "Buenos Aires", days: 3, blurb: "Tango, steak & cafés", lat: -34.604, lng: -58.382 },
      { name: "Patagonia", days: 4, blurb: "Glaciers & Fitz Roy hikes", lat: -50.34, lng: -72.26, aliases: ["el calafate", "el chalten"] },
      { name: "Mendoza", days: 2, blurb: "Malbec wineries & Andes", lat: -32.889, lng: -68.845 },
    ] }),
  c({ id: "australia", gateway: "Sydney", name: "Australia", iso2: "AU", code: "036", currency: "AUD", lat: -25.3, lng: 133.8, aliases: ["oz"],
    days: { min: 7, ideal: 14, max: 21 }, dailyUsd: [80, 180, 420], busy: [11, 0],
    highlights: [
      { name: "Sydney", days: 3, blurb: "Harbour, beaches & Blue Mountains", lat: -33.869, lng: 151.209 },
      { name: "Melbourne", days: 3, blurb: "Laneways, coffee & Great Ocean Road", lat: -37.814, lng: 144.963 },
      { name: "Cairns", days: 3, blurb: "Great Barrier Reef & rainforest", lat: -16.92, lng: 145.77, aliases: ["great barrier reef"] },
      { name: "Uluru", days: 2, blurb: "Red Centre sunsets", lat: -25.344, lng: 131.036, aliases: ["ayers rock"] },
    ] }),
  c({ id: "new-zealand", gateway: "Auckland", name: "New Zealand", iso2: "NZ", code: "554", currency: "NZD", lat: -41.0, lng: 174.0, aliases: ["nz", "aotearoa"],
    days: { min: 7, ideal: 14, max: 21 }, dailyUsd: [75, 170, 400], busy: [11, 0, 1],
    highlights: [
      { name: "Queenstown", days: 3, blurb: "Adventure capital", lat: -45.031, lng: 168.663 },
      { name: "Milford Sound", days: 1, blurb: "Fiord cruise", lat: -44.641, lng: 167.897 },
      { name: "Rotorua", days: 2, blurb: "Geothermal parks & Māori culture", lat: -38.137, lng: 176.251 },
      { name: "Auckland", days: 2, blurb: "Harbour city & islands", lat: -36.848, lng: 174.763 },
      // Added 2026-11-29 for the NZ region pages. Coordinates: Open-Meteo geocoding (Bay of Islands = Paihia).
      // Suggested days are a first guess, flagged for Aastha to confirm.
      { name: "Wellington", days: 2, blurb: "Capital city, Te Papa & the waterfront", lat: -41.287, lng: 174.776 },
      { name: "Bay of Islands", days: 2, blurb: "Sailing, beaches & Waitangi Treaty Grounds", lat: -35.281, lng: 174.091, aliases: ["paihia", "russell"] },
      { name: "Coromandel", days: 2, blurb: "Beaches & Cathedral Cove", lat: -36.761, lng: 175.496, aliases: ["cathedral cove", "hahei"] },
      { name: "Abel Tasman", days: 2, blurb: "Coastal track & golden beaches", lat: -40.912, lng: 172.97, aliases: ["abel tasman national park"] },
    ] }),
];
