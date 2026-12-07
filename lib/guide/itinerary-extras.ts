/**
 * Hand-written extras for itinerary pages, added after Search Console showed which pages Google tests:
 *  - STOP_NOTES: 2–4 sentences per stop (what to do, where to base yourself), shown under each stop on every
 *    itinerary page of that country. Facts come from the official sources listed with each note; no prices or
 *    opening hours that change often. AASTHA: check these, and add your own experience where you can.
 *  - THINGS_TO_DO: a short "What to do in X" list for a city a page is ranking for.
 *  - PAGE_OVERRIDES: title / description / intro for one specific page.
 *  - FOCUS_STOP: a "<city> in this itinerary" box near the top, for searches that name one city.
 */
import type { ItineraryPlan } from "./itineraries";
import { usd, type Faq } from "./guide-page";

export type Source = { label: string; url: string };
export type StopNote = { text: string; sources: Source[] };

const S = {
  visitLisboa: { label: "Visit Lisboa", url: "https://www.visitlisboa.com/en" },
  unescoBelem: { label: "UNESCO: Jerónimos Monastery and Belém Tower", url: "https://whc.unesco.org/en/list/263" },
  carris: { label: "Carris (Lisbon trams)", url: "https://www.carris.pt/en/" },
  museums: { label: "Museus e Monumentos de Portugal", url: "https://www.museusemonumentos.pt/en/" },
  sintraParks: { label: "Parques de Sintra", url: "https://www.parquesdesintra.pt/en/" },
  unescoSintra: { label: "UNESCO: Cultural Landscape of Sintra", url: "https://whc.unesco.org/en/list/723" },
  sintraTrain: { label: "Lisbon to Sintra by train", url: "https://everyrail.com/trains/lisbon-to-sintra/" },
  algarve: { label: "Visit Algarve", url: "https://www.visitalgarve.pt/en" },
  porto: { label: "Visit Porto", url: "https://visitporto.travel/en-GB" },
  unescoPorto: { label: "UNESCO: Historic Centre of Oporto", url: "https://whc.unesco.org/en/list/755" },
  sagrada: { label: "Sagrada Família", url: "https://sagradafamilia.org/en/" },
  guell: { label: "Park Güell", url: "https://parkguell.barcelona/en" },
  bcn: { label: "Barcelona Turisme", url: "https://www.barcelonaturisme.com/wv3/en/" },
  madrid: { label: "esMADRID", url: "https://www.esmadrid.com/en" },
  unescoMadrid: { label: "UNESCO: Paseo del Prado and Buen Retiro", url: "https://whc.unesco.org/en/list/1618" },
  unescoSeville: { label: "UNESCO: Cathedral, Alcázar and Archivo de Indias in Seville", url: "https://whc.unesco.org/en/list/383" },
  seville: { label: "Visita Sevilla", url: "https://visitasevilla.es/en/" },
  zurich: { label: "Zürich Tourism", url: "https://www.zuerich.com/en" },
  luzern: { label: "Lucerne Tourism", url: "https://www.luzern.com/en/" },
  pilatus: { label: "Mount Pilatus", url: "https://www.pilatus.ch/en/" },
  jungfrau: { label: "Jungfrau Railways", url: "https://www.jungfrau.ch/en-gb/" },
  interlaken: { label: "Interlaken Tourism", url: "https://www.interlaken.ch/en" },
  lauterbrunnen: { label: "Lauterbrunnen Tourism", url: "https://www.lauterbrunnen.swiss/en" },
  rome: { label: "Turismo Roma", url: "https://www.turismoroma.it/en" },
  vatican: { label: "Vatican Museums", url: "https://www.museivaticani.va/content/museivaticani/en.html" },
  unescoAmalfi: { label: "UNESCO: Costiera Amalfitana", url: "https://whc.unesco.org/en/list/830" },
  uffizi: { label: "Uffizi Galleries", url: "https://www.uffizi.it/en" },
  duomo: { label: "Florence Cathedral (Opera di Santa Maria del Fiore)", url: "https://duomo.firenze.it/en/home" },
  cinqueTerre: { label: "Cinque Terre National Park", url: "https://www.parconazionale5terre.it/?lang=en" },
  laghi: { label: "Navigazione Laghi (lake ferries)", url: "https://www.navigazionelaghi.it/en/" },
  como: { label: "Lake Como tourism", url: "https://www.lakecomo.is/en/" },
  venice: { label: "Venice access fee (City of Venice)", url: "https://cda.ve.it/en/" },
} satisfies Record<string, Source>;

