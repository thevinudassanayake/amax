# Insights: an AI agent writes the Opportunities, Bench and World trends cards from the week's listings and news

**Change:** 213-insights-research-and-opportunities · **Created:** 2026-12-14

## Problem

"World trends to act on" says "No trends yet", because nothing writes `trend` rows. The Opportunities cards are written by code that matches skill words, so a listing is counted only when a skill's word appears in it, a count like "3 mentions in public listings this week" cannot be opened (the items are not saved), "listings" is wrong when one is a news article, and "Margin potential: Low" says nothing about where Low comes from or which deals it counts. The Bench cards decide that a Presales deal needs a skill by searching the deal's title and service text for words.

The product owner asked on 14 Dec 2026 for: an AI agent inside the two Monday jobs that reads the job listings and news, judges what is really relevant to the skills we have, and writes the cards, the mentions and the reasons; an AI agent that, for a Bench card, looks at each free person's skills and at the open deals and decides which deals really need them; trend rows that say what happened and how many of our people have the skills; margin potential that says its level, names Presales in brackets and names the deals; and every block this work changes to be explainable on screen, readable, clear and good to look at, with a small set of designs used throughout.

Assumptions (change them before approving if wrong):
- Nothing new is scheduled. The "Internet demand research" job (Mondays 05:00) and the "Skills-to-opportunity match" job (Mondays 06:00) each get an AI agent step, so both run once a week as the product owner said.
- **Research agent.** The searching is not done by AI: code reads the feeds and finds candidate items by matching skill words, as today. The agent then reviews each candidate (its text, its feed, the skill) and says whether it is really relevant to put on the Opportunities tab, with a one-line reason, and writes the card line. Code counts the mentions from the candidates the agent kept, so the agent cannot invent a mention.
- **Bench agent.** Code finds candidate deals by matching each rolling-off person's skills against the open deals' text, as today. The agent reviews each candidate and says whether the deal really needs those skills and why. Code checks that every person and deal it names is a candidate. Presales has no skills field on a deal, so the agent reads the deal's text.
- **Trends agent.** From the news of the last 7 days it groups articles by topic, gives each topic a tag (Take on, Watch or Skip) and writes what happened and why it matters to us. The number of our people with the skills involved (on the bench, and in total) is counted by code and shown on the row; the agent is given the numbers to use and may not state others.
- If an AI call fails or the key is rejected, the job does not fail: the Opportunities and Bench cards are written by the word match as they are today, and last week's trends stay.
- It keeps articles dated in the last 7 days from the feeds the product owner approves. The starting list is the TechCrunch feed it already reads plus fictional demo articles. Real feeds are a later decision (requirement question Q1).
- Margin potential keeps its rule (open Presales deals that need the skill: 500,000 or more High, 150,000 or more Medium, else Low), now over the deals the agent confirmed (or the word-match deals when the AI is down). It shows the level, "(Presales: ...)" and the deals counted, as of the Monday run. Who may see it (question Q5) does not change.
- Draft offering and Match to pipeline are unchanged: they open the chat with the card pinned.
- Each saved item is tagged Job (Hacker News jobs, We Work Remotely) or News (TechCrunch).
- The requirement says every opportunity must come from the Amax agent reading the data held across the system; this change makes that literal for these cards.

## Mock Delta

