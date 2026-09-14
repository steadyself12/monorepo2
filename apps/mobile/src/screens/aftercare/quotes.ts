/**
 * Samsara Aftercare Quotes
 *
 * 33 unique quotes for each day of the program.
 * These are separate from the micro journaling quotes.
 * Each quote has a highlighted word for emphasis.
 */

export interface Quote {
  text: string;
  highlight: string;
}

export const AFTERCARE_QUOTES: Quote[] = [
  // Day 1-5: Foundation & Self-Compassion
  {
    text: "You showed up for yourself today. That takes courage",
    highlight: "courage",
  },
  {
    text: "Every breath you take is a choice to keep going. You chose you",
    highlight: "you",
  },
  {
    text: "The storm may rage, but you are learning to be the anchor",
    highlight: "anchor",
  },
  {
    text: "You don't have to be perfect. You just have to be present",
    highlight: "present",
  },
  {
    text: "Today you faced your feelings instead of running. That's strength",
    highlight: "strength",
  },

  // Day 6-10: Building Awareness
  {
    text: "Noticing your anxiety is the first step to befriending it",
    highlight: "befriending",
  },
  {
    text: "You are not your thoughts. You are the one who observes them",
    highlight: "observes",
  },
  {
    text: "Each moment of awareness is a small victory worth celebrating",
    highlight: "victory",
  },
  {
    text: "The fact that you're here means you haven't given up on yourself",
    highlight: "yourself",
  },
  {
    text: "Your willingness to feel is your greatest act of bravery",
    highlight: "bravery",
  },

  // Day 11-15: Developing Tools
  {
    text: "You are building a toolkit that will serve you for life",
    highlight: "life",
  },
  {
    text: "Progress isn't always visible, but every effort counts",
    highlight: "counts",
  },
  {
    text: "You're learning that discomfort is temporary, but growth is lasting",
    highlight: "growth",
  },
  {
    text: "The skills you're developing today will carry you through tomorrow",
    highlight: "tomorrow",
  },
  {
    text: "You are proving to yourself that you can handle hard things",
    highlight: "handle",
  },

  // Day 16-20: Deepening Practice
  {
    text: "Your nervous system is learning a new language of calm",
    highlight: "calm",
  },
  {
    text: "With each session, you're rewriting old patterns into new paths",
    highlight: "paths",
  },
  {
    text: "You are becoming fluent in the art of self-soothing",
    highlight: "fluent",
  },
  {
    text: "The peace you seek is being built one practice at a time",
    highlight: "peace",
  },
  {
    text: "You're not just managing anxiety—you're transforming your relationship with it",
    highlight: "transforming",
  },

  // Day 21-25: Integration
  {
    text: "The work you're doing ripples out into every area of your life",
    highlight: "ripples",
  },
  {
    text: "You are becoming someone who knows how to come home to themselves",
    highlight: "home",
  },
  {
    text: "Your capacity for calm is expanding with every session",
    highlight: "expanding",
  },
  {
    text: "What once felt impossible is becoming your new normal",
    highlight: "normal",
  },
  { text: "You are living proof that change is possible", highlight: "change" },

  // Day 26-30: Mastery
  {
    text: "You've come so far. Take a moment to honor your journey",
    highlight: "journey",
  },
  {
    text: "The tools are no longer just techniques—they're part of who you are",
    highlight: "you",
  },
  {
    text: "You are becoming your own safe harbor in any storm",
    highlight: "harbor",
  },
  {
    text: "Your resilience is no longer something you hope for—it's something you embody",
    highlight: "embody",
  },
  {
    text: "The calm you create within yourself is a gift you give to the world",
    highlight: "gift",
  },

  // Day 31-33: Completion & Continuation
  {
    text: "You have proven that you can show up for yourself, day after day",
    highlight: "proven",
  },
  {
    text: "This is not the end—it's a foundation for everything that comes next",
    highlight: "foundation",
  },
  {
    text: "You are steady. You are capable. You are enough",
    highlight: "enough",
  },
];

/**
 * Get the quote for a specific program day (1-indexed)
 * Returns the last quote if day exceeds 33
 */
export function getQuoteForDay(day: number): Quote {
  const index = Math.min(Math.max(day - 1, 0), AFTERCARE_QUOTES.length - 1);
  return AFTERCARE_QUOTES[index];
}

/**
 * Get the quote for today based on calendar date
 * Same quote will be shown all day regardless of session count
 */
export function getQuoteForToday(): Quote {
  const today = new Date();
  // Use day of year to cycle through quotes
  const startOfYear = new Date(today.getFullYear(), 0, 0);
  const diff = today.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  // Cycle through all 33 quotes based on day of year
  const index = dayOfYear % AFTERCARE_QUOTES.length;
  return AFTERCARE_QUOTES[index];
}

export default AFTERCARE_QUOTES;