export const STOP_NOTES: Record<string, StopNote> = {
  // ── Portugal ──
  "portugal/Lisbon": {
    text: "Base yourself in the Baixa or Chiado: they're central and well connected by metro and tram. Give one day to Alfama, the oldest neighbourhood, below São Jorge Castle, and another to Belém, where the Jerónimos Monastery and the Belém Tower are a UNESCO World Heritage site. The historic tram 28 climbs through several of the old hilltop districts.",
    sources: [S.visitLisboa, S.unescoBelem, S.carris],
  },
  "portugal/Sintra": {
    text: "Sintra is an easy day trip: trains from Lisbon's Rossio station take about 40 minutes. The wooded hills hold the Pena Palace, the Moorish Castle and the Quinta da Regaleira, part of the Cultural Landscape of Sintra World Heritage site. Book Pena Palace tickets ahead and start early to stay ahead of the day-trip crowds.",
    sources: [S.sintraTrain, S.sintraParks, S.unescoSintra],
  },
  "portugal/Algarve": {
    text: "The Algarve's best-known coast runs between Lagos and Carvoeiro: the rock arches of Ponta da Piedade near Lagos, the Seven Hanging Valleys clifftop trail, and boat trips to the Benagil sea cave. Lagos is a lively base for the west; Faro, which has the region's airport, suits the quieter east and the trip home.",
    sources: [S.algarve],
  },
  "portugal/Porto": {
    text: "Stay in or near the Ribeira, the riverside heart of Porto's UNESCO-listed historic centre. Cross the Dom Luís I bridge to Vila Nova de Gaia for the port-wine cellars, and look inside São Bento station for its tile panels. With an extra day, the terraced vineyards of the Douro Valley are a popular day trip.",
    sources: [S.porto, S.unescoPorto],
  },
  // ── Spain ──
  "spain/Barcelona": {
    text: "Base yourself in the Eixample or the Gothic Quarter. Book the Sagrada Família and Park Güell ahead: both use timed tickets and the popular slots sell out. Wander the Gothic Quarter and El Born, eat at La Boqueria market off La Rambla, and finish the day on the beach at Barceloneta.",
    sources: [S.sagrada, S.guell, S.bcn],
  },
  "spain/Madrid": {
    text: "Madrid's Paseo del Arte puts three great museums within a short walk: the Prado, the Reina Sofía (home of Picasso's Guernica) and the Thyssen-Bornemisza. Next door, the Retiro park is part of the Paseo del Prado and Buen Retiro World Heritage site. Stay around Sol or the Barrio de las Letras, and plan dinner late, as locals do.",
    sources: [S.madrid, S.unescoMadrid],
  },
  "spain/Seville": {
    text: "Stay in or near the Santa Cruz quarter beside the cathedral. The Real Alcázar palace, the cathedral with its Giralda tower and the Archivo de Indias share one World Heritage listing; book Alcázar tickets ahead. Across the river, Triana is known for flamenco and ceramics, and the Plaza de España is free to wander. In July and August Seville often tops 40°C, so plan sightseeing for mornings and evenings.",
    sources: [S.unescoSeville, S.seville],
  },
  // ── Switzerland ──
  "switzerland/Zurich": {
    text: "Most flights land in Zurich, and trains run from the airport straight to the main station. Walk the Old Town on both banks of the Limmat, take in the view from the Lindenhof, and stroll along the lake. Staying near the main station makes the next morning's train to Lucerne easy.",
    sources: [S.zurich],
  },
  "switzerland/Lucerne": {
    text: "Lucerne's old town sits where the river Reuss leaves Lake Lucerne, crossed by the wooden Chapel Bridge. With one day, pick one mountain: Mount Pilatus, reached in summer by the world's steepest cogwheel railway, or the Rigi. A boat trip on the lake is the gentler option.",
    sources: [S.luzern, S.pilatus],
  },
  "switzerland/Interlaken": {
    text: "Interlaken sits between Lake Thun and Lake Brienz and is the base for the Jungfrau region. The big day out is the train to the Jungfraujoch, Europe's highest railway station; check the forecast first, as the views depend on clear weather. Harder Kulm, right above the town, is a shorter trip with views of the Eiger, Mönch and Jungfrau.",
    sources: [S.jungfrau, S.interlaken],
  },
  "switzerland/Lauterbrunnen": {
    text: "The Lauterbrunnen valley has 72 waterfalls, including the Staubbach Falls right by the village. The Trümmelbach Falls, glacier water thundering inside the mountain, open in the warmer months. From the valley, trains and cable cars climb to the car-free villages of Wengen and Mürren.",
    sources: [S.lauterbrunnen],
  },
  // ── Italy ──
  "italy/Rome": {
    text: "Three days covers the essentials: the Colosseum, Roman Forum and Palatine Hill on one day; the Vatican Museums, Sistine Chapel and St Peter's Basilica on another; and the Pantheon, Trevi Fountain and Trastevere on the third. Book the Colosseum and the Vatican Museums ahead, as timed slots sell out. Stay in the historic centre or Monti to walk to most sights.",
    sources: [S.rome, S.vatican],
  },
  "italy/Amalfi Coast": {
    text: "Positano, Amalfi and Ravello are the best-known towns on this World Heritage coast. Ferries link the towns in the warmer months and buses run along the coast road; driving yourself is hard work on the narrow bends. The Path of the Gods trail gives the classic views from high above Positano. Sorrento, just off the coast, is often a cheaper base.",
    sources: [S.unescoAmalfi],
  },
  "italy/Florence": {
    text: "Florence's historic centre is compact enough to walk. Book the Uffizi and the Accademia (Michelangelo's David) in advance, and reserve a slot to climb Brunelleschi's dome at the cathedral. Cross the Ponte Vecchio to the Oltrarno, then walk up to Piazzale Michelangelo for the view over the city.",
    sources: [S.uffizi, S.duomo],
  },
  "italy/Cinque Terre": {
    text: "The five villages (Monterosso, Vernazza, Corniglia, Manarola and Riomaggiore) are linked by a local train and by coastal paths. The Cinque Terre Card covers the trains between the villages and the paid paths; trails sometimes close after bad weather, so check the national park's site first. La Spezia, just to the south, is often a cheaper base.",
    sources: [S.cinqueTerre],
  },
  "italy/Lake Como": {
    text: "Bellagio, Varenna and Menaggio face each other across the middle of the lake, and ferries between them make an easy day of town-hopping. Varenna is on the train line from Milan, so it's a handy base without a car. Lakeside villas and gardens such as Villa Carlotta and Villa del Balbianello open to visitors, mainly from spring to autumn.",
    sources: [S.laghi, S.como],
  },
  "italy/Venice": {
    text: "Sleep in Venice itself rather than on the mainland, so you can see it early and late when the day-trippers have gone. See St Mark's Basilica and the Doge's Palace, ride a vaporetto along the Grand Canal, and take a boat to Murano for glass and Burano for its colourful houses. On peak days, day visitors pay an access fee; overnight guests are exempt.",
    sources: [S.venice],
  },
};

