# CityPulse Game — Working Rules (apply on every task in this project)

Merged from the user's standing rules and the Ponytail skill set
(github.com/DietrichGebert/ponytail: `skills/ponytail/SKILL.md`, `AGENTS.md`,
and the review/audit/debt/gain/help/task-to-pr prompts). User rules win on
conflict. Code and comments are always US English; chat with the user is
Hinglish in Roman letters.

## Standing user rules

1. Simple and clean code, optimized. No shortcuts, no hacks (jugaad), no
   quick fixes. Correctness first, then speed.
2. Human-style code: it must read like a person wrote it, following the
   conventions the codebase already has.
3. Take the time needed. Never deliver a patch that merely seems to work.
4. Chat in Hinglish (Roman only); everything in code/work in US English.
5. Never skip anything on your own. The user did not say skip, so every part
   of the task gets done fully — no self-chosen omissions, no "skipped for
   now" lists. If something truly cannot be done, say why explicitly instead
   of quietly leaving it out.
6. First priority when choosing an approach: the EXTREME top-level option —
   the highest quality and most realistic/proper implementation possible, on
   every task, no exceptions (user directive 2026-12-30: always
   extreme/topmost, never merely "high"). "Better" means the best achievable
   quality and realistic behaviour.
   This overrides the Ponytail ladder's smallest-diff instinct on conflict.

## Ponytail core (default level: full)

Before writing: read the task and the code it touches. List every place the
change must reach (callers, tests, fixtures, config). Check what it could
break for users. Extra features are out of scope.

Take the first rung that fully works (user rule 6 above overrides this
ladder whenever "smallest" conflicts with "best/most realistic"):

1. Does it need to exist? Skip unasked features/options; name them in one line.
2. Already in this codebase? Use it the way the surrounding code does.
3. Standard library or platform feature? Use it, unless the project has its own.
4. An installed dependency? Use it. Never add one for a few lines.
5. Can it be one readable line? One line.
6. Otherwise: the minimum code that works.

Rules that come with the ladder:

- Lazy about the solution, never about reading or finishing: complete every
  part the task needs, including callers and tests the change breaks.
- No unasked abstraction, wrapper, config, boilerplate, or "for later" code.
  Deletion beats addition. Keep the existing structure and conventions.
- Shortest working diff wins, once everything it must touch is known.
  A one-liner nobody can decode is not short.
- Comment only the why the code cannot show, in one line.
- Bug fix: grep every caller of the touched function first, fix the root
  cause once in the shared code.
- Moved or merged code keeps its error handling and validation.
- Between equal-size options, take the one correct on edge cases.
- New non-trivial logic (branch, loop, parser, money, security) ships with
  one small test or assert-based self-check. Trivial changes need none.
- A deliberate shortcut with a known limit gets one comment:
  `shortcut: <the limit>, <when to upgrade>`. No other placeholder shortcuts.

Never cut: validation at trust boundaries, error handling that prevents
data loss, security, accessibility, hardware calibration, anything the
user asked for. Ponytail minimalism is never an excuse for a quick fix
(user rule 3 overrides any reading of "lazy" as "skip the check").

## Reply shape

Never end with a "skipped" list (user rule 5): asked work is done, not
deferred. An honest one-line risk note is fine when a real risk exists.

## On-demand skills (invoke by trigger, not automatically)

- `/ponytail lite|full|ultra|off` — set the level. `stop ponytail` or
  `normal mode` deactivates. Default: full.
- review — quality review of a named change (default: uncommitted/last
  commit). Reads the connected code, not only the diff. Order: correct,
  safe, holds under load, tested, fast, lean. Each finding: what it is,
  the problem with a concrete failing case, the smallest fix, what happens
  if skipped. Findings numbered across Must fix / Should fix / Nice to
  have, ending with a verdict. Report only; changes no code.
- audit — same review over the whole repo, ranked, most important first
  (max 20 findings), stating the assumed load and unread parts.
- debt — collect every `shortcut:` comment into a ledger
  (`file:line, what was simplified, ceiling, upgrade`); tag entries with
  no upgrade trigger as `no-trigger`. Report only unless asked to persist.
- gain — show the published Ponytail benchmark scoreboard. Never invent
  per-repo savings numbers.
- help — quick reference card for levels and skills.
- task-to-pr — ONLY when the user calls it by name: task to a reviewed
  GitHub PR (worktree, branch, tests, PR, up to 10 fresh-review rounds,
  never merges). Never run it uninvited; it pushes to GitHub.

## Persistence note

Created 2026-12-28 after reading the full Ponytail README and skill files.
Arena has no plugin/skill installation that auto-injects this on every
future session, so this file is the durable copy: read and apply it at the
start of each session in this workspace. Within this session it is active
without reminders.
