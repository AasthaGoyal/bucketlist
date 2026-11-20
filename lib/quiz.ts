import type { Profile } from "./schemas";

export type QuizOption = {
  id: string;
  emoji: string;
  label: string;
  types?: Profile["traveler_types"];
  interests?: string[];
  pace?: Profile["pace"];
  budget?: Profile["budget_style"];
};

export type QuizQuestion = { id: string; title: string; subtitle?: string; multi: boolean; options: QuizOption[] };

export const QUIZ: QuizQuestion[] = [
  {
    id: "afternoon",
    title: "Your perfect afternoon abroad?",
    subtitle: "Pick as many as feel like you",
    multi: true,
    options: [
      { id: "beach", emoji: "🏖️", label: "Beach nap, book, repeat", types: ["relax"], interests: ["beaches"] },
      { id: "climb", emoji: "🧗", label: "Scrambling up something steep", types: ["adventure", "nature"], interests: ["hiking"] },
      { id: "street", emoji: "🍜", label: "Street-food crawl", types: ["foodie"], interests: ["street food"] },
      { id: "museum", emoji: "🏛️", label: "Getting lost in a museum", types: ["culture"], interests: ["history", "museums"] },
      { id: "spa", emoji: "🧖", label: "Spa or hot springs", types: ["relax"], interests: ["wellness"] },
      { id: "wander", emoji: "🚶", label: "Wandering old streets", types: ["culture"], interests: ["architecture", "neighbourhoods"] },
    ],
  },
  {
    id: "night",
    title: "When the sun goes down…",
    multi: true,
    options: [
      { id: "cocktails", emoji: "🍸", label: "Cocktail bar with a view", types: ["nightlife"], interests: ["cocktails", "rooftops"] },
      { id: "club", emoji: "🪩", label: "Dance till late", types: ["nightlife"], interests: ["clubs", "live music"] },
      { id: "dinner", emoji: "🍝", label: "Long dinner somewhere special", types: ["foodie"], interests: ["fine dining", "local cuisine"] },
      { id: "stars", emoji: "🌌", label: "Stargazing, campfire", types: ["nature"], interests: ["stargazing"] },
      { id: "early", emoji: "😴", label: "Early night, sunrise tomorrow", types: ["relax"], interests: ["sunrise spots"] },
    ],
  },
  {
    id: "thrill",
    title: "How much adrenaline?",
    multi: false,
    options: [
      { id: "none", emoji: "🧘", label: "Zero, I'm here to unwind", types: ["relax"] },
      { id: "some", emoji: "🚴", label: "A bike ride or kayak is plenty", types: ["adventure"], interests: ["cycling", "kayaking"] },
      { id: "max", emoji: "🪂", label: "Paragliding? Say less", types: ["adventure"], interests: ["extreme sports", "diving"] },
    ],
  },
  {
    id: "extras",
    title: "Anything else you love?",
    multi: true,
    options: [
      { id: "art", emoji: "🎨", label: "Art & galleries", interests: ["art"] },
      { id: "shop", emoji: "🛍️", label: "Markets & shopping", interests: ["markets", "shopping"] },
      { id: "coffee", emoji: "☕", label: "Specialty coffee", interests: ["coffee"] },
      { id: "photo", emoji: "📸", label: "Photo spots", interests: ["photography", "viewpoints"] },
      { id: "wildlife", emoji: "🐘", label: "Wildlife", types: ["nature"], interests: ["wildlife"] },
      { id: "wine", emoji: "🍷", label: "Wine & breweries", types: ["foodie"], interests: ["wine", "craft beer"] },
    ],
  },
  {
    id: "pace",
    title: "Your travel pace?",
    multi: false,
    options: [
      { id: "slow", emoji: "🐢", label: "Slow: 2 things a day, lots of lingering", pace: "slow" },
      { id: "balanced", emoji: "🚶‍♀️", label: "Balanced: a nice rhythm", pace: "balanced" },
      { id: "packed", emoji: "🏃", label: "Packed: see it all!", pace: "packed" },
    ],
  },
  {
    id: "budget",
    title: "Spending style?",
    multi: false,
    options: [
      { id: "shoestring", emoji: "🎒", label: "Backpacker: cheap & cheerful", budget: "shoestring" },
      { id: "mid", emoji: "💳", label: "Comfortable: treat myself sometimes", budget: "mid" },
      { id: "luxury", emoji: "💎", label: "Splurge: only the best", budget: "luxury" },
    ],
  },
];

export function profileFromAnswers(answers: Record<string, string[]>): Omit<Profile, "name"> {
  const types = new Set<Profile["traveler_types"][number]>();
  const interests = new Set<string>();
  let pace: Profile["pace"] = "balanced";
  let budget: Profile["budget_style"] = "mid";

  for (const q of QUIZ) {
    for (const id of answers[q.id] ?? []) {
      const o = q.options.find((x) => x.id === id);
      if (!o) continue;
      o.types?.forEach((t) => types.add(t));
      o.interests?.forEach((i) => interests.add(i));
      if (o.pace) pace = o.pace;
      if (o.budget) budget = o.budget;
    }
  }
  return { traveler_types: [...types], interests: [...interests], pace, budget_style: budget };
}

/** Reverse-map a saved profile to quiz answers so the quiz can be re-edited. */
export function answersFromProfile(p: Partial<Profile>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const q of QUIZ) {
    out[q.id] = q.options
      .filter((o) => {
        if (o.pace) return o.pace === p.pace;
        if (o.budget) return o.budget === p.budget_style;
        if (o.interests?.length) return o.interests.every((i) => p.interests?.includes(i));
        return !!o.types?.length && o.types.every((t) => p.traveler_types?.includes(t)) && !q.multi;
      })
      .map((o) => o.id);
    if (!q.multi) out[q.id] = out[q.id].slice(0, 1);
  }
  return out;
}

export const TYPE_LABELS: Record<string, string> = {
  relax: "🌴 Relaxer",
  adventure: "🧗 Adventurer",
  culture: "🏛️ Culture buff",
  foodie: "🍜 Foodie",
  nightlife: "🪩 Night owl",
  nature: "🌲 Nature lover",
};