export type ThingsToDo = { heading: string; items: { name: string; what: string }[]; sources: Source[] };

export const THINGS_TO_DO: Record<string, ThingsToDo> = {
  "portugal/Lisbon": {
    heading: "What to do in Lisbon",
    items: [
      { name: "Alfama and São Jorge Castle", what: "Lisbon's oldest district, a maze of steep lanes below the castle and its views over the river." },
      { name: "Belém", what: "The Jerónimos Monastery and the Belém Tower (World Heritage), and the custard tarts the area is famous for." },
      { name: "Tram 28", what: "The historic tram through the old hilltop districts. It gets crowded, so ride early or late." },
      { name: "The miradouros", what: "Lisbon's viewpoints, such as Santa Luzia in Alfama and Senhora do Monte above Graça, are free and best at sunset." },
      { name: "The National Tile Museum", what: "Five centuries of azulejos, the painted tiles you'll see all over the city." },
      { name: "A day in Sintra", what: "Palaces and gardens in the hills, about 40 minutes by train from Rossio station." },
    ],
    sources: [S.visitLisboa, S.unescoBelem, S.carris, S.museums, S.sintraTrain],
  },
};

export type PageOverride = {
  title?: string;
  /** the page heading, when it should name a city as well as the country */
  h1?: string;
  intro?: string;
  description?: (plan: ItineraryPlan, best: string | null) => string;
  /** a fuller answer to "Is N days enough for <country>?" */
  enough?: string;
  /** extra questions, after the standard ones (each answer only from our data or the sources given) */
  faqs?: (Faq & { sources: Source[] })[];
};

