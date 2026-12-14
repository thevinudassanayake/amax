import { addDays } from "../server/days";

export const TODAY = "2026-10-16";
export const FIRMS = ["Lumen Labs", "Northbeam Digital", "Kestrel Software", "Orbit Works", "Quillstone", "Harbor & Pine", "Tessera Systems", "Mapleleaf Tech"];
export const PAGES = [
  { name: "Example News, software firms", url: "https://news.example.test/software-firms" },
  { name: "Tech Ledger, events", url: "https://techledger.example.test/events" },
  { name: "ClientVoice, reviews of Lumen Labs", url: "https://clientvoice.example.test/lumen-labs" },
  { name: "ReviewHub, reviews of Lumen Labs", url: "https://reviewhub.example.test/lumen-labs" },
];
const SITES = ["Example News", "Tech Ledger", "Sri Lanka Tech Weekly", "Developer Daily", "Business Review"];
const TOPICS = ["cloud migration", "AI agents", "mobile banking", "data platforms", "quality engineering", "fleet software"];
const NAMED = [[1, 2], [1, 0], [1], [1, 3], [0, 1, 2], [2, 3], [0], [1, 4], [2, 0], [3, 4], [1, 2, 5], [0, 3], [1], [2, 4], [0, 1], [3], [4, 5], [1, 2], [0, 6], [2, 1], [3, 0], [1, 7], [4], [0, 5, 7]];

export const ARTICLES = [
  ...NAMED.map((idx, i) => ({ site: SITES[i % SITES.length], url: `https://news.example.test/a/${i + 1}`, title: `Firms to watch in ${TOPICS[i % TOPICS.length]} (${i + 1})`,
    publishedOn: addDays(TODAY, -(i * 13 + 3)), firms: idx.map((n) => FIRMS[n]), writer: "other" as const })),
  ...[1, 2, 3].map((n) => ({ site: "Lumen Labs blog", url: `https://lumenlabs.example.test/blog/${n}`, title: `Our own update ${n}`, publishedOn: addDays(TODAY, -n * 20), firms: [FIRMS[0]], writer: "us" as const })),
  ...[1, 2].map((n) => ({ site: "Northbeam Digital blog", url: `https://northbeam.example.test/blog/${n}`, title: `Northbeam news ${n}`, publishedOn: addDays(TODAY, -n * 25), firms: [FIRMS[1]], writer: "competitor" as const })),
  { site: "Example News", url: "https://news.example.test/a/old", title: "Software firms, a year in review", publishedOn: "2025-06-01", firms: [FIRMS[0], FIRMS[1]], writer: "other" as const },
];

const STARS = [5, 4, 5, 3, 4, 5, 4, 5, 4, null];
export const REVIEWS = [
  ...STARS.map((stars, i) => ({ site: i % 2 ? "ReviewHub" : "ClientVoice", url: `https://clientvoice.example.test/r/${i + 1}`, title: stars === null ? "A client's review with no stars" : `Client review ${i + 1}`,
    postedOn: addDays(TODAY, -(i * 17 + 5)), stars, writer: "other" as const })),
  ...[1, 2].map((n) => ({ site: "Lumen Labs blog", url: `https://lumenlabs.example.test/reviews/${n}`, title: `A review we wrote ${n}`, postedOn: addDays(TODAY, -n * 9), stars: 5, writer: "us" as const })),
];
