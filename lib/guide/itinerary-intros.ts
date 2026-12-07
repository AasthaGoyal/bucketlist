/**
 * One hand-written opening per itinerary country, so pages don't share a paragraph with only the name swapped.
 * Rule: only facts already in our guide data (place blurbs, notes, suggested days). The route sentence that
 * follows on each page (routeSentence) is what changes between the 7/10/14-day pages of one country.
 */
export const ITINERARY_INTROS: Record<string, string> = {
  japan:
    "A first trip to Japan usually pairs Tokyo's neon, food and neighbourhoods with Kyoto's temples, geisha district and gardens. Osaka, the street food capital, sits close to Kyoto, so moving between them takes little time.",
  italy:
    "Italy's classic route links Rome's Colosseum, Vatican and trattorias with Renaissance Florence and the canals of Venice. Coast and mountains (the Amalfi Coast, Cinque Terre, the Dolomites) are what longer trips add.",
  thailand:
    "Most Thailand trips start in Bangkok, with its temples, street food and rooftop bars, then split between the north and the islands. Chiang Mai brings old-city temples and mountains; Phuket, Krabi and Koh Samui bring the beaches.",
  france:
    "France beyond Paris means choosing a flavour: the Riviera around Nice, Provence's hill villages and lavender (late June to July), Lyon's food or Mont Blanc from Chamonix. Paris itself deserves at least three days for the Louvre, the Eiffel Tower and Montmartre.",
  spain:
    "Spain rewards trips that start on the coast in Barcelona, with Gaudí, beaches and tapas, then head inland to Madrid's Prado and late dinners. Andalucía adds Seville and the Alhambra in Granada; in July, inland cities like Seville often top 40°C.",
  greece:
    "A Greece trip is Athens and the Acropolis, then the islands: Santorini for caldera sunsets, Mykonos for beaches and nightlife, Naxos for a slower pace and Crete for gorges and Minoan ruins. Many island hotels and ferries close from November to March.",
  switzerland:
    "Switzerland packs lakes, mountains and famous scenic trains like the Glacier Express into short distances. The Jungfrau region around Interlaken, Lucerne's Chapel Bridge and the Matterhorn from Zermatt are the usual first trip; some mountain lifts close between seasons.",
  vietnam:
    "Vietnam runs north to south, so most trips go one way: Hanoi's Old Quarter, an overnight cruise in Ha Long Bay, lantern-lit Hoi An, then buzzing Ho Chi Minh City. The rice terraces of Sapa are a trekking detour from Hanoi.",
  portugal:
    "Portugal's highlights sit along one train line: Porto's port cellars and riverside Ribeira in the north, Lisbon's tiles, trams and viewpoints in the middle, with Sintra's palaces a short train ride away, and the Algarve's cliffs and sea caves in the south.",
  "new-zealand":
    "New Zealand is two islands with a lot of driving between highlights, so it pays to plan the route. Rotorua's geothermal parks and Māori culture are on the North Island; Queenstown, the adventure capital, and the Milford Sound fiord cruise are on the South.",
};
