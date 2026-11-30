// The Features tab's own words: which group each feature sits in, and one plain line about it. The API's description is the
// feature's developer notes (its package docstring), too long and too technical for a switch. A feature that isn't listed
// here still shows, under "Other", with the first sentence of those notes.

export const GROUPS: { title: string; features: string[] }[] = [
  { title: "Playing and competing", features: ["majors", "leagues", "private_tournaments", "challenges", "rooms", "progress", "wardrobe"] },
  { title: "Finding games", features: ["discovery", "spotlight", "catalog", "tags", "game_pages"] },
  { title: "Players and creators", features: ["profiles", "follows", "creator_hub", "share_cards", "support"] },
  { title: "Keeping start.ng safe", features: ["game_review", "moderation", "integrity", "needs_fixing", "duplicates", "game_health"] },
  { title: "Behind the scenes", features: ["email", "github_app", "kit"] },
];

export const SUMMARY: Record<string, string> = {
  majors: "Partner tournaments with real prizes",
  leagues: "Always-on Sprint, Daily and Weekly leagues",
  private_tournaments: "Friends race in invite-only tournaments",
  challenges: "“Beat my score” links players send each other",
  rooms: "Rooms for multiplayer games, like tic-tac-toe",
  progress: "XP, levels, streaks and daily activity",
  wardrobe: "Coins, items and the daily shop",
  discovery: "Homepage shelves and how games are ranked",
  spotlight: "Game of the Week and the daily challenge",
  catalog: "Categories, ratings and filters",
  tags: "Tags like “Nigerian themed” on games",
  game_pages: "About, how to play and FAQ pages for each game",
  profiles: "A public page and badges for every player",
  follows: "Players follow each other and add friends",
  creator_hub: "A page for every creator, and a top creators board",
  share_cards: "Picture cards for sharing on X and WhatsApp",
  support: "Players report problems with start.ng",
  game_review: "New games wait for an admin before they're listed",
  moderation: "Blocks offensive words in names and text",
  integrity: "Holds scores that look too good to be true",
  needs_fixing: "Hide a broken game until its owner fixes it",
  duplicates: "Spots games that copy each other",
  game_health: "Checks that every live game still works",
  email: "Sends emails and notifications",
  github_app: "A push to GitHub updates the game at once",
  kit: "Measures how long people play each game",
};

/** A feature's name for people: "private_tournaments" -> "Private tournaments". */
export const title = (name: string) => {
  const s = name.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** The plain line for a feature: ours, or else the first sentence of its notes without the planning codes ("H2", "(PRD D1)"). */
export function summary(name: string, description: string): string {
  if (SUMMARY[name]) return SUMMARY[name];
  const plain = description
    .replace(/\((?:PRD|S\d|owner)[^)]*\)/g, "")
    .replace(/^[A-Z]\d+\s+/, "")
    .split(/[:.;]/)[0]
    .trim();
  return plain.length > 70 ? `${plain.slice(0, 68).trimEnd()}…` : plain;
}
