export type Project = {
  slug: string;
  shortDescription: string;
  name: string;
  url: string;
  type: string;
  status: string;
  metricLabel: string;
  metric: string;
  description: string;
  owned: string;
  tags: string[];
  code: string;
  logo?: string;
  favorite?: boolean;
};

export const projects: Project[] = [
  {
    name: "PM Quest",
    slug: "pm-quest",
    shortDescription: "A little product practice, every day.",
    url: "https://pmquest.ishantjuyal.com/",
    type: "Product practice",
    status: "Active",
    metricLabel: "North star",
    metric: "WAU",
    description:
      "Practice product management with daily prompts. Write an answer, get AI feedback, compare approaches with other people, and build a streak.",
    owned: "I designed the practice and feedback flow, ran activation and retention experiments, and worked on how the product is presented.",
    tags: ["AI feedback", "Streaks", "Learning loop"],
    code: "PMQ",
    logo: "/images/logos/pmquest-logo-square.png",
    favorite: true,
  },
  {
    name: "Secret Santa Organizer",
    slug: "secret-santa",
    shortDescription: "Gift exchanges without the spreadsheet.",
    url: "https://www.secretsanta.world/",
    type: "Seasonal app",
    status: "Active",
    metricLabel: "Use case",
    metric: "Groups",
    description: "An online Secret Santa gift exchange organizer.",
    owned: "I designed the group setup and participant matching, keeping the experience simple for everyone joining an exchange.",
    tags: ["Consumer", "Groups", "Utility"],
    code: "SSO",
    favorite: true,
  },
  {
    name: "Big Head Club",
    slug: "big-head-club",
    shortDescription: "A daily India quiz and head-to-head matches.",
    url: "https://www.bigheadquiz.com/",
    type: "Quiz game",
    status: "Active",
    metricLabel: "Daily quiz",
    metric: "10 questions",
    description:
      "In The Big Ten, everyone gets the same ten questions about India each day. Share your score or challenge a friend to a live round of Bollywood trivia or mental maths.",
    owned: "I built the daily quiz and live matchmaking. If you’re still waiting for an opponent after 15 seconds, a bot called Chip steps in.",
    tags: ["Daily streaks", "Live matches", "Weekly leaderboard"],
    code: "BHC",
    favorite: true,
  },
  {
    name: "Year Progress Tracker",
    slug: "year-progress",
    shortDescription: "A small reminder of the year going by.",
    url: "https://chromewebstore.google.com/detail/acdnmoeegibdamcidkjohklcnnhghfdf?utm_source=item-share-cb",
    type: "Chrome extension",
    status: "Live",
    metricLabel: "Surface",
    metric: "Chrome",
    description: "A Chrome extension to help people track yearly progress and goals.",
    owned: "I developed the idea, designed the progress display, and launched the extension.",
    tags: ["Chrome", "Habits", "Progress"],
    code: "YPT",
  },
  {
    name: "Focus Hours",
    slug: "focus-hours",
    shortDescription: "Fewer distracting tabs. More focus.",
    url: "https://chromewebstore.google.com/detail/focus-hours/ogldhbljdkjlcmlfhlebfbfnonlahflh?authuser=0&hl=en-GB",
    type: "Chrome extension",
    status: "Live",
    metricLabel: "Behavior",
    metric: "Focus",
    description: "Maintain better focus by blocking specific websites.",
    owned: "I designed the focus flow and website-blocking rules, and packaged the extension.",
    tags: ["Chrome", "Focus", "Behavior"],
    code: "FCS",
  },
];
