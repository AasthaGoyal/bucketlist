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
  /** a paragraph per stop for this page only, keyed by the stop's label or place name (wins over STOP_NOTES) */
  stopText?: Record<string, string>;
  /**
   * "Good to know": researched tips, each with its source. Never written as first-hand experience or credited to
   * Aastha; her own tips go in local-tips.ts and show as "Aastha's tip".
   */
  goodToKnow?: { place: string; text: string; sources: Source[] }[];
  /** one photo per stop, keyed like stopText (Unsplash License photos only, never Unsplash+) */
  photos?: Record<string, StopPhoto>;
  /** the page's sources line (FAQ sources are added after these) */
  sources?: Source[];
};

/** An Unsplash photo hotlinked from images.unsplash.com and credited "Photo: name / Unsplash" (lib/unsplash.ts). */
export type StopPhoto = { id: string; raw: string; alt: string; author: string; authorUrl: string; width: number; height: number };

const NZ = {
  docMilford: { label: "DOC: Milford Road", url: "https://www.doc.govt.nz/milfordroad" },
  docJourney: { label: "DOC: Milford Road journey tips", url: "https://www.doc.govt.nz/parks-and-recreation/places-to-go/fiordland/places/fiordland-national-park/places-to-go/milford-sound-piopiotahi-area/milford-road-journey-tips/" },
  docDrivers: { label: "DOC: Milford Road tips for drivers", url: "https://www.doc.govt.nz/parks-and-recreation/places-to-go/fiordland/places/fiordland-national-park/places-to-go/milford-road-milford-sound-area/milford-road-tips-for-drivers" },
  realnz: { label: "RealNZ driving times", url: "https://www.realnz.com/en/plan/driving-times/" },
  tepuia: { label: "Te Puia FAQs", url: "https://www.tepuia.com/faqs/" },
  waiotapu: { label: "Wai-O-Tapu", url: "https://www.waiotapu.co.nz/plan-your-visit/" },
  tepapa: { label: "Te Papa", url: "https://tepapa.govt.nz/visit/plan-your-visit" },
  fiordland: { label: "Fiordland visitor site", url: "https://www.fiordland.org.nz/plan/getting-to-fiordland/" },
  rangitoto: { label: "DOC: Rangitoto Island", url: "https://www.doc.govt.nz/parks-and-recreation/places-to-go/auckland/places/rangitoto-island/" },
  rangitotoSummit: { label: "DOC: Rangitoto Summit Track", url: "https://www.doc.govt.nz/parks-and-recreation/places-to-go/auckland/places/rangitoto-island/tracks/rangitoto-summit-track/" },
  kuirau: { label: "RotoruaNZ: Kuirau Park", url: "https://www.rotoruanz.com/visit/things-to-do/kuirau-park" },
  wellington: { label: "WellingtonNZ", url: "https://www.wellingtonnz.com/visit/see-and-do/best-things-to-do-for-free-in-the-city" },
} satisfies Record<string, Source>;

const GR = {
  acropolis: { label: "Acropolis tickets (Athens Tourism Guide)", url: "https://www.athenstourism.org/acropolis-tickets/" },
  delos: { label: "Hellenic Heritage: Delos", url: "https://www.hh.gr/en/destinations/delos/" },
  directFerries: { label: "Direct Ferries: Mykonos–Santorini", url: "https://www.directferries.com/blog/travelling-from-mykonos-to-thira-complete-ferry-and-travel-guide" },
  ferryhopper: { label: "Ferryhopper: Piraeus–Mykonos", url: "https://www.ferryhopper.com/en/ferry-routes/direct/piraeus-athens-to-mykonos" },
  santoriniDave: { label: "Santorini Dave: Piraeus port", url: "https://santorinidave.com/piraeus-port-athens" },
} satisfies Record<string, Source>;

const JP = {
  nara: { label: "japan-guide: Nara", url: "https://www.japan-guide.com/e/e4107.html" },
  miyajima: { label: "japan-guide: Miyajima", url: "https://www.japan-guide.com/e/e3454.html" },
  freepass: { label: "Hakone Navi (Odakyu): Hakone Freepass", url: "https://www.hakonenavi.jp/international/en/discount_passes/free_pass" },
  inari: { label: "japan-guide: Fushimi Inari", url: "https://www.japan-guide.com/e/e3915.html" },
  baggage: { label: "JR Central: oversized baggage", url: "https://global.jr-central.co.jp/en/info/oversized-baggage" },
  hakoneKansai: { label: "Hakone Navi (Odakyu)", url: "https://www.hakonenavi.jp/international/" },
} satisfies Record<string, Source>;