What changes on screen, and where to see it: [`213-insights-research-and-opportunities`](../../mock/index.html#213-insights-research-and-opportunities)

World trends to act on lists up to five rows: a tag, the title, a plain sentence of what happened and why it matters to us, a chip with how many of our people have the skills, source links, confidence and date. An Opportunities card reads "3 mentions this week: 2 jobs, 1 news", lists those items under "Show evidence" each with the agent's reason, and shows "Margin potential: Low (Presales: Support retainer, PS-0137, negotiation, 96,000 USD)" with a line saying what Low means. A Bench card names the people and the deals that really need their skills.

## Acceptance Criteria

1. **AC-1** The Monday job reads the approved news feeds and keeps only articles dated in the 7 days up to today. A test keeps one dated 7 days ago and drops one dated 8 days ago.
2. **AC-2** Code finds the candidates by matching skill words in the feed items, as today (no AI does the searching). The research agent then reviews each candidate and says whether it is really relevant to the skill, with a one-line reason; it cannot add an item that is not a candidate. A test with a fake AI checks what it is given. Code drops any item the agent cites that is not a candidate, and the card's mention count is the number of candidates the agent kept, so a test where the fake AI cites an unknown item counts only the real ones.
3. **AC-3** For the Bench card, code finds the candidate deals by matching each rolling-off person's skills against the open deals' text, as today. The Bench agent reviews each candidate and says whether the deal really needs those skills, with a reason; it cannot add a deal or person that is not a candidate. A test with a fake AI checks the input and that an unknown deal is dropped.
4. **AC-4** When an AI call fails, each Monday job still writes its cards from the word-match candidates unreviewed, does not fail, and keeps last week's trends. A test with a failing AI covers all three.
5. **AC-5** The trends agent returns trends with a topic, a tag (Take on, Watch or Skip), what happened and why it matters, a confidence and the articles it rests on. Code drops a trend with no valid source article or another tag, saves at most 5 (Take on first, then by number of articles), and replaces the previous run's, so a test that runs the writer twice finds no more than 5 live.
6. **AC-6** Each trend row shows the number of our people with the skills involved, on the bench and in total, and the open Presales deals that fit (number and title), all found by code from Allocations, People and Presales; the agent's text may mention them but states no other numbers. A test checks the counts and deals and that a number the agent made up is not shown as the count.
7. **AC-7** The demo holds about 6 fictional articles from the week Oct 12 to 18 on 3 topics, marked fictional. After a run the trends card lists the topics the agent returned, each citing its articles.
8. **AC-8** When the research job matches a skill to an item it saves the item's title, link, feed, kind (job or news) and the agent's one-line reason with the card. The footer reads "N mentions this week: X jobs, Y news", singular when 1, and never says "listings". "Show evidence" lists the saved items with tag, reason and link; a card saved before this change shows its feed links as today.
9. **AC-9** Margin potential on a card reads "<level> (Presales: <deals>)", naming each deal counted with its number as a link, its stage and its value in USD (the first three, then "and N more"). With no open deal it reads "Low (Presales: no open deal needs this skill)". Under it a plain line says what the level means. A test with one 96,000 deal in negotiation gives "Low (Presales: Support retainer, PS-0137, negotiation, 96,000 USD)".
10. **AC-10** A Bench card names the free people and the deals the agent confirmed as needing their skills, each with the reason, and the number of people and deals shown equals the verified ones.
11. **AC-11** The World trends, Opportunities and Bench blocks say in plain words how their content is made, every trend row and card has its pin, and they read cleanly on desktop and on a 390 px phone with no sideways scroll, in light and dark themes, by keyboard, with AA contrast and reduced motion respected, using the same few components as the other blocks of this work; checked against the mock by eye.
12. **AC-12** Draft offering, Match to pipeline and the other card buttons and pins are unchanged, and nothing already on the Insights page is removed or moved. "No trends yet" shows only when there are none. **Exception (product owner, 14 Dec 2026):** the pipeline-by-stage panel was removed from Market position at the owner's request (commit 90fdcebe); see 212 AC-10.

## Tasks

<!-- Added by plan, UI first, then backend, then integration, in tasks.md's task-line
     format: checkbox, `Tn`, em dash, title; then indented Files: and optional Depends: lines. -->

- [x] `T1` — World trends block: tag, title, what happened, people-count chip, sources, confidence, date, the "how it is made" line and pins, matching the mock (AC-6, AC-11, AC-12)
  Files: modules/insights/ui/Trends.tsx, modules/insights/ui/insights.css, modules/insights/pins.ts
- [x] `T2` — Opportunities and Bench cards: the mention footer, the items with reasons under Show evidence, margin potential with its deals in brackets, the people and deals on the Bench card, and the explanation lines (AC-8, AC-9, AC-10, AC-11, AC-12)
  Files: modules/insights/ui/Opportunities.tsx, modules/insights/ui/insights.css, modules/insights/ui/parts.tsx
  Depends: T1
- [x] `T3` — Research job: an AI agent judges which listings and news are relevant to our skills and writes the cards; code verifies the citations, saves the items with reasons and the deals behind the margin level, and falls back to the word match when the AI fails (AC-2, AC-4, AC-8, AC-9)
  Files: modules/insights/server/research.ts, modules/insights/server/research-agent.ts, modules/insights/server/research-sources.ts, modules/insights/server/margin.ts, modules/insights/server/deal-skills.ts, modules/insights/tests
- [x] `T4` — Skills-to-opportunity match job: an AI agent decides which open deals really need each free person's skills; code verifies and falls back to the word match (AC-3, AC-4, AC-10)
  Files: modules/insights/server/match.ts, modules/insights/server/match-agent.ts, modules/insights/tests
  Depends: T3
- [x] `T5` — The Monday job reads the approved news feeds, keeps the last 7 days, with fictional demo articles (AC-1, AC-7)
  Files: modules/insights/server/research-sources.ts, modules/insights/server/research.ts, modules/insights/fixtures/data.ts, modules/insights/fixtures/index.ts
  Depends: T3
- [x] `T6` — Trends agent: groups the articles, gives each topic a tag and writes what happened; code counts our people per skill, checks, saves up to 5, replaces last week's and keeps them when the AI fails (AC-4, AC-5, AC-6)
  Files: modules/insights/server/trends.ts, modules/insights/workflows.ts, modules/insights/tests/trends.test.ts
  Depends: T5

## Verify

<!-- Filled by verify: a **Verdict:** PASS|FAIL line, then one `- AC-n: pass|fail — evidence`
     line per criterion, quality before → after, preset check, and screenshot paths
     (or "compared by eye: <who>"). -->