const SBB_PASS = { label: "Swiss Travel System (Swiss Travel Pass)", url: "https://www.travelswitzerland.com/" };
const RENFE = { label: "Renfe", url: "https://www.renfe.com/es/en" };
const IRYO = { label: "Iryo", url: "https://iryo.eu/en" };
const OUIGO = { label: "Ouigo Spain", url: "https://www.ouigo.com/es/en" };

export const PAGE_OVERRIDES: Record<string, PageOverride> = {
  // Most impressions of any itinerary page (Search Console, week to 3 Dec 2026), but thin.
  "spain/7": {
    enough:
      "Yes, for a first trip that sticks to three cities: three days in Barcelona, then high-speed trains to Madrid and on to Seville, with two days in each. A week doesn't leave room for Granada's Alhambra without rushing: our 10-day route adds it, and Mallorca or San Sebastián need longer again.",
    faqs: [
      {
        q: "Do I need to book trains in Spain in advance?",
        a: "It's worth booking ahead, as fares on the high-speed lines usually rise as the date gets closer. Between Madrid and Barcelona, Renfe's AVE trains compete with Iryo and Ouigo, and Iryo also runs between Madrid and Seville, so compare the operators before you buy.",
        sources: [RENFE, IRYO, OUIGO],
      },
      {
        q: "Where should I stay in Barcelona, Madrid and Seville?",
        a: "In Barcelona, the Eixample or the Gothic Quarter; in Madrid, around Sol or the Barrio de las Letras, near the Paseo del Arte museums; in Seville, in or near the Santa Cruz quarter beside the cathedral. All three are central enough to walk to the main sights.",
        sources: [S.bcn, S.madrid, S.seville],
      },
    ],
  },
  // Searched as "switzerland itinerary 5 days" (Search Console, week to 3 Dec 2026).
  "switzerland/5": {
    enough:
      "Yes, for the classic first trip through the middle of the country: a day in Zurich, a day in Lucerne, two in Interlaken and one in the Lauterbrunnen valley. The train rides are short (the longest, the Luzern–Interlaken Express, takes about two hours), so you spend your days in the mountains rather than travelling. Zermatt and the Matterhorn need two more days: our 7-day route adds them.",
    faqs: [
      {
        q: "Is a Swiss Travel Pass worth it for 5 days in Switzerland?",
        a: "Often, on a route like this with several train rides. The Swiss Travel Pass covers most trains, lake boats and city transport plus entry to over 500 museums, and gives discounts on many mountain railways, including the Jungfraujoch. Add up your single tickets and compare them with the pass price on the Swiss Travel System website before you buy.",
        sources: [SBB_PASS],
      },
      {
        q: "Are the mountain trips open all year?",
        a: "Most are, but some lifts close for maintenance between seasons, mainly in April and November. On Mount Pilatus, the cogwheel railway from Alpnachstad runs in summer only, while the cable cars from Kriens run for most of the year; check the operator's site before you go.",
        sources: [S.pilatus, S.jungfrau],
      },
    ],
  },
  // Ranks for "lisbon itinerary 10 days" and "portugal itinerary 10 days" (Search Console, Dec 2026).
  "portugal/10": {
    title: "Lisbon & Portugal 10-day itinerary: Porto, Sintra, Algarve",
    h1: "Lisbon & Portugal 10-day itinerary",
    intro:
      "Ten days is enough to see Portugal's highlights without rushing: two days in Porto, four in Lisbon, a day in Sintra's palaces, then three on the Algarve coast. Flying into Porto and home from Faro means every move is a train ride of three to four hours, with no long trip back up the country at the end.",
    description: (plan, best) => {
      return `Porto, Lisbon, Sintra and the Algarve in 10 days, all by train. From ${usd(plan.totals[0])} per person${best ? `, best ${best}` : ""}. Day-by-day route and costs.`;
    },
  },
};

/** "<city> in this itinerary" box near the top, for pages Google shows for "<city> itinerary N days". */
export const FOCUS_STOP: Record<string, string> = {
  "italy/14": "Rome",
  "portugal/10": "Lisbon",
};

export const pageKey = (countryId: string, days: number) => `${countryId}/${days}`;
export const stopKey = (countryId: string, place: string) => `${countryId}/${place}`;
