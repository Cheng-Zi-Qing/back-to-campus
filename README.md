# Back to Campus

A harness for Claude Code and Codex that rebuilds a real university campus as a 3D place you can walk through in the browser.

You are not meant to write the campus yourself. You name a school and the buildings you remember. Your coding agent does the work, and this repository makes sure it does it well: it gives the agent public data, measuring tools, ready-made parts, a fixed order of work, and checks that catch its mistakes.

`ui` (University of Iowa) is the worked example built with it. It is there to show what the harness produces and to copy from.

![Old Capitol at sunset, realistic look](docs/images/old-capitol-realistic.jpg)

| Drawn look, by day | Sunset over the west side |
|---|---|
| ![Old Capitol by day, drawn look](docs/images/old-capitol-drawn-day.jpg) | ![Sunset seen from the hill behind Old Capitol](docs/images/sunset-west.jpg) |

## How it works

You talk to the agent. It works through three steps, and you look at the result after each one.

```
  1. Generate the campus   →   2. Make the buildings   →   3. Polish
     once                         you care about              as long as you like
                                  one at a time
```

### Step 1. Generate the campus

- **You say:** "Add my school: Grinnell College, 41.7491, -92.7203. I remember the library and the chapel."
- **The agent:** downloads public maps, laser height measurements and aerial photos, and builds the campus from them.
- **You get:** a campus you can walk through. Terrain, roads, trees, and the outline and height of every building are real. Walls and windows are still guesses.

### Step 2. Make the buildings you care about

- **You say:** "Make the library look like the real one."
- **The agent:** asks what you remember, finds photos of each side, measures them, lists every part, and only then builds the model. It checks that every door can be reached.
- **You get:** one building that matches its photos, and a list of what is still a guess because no photo was found. Tell the agent what looks wrong, then go on to the next building.

### Step 3. Polish

- **You say:** "This path is wrong, fix it", or "Polish the campus."
- **The agent:** finds one fault, fixes it, compares pictures from before and after, and writes down what it learned.
- **You get:** one improvement at a time. Point at anything that bothers you and it goes to the front of the line.

### Loop mode: let it work on its own

- **You say:** "Start the loop for my school."
- **The agent:** repeats step 2 and step 3 without waiting for you:

```
  choose one problem  →  fix it  →  prove it with pictures and tests  →  write down the lesson
          ↑                                                                      │
          └──────────────────────────────────────────────────────────────────────┘
```

- **It gets better at the job, too.** A mistake that could come back becomes a test, a script used twice becomes a command, and a step that did not help is corrected in the workflow. Every fifth round it reviews its own way of working.
- **It does not get stuck on one thing.** What needs your photos or memory is set aside with a note, and it goes on with the next problem.
- **You get:** a short report every five rounds. After ten it stops and asks for a fresh session. It never publishes or deletes your work without asking.

Claude Code asks before it runs a command for the first time; that is normal, read it and approve. For loop mode, allow the `pnpm` commands for the whole session at the start (type `/permissions`), or it will stop and wait at each new one.

You can stop at any time. In a new session, say "continue with <school>": progress is saved in the project, so the agent knows where it was.

## Try the example

You need Node, `pnpm`, [`uv`](https://docs.astral.sh/uv/) and Google Chrome.

```
git clone https://github.com/Cheng-Zi-Qing/back-to-campus.git
cd back-to-campus
pnpm install
pnpm school ui
pnpm dev --port 5199
```

Open `http://localhost:5199/`. `pnpm school ui` downloads the finished map once, about 35 MB; everything is then drawn on your own computer.

## Build your own school

1. Do the steps above once. The checks use the example
2. Open the folder in Claude Code or Codex
3. Say the sentence from step 1 with your school's full name, the latitude and longitude of the middle of campus, and three to five places you remember

The school has to be in the United States, because the heights come from a public US laser survey. The first download is large; if it stops, tell the agent to continue.

## What stays private

Photos, conversations, downloaded data and personal memories are never committed. The repository keeps only web addresses, measurements and methods. Your memories live in `private/`, which Git ignores.

## Status

This is a beta. You can walk, fly, switch between a realistic and a drawn look, and change between day and sunset.

- `ui`: runs today, with hand-made buildings
- `nu` (Northwestern University): generated from public data, no hand-made buildings yet

## For agents, and for the curious

What the agent reads is in [AGENTS.md](AGENTS.md): its to-do list, workflows, commands, and where everything is.

The skills are in English; the detailed documents are in Chinese.

- [Design](docs/DESIGN.md), [adding a school](docs/ROLLOUT.md), [finding photos](docs/PHOTOS.md)
- [Buildings](docs/BUILDING.md), [ground and roads](docs/GROUND.md), [connections between buildings](docs/CONNECTIONS.md), [one feature at a time](docs/FEATURE.md)
- [Techniques and lessons](docs/DETAIL_PLAYBOOK.md), [the loop](docs/LOOP.md), [progress of the example](schools/ui/PROGRESS.md), [long sessions](docs/SESSIONS.md)
- [Asset sources and licences](data/SOURCES.md)

「推测」 in the documents marks anything built without photographic evidence.