const photo = (id: string, raw: string, alt: string, author: string, handle: string, width: number, height: number): StopPhoto => ({
  id, raw, alt, author, authorUrl: `https://unsplash.com/@${handle}`, width, height,
});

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
  // ── Expanded from the 20 Dec 2026 report (copy from Aastha; every fact checked against the linked source on 21 Dec 2026) ──
  "new-zealand/10": {
    intro:
      "Ten days is enough to see both islands if you fly the long legs. This route starts in Auckland, takes in Rotorua's geothermal parks and Wellington's waterfront, then flies south to Queenstown and finishes with a cruise on Milford Sound. The last two days are the ones people get wrong: Milford Sound is about four and a half hours from Queenstown by road, so this plan stays a night in Te Anau.",
    stopText: {
      Auckland:
        "Use the first day to get over the flight: walk the Viaduct and the waterfront. On day two, take a ferry from downtown to one of the Hauraki Gulf islands. Waiheke has vineyards and beaches; Rangitoto is a volcano you can walk up.",
      Rotorua:
        "Rotorua is the place for geothermal parks and Māori culture. At Te Puia, the Pohutu Geyser erupts up to 20 times a day, as high as 30 metres. Wai-O-Tapu, about half an hour south, has the Champagne Pool. Its Lady Knox Geyser is set off at 10.15am each day, and the park asks you to arrive by 9.45am. Leave an afternoon for the Redwoods in Whakarewarewa Forest.",
      Wellington:
        "The capital is compact and easy to walk. Te Papa, the national museum, is open 10am to 6pm daily except Christmas Day. Entry is NZ$35 for international visitors aged 16 and over, and free for people who live in New Zealand. Ride the cable car up to the Botanic Garden for the view.",
      Queenstown:
        "Queenstown sits on Lake Wakatipu below the Remarkables. Choose one big activity, such as a jet boat or a bungy jump, and keep the other day for the lake or nearby Arrowtown. On the evening of day eight, drive to Te Anau, about two hours away.",
      "Te Anau and Milford Sound":
        "From Te Anau, the Milford Road takes about two and a half hours without stops, and you'll want to stop. Start early, take a cruise on the fiord, then sleep in Te Anau again. On day ten, drive back to Queenstown for your flight. In winter, check the NZTA website for road closures before you leave.",
    },
    goodToKnow: [
      { place: "Auckland", text: "Rangitoto has no shops, so take your own food and water, and wear sturdy shoes for the lava rock. Allow plenty of time to walk back to the wharf for your return ferry.", sources: [NZ.rangitoto, NZ.rangitotoSummit] },
      { place: "Rotorua", text: "Kuirau Park has mud pools, steaming hot springs and a thermal foot bath, and it's free.", sources: [NZ.kuirau] },
      { place: "Wellington", text: "For a free view of the city and harbour, go up to the Mount Victoria Lookout, 196 m above the city.", sources: [NZ.wellington] },
      { place: "Milford Road timing", text: "Traffic and parking at Milford Sound are often busiest from 9.30am to 1.30pm, and DOC suggests arriving after 1.30pm to avoid the crowds.", sources: [NZ.docJourney] },
      { place: "Before you leave Te Anau", text: "Fill the tank and pack food, water, warm clothes and insect repellent. There are no shops or fuel stations between Te Anau and Milford Sound, and phone coverage is limited outside Te Anau.", sources: [NZ.docJourney] },
    ],
    photos: {
      Auckland: photo("hIKVSVKH7No", "https://images.unsplash.com/photo-1507699622108-4be3abd695ad?ixid=M3wxMDU0Mjd8MHwxfHNlYXJjaHwzfHxBdWNrbGFuZCUyMHNreWxpbmUlMjBTa3klMjBUb3dlcnxlbnwwfDB8fHwxNzk3Nzk4OTUzfDA&ixlib=rb-4.1.0",
        "Auckland's Viaduct Harbour at dusk, with the Sky Tower and city lights reflected in still water", "Dan Freeman", "danfreemanphoto", 4730, 3153),
      Rotorua: photo("gjCxbz7O1mQ", "https://images.unsplash.com/photo-1571504042565-386eacceb5d8?ixid=M3wxMDU0Mjd8MHwxfGFsbHx8fHx8fHx8fDE3OTc3OTg5NTJ8&ixlib=rb-4.1.0",
        "Steam rising off a geothermal pool with a bright orange mineral edge at Wai-O-Tapu, near Rotorua", "Hannah Wright", "hannahwrightdesigner", 4608, 2592),
      Wellington: photo("ppy9sZ3kRTM", "https://images.unsplash.com/photo-1641290104373-2a6aa6933603?ixid=M3wxMDU0Mjd8MHwxfGFsbHx8fHx8fHx8fDE3OTc3OTg5NTJ8&ixlib=rb-4.1.0",
        "The red Wellington Cable Car on its track above the city, with the harbour and hills behind", "leyvaine Davids", "leyvaine", 5184, 2920),
      Queenstown: photo("w-_iZqdviAo", "https://images.unsplash.com/photo-1501045337096-542a73dafa4f?ixid=M3wxMDU0Mjd8MHwxfGFsbHx8fHx8fHx8fDE3OTc3OTg5NTJ8&ixlib=rb-4.1.0",
        "Lake Wakatipu and the snow-capped Remarkables at sunset, seen through a large window in Queenstown", "R Mo", "mooo3721", 5075, 3458),
      "Te Anau and Milford Sound": photo("SW2iwG3vBOM", "https://images.unsplash.com/photo-1786341899923-969bbc53c564?ixid=M3wxMDU0Mjd8MHwxfGFsbHx8fHx8fHx8fDE3OTc3OTg5NTN8&ixlib=rb-4.1.0",
        "Mitre Peak rising above the calm water of Milford Sound", "Leonardo Milani", "ls_hawk", 7900, 5196),
    },
    faqs: [
      {
        q: "Can you visit Milford Sound as a day trip from Queenstown?",
        a: "Yes, but it's a long one. The return trip is about 600 km and takes 12 to 14 hours. The Department of Conservation suggests going from Te Anau instead.",
        sources: [NZ.docDrivers],
      },
      {
        q: "Do you need a car?",
        a: "Not for the North Island part of this route, though it helps. In the south, a car gives you the most freedom, and coach and cruise trips to Milford Sound run from both Queenstown and Te Anau.",
        sources: [NZ.fiordland],
      },
    ],
    sources: [NZ.docMilford, NZ.docJourney, NZ.realnz, NZ.tepuia, NZ.waiotapu, NZ.tepapa, NZ.fiordland],
  },
  "greece/7": {
    intro:
      "A week in Greece is enough for Athens and two islands without rushing. This route gives you three days in Athens, then goes by ferry to Mykonos and on to Santorini. It works best from late spring to early autumn: in winter, ferries run less often and some island businesses close.",
    stopText: {
      Athens:
        "Book the Acropolis before anything else. Entry is by timed slot, and the standard ticket is €30. Go for the first slot of the day in summer, because there's little shade at the top. Spend the rest of your time in Plaka, the Acropolis Museum and the Ancient Agora. The ferries to Mykonos leave from Piraeus, so allow time to get there on day four.",
      Mykonos:
        "Mykonos is known for beaches and nightlife, but the old town is worth a slow morning before the day visitors arrive. The best half-day trip is Delos, an island of ancient ruins up to an hour away by boat. The site closes at 8pm in summer and earlier from mid-October, and it's closed from December to March, so check the opening times and the last boat back before you go.",
      Santorini:
        "Ferries arrive at Athinios port, about 8 km from Fira, so arrange your transfer ahead in busy months. Walk the clifftop path from Fira towards Oia in the morning, while it's cooler. Oia is the famous sunset spot and gets crowded, but you can see the same sunset from Fira or Imerovigli.",
    },
    goodToKnow: [
      { place: "Finding your ferry", text: "Piraeus is a huge port. Ferries to Mykonos and Santorini usually leave from gates E6 and E7, but check your ticket because gates can change.", sources: [GR.ferryhopper] },
      { place: "Getting to Piraeus", text: "Metro Line 3 runs there from Syntagma and Monastiraki. Aim to be at the port about an hour before you sail.", sources: [GR.santoriniDave] },
      { place: "Acropolis tickets", text: "There's no official skip-the-line ticket. A timed ticket booked online already gets you past the ticket office, so you don't need to pay a reseller extra for that.", sources: [GR.acropolis] },
    ],
    faqs: [
      {
        q: "Should you do Mykonos or Santorini with one week?",
        a: "You can do both, as the fastest ferries between them take about two hours. If you'd rather slow down, skip one and spend four nights on the other: Santorini for views, Mykonos for beaches.",
        sources: [GR.directFerries],
      },
      {
        q: "Do you need to book ferries ahead?",
        a: "In July and August, yes. High winds can cancel sailings, so don't plan your flight home for the same day as a ferry.",
        sources: [GR.directFerries],
      },
    ],
    sources: [GR.acropolis, GR.delos, GR.directFerries],
  },
  "japan/14": {
    intro:
      "Two weeks lets you see Japan's classic route without changing hotels every night. You start with four days in Tokyo, break the journey in Hakone, then use Kyoto and Osaka as bases before finishing in Hiroshima. Consider flying home from Osaka rather than going all the way back to Tokyo.",
    stopText: {
      Tokyo:
        "Give each day one side of the city, so you don't spend it on trains. Asakusa and Senso-ji go together, as do Meiji Jingu, Harajuku and Shibuya. Keep one day loose for whatever you liked most, or for the jet lag.",
      Hakone:
        "Hakone is the hot spring stop, with Mount Fuji views on a clear day. The usual loop goes by mountain train, cable car and ropeway over the steaming Owakudani valley, then by boat across Lake Ashi. The Hakone Freepass covers all of it. Stay the night if you can: a ryokan with an onsen is the reason to come.",
      Kyoto:
        "Four days gives you time for the big temples and some quiet ones. Fushimi Inari is about five minutes by JR train from Kyoto Station; go early, before the path through the gates fills up. Spend one day in the Higashiyama and Gion area and another in Arashiyama.",
      Nara:
        "Nara is an easy trip from Kyoto: 45 minutes on the JR Miyakoji Rapid (¥720), or 35 minutes on the Kintetsu limited express (¥1,280). Kintetsu Nara Station is closer to the park. See the Great Buddha at Todai-ji and the deer, then carry on to Osaka in the evening.",
      Osaka: "Osaka is for eating. Spend an evening around Dotonbori, and the day at Osaka Castle or in the Shinsekai district.",
      "Hiroshima and Miyajima":
        "Spend the first afternoon at the Peace Memorial Park and Museum. Keep the next day for Miyajima, the island with the great torii gate in the sea. Take the JR train to Miyajimaguchi, then a 10-minute ferry. Allow 45 to 95 minutes in total, plus a ¥100 visitor tax.",
    },
    goodToKnow: [
      { place: "Big suitcases", text: "On the Tokaido, Sanyo and Kyushu Shinkansen, you need to reserve a seat with an oversized baggage area if your bag's length, width and height add up to more than 160 cm.", sources: [JP.baggage] },
      { place: "Leaving Hakone", text: "For Kyoto and Osaka, go back down to Odawara Station and take the Shinkansen from there.", sources: [JP.hakoneKansai] },
      { place: "Miyajima with a rail pass", text: "The pass covers the JR ferry but not the ¥100 visitor tax, so buy that ticket at the ferry terminal.", sources: [JP.miyajima] },
    ],
    faqs: [
      {
        q: "Is a Japan Rail Pass worth it for this route?",
        a: "Don't assume so. Add up the single fares for your long trains and compare them with the current pass price. The pass covers the JR train to Nara and the JR ferry to Miyajima, but not Kintetsu trains.",
        sources: [JP.nara, JP.miyajima],
      },
      {
        q: "Can you do this route without Hakone?",
        a: "Yes. Go straight from Tokyo to Kyoto and add the day to Osaka or Hiroshima.",
        sources: [],
      },
    ],
    sources: [JP.nara, JP.miyajima, JP.freepass, JP.inari],
  },
};

/** "<city> in this itinerary" box near the top, for pages Google shows for "<city> itinerary N days". */
export const FOCUS_STOP: Record<string, string> = {
  "italy/14": "Rome",
  "portugal/10": "Lisbon",
};

export const pageKey = (countryId: string, days: number) => `${countryId}/${days}`;
export const stopKey = (countryId: string, place: string) => `${countryId}/${place}`;
