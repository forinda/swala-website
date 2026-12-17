---
title: "Performance"
description: "How fast swala is, measured: its benchmarks, how to run them, the budgets CI holds them to, startup, and today's numbers."
group: "Internals"
order: 3
---

# Performance

swala's benchmarks, of the editor; zui's, of the kit's layers, are on
[zui's Performance page](https://zui.forinda.org/how-it-works/performance).

The editor's benchmarks are swala's, in [forinda/swala](https://github.com/forinda/swala):

```sh
zig build bench                      # everything, about half a minute after the build
zig build bench -- --filter scroll_  # only benchmarks whose name has "scroll_"
zig build bench > results.jsonl      # keep the numbers
```

- **Always a release build,** whatever `-Doptimize` says: debug numbers mislead.
- **Headless:** the editor's real view in a window with no screen, 1920×1080. No compositor needed.
- **Frames are timed as the frame loop times them:** build, render and present (zui keeps them in
  `Ui.last_frame`), with the file's lines already counted.
- **Warm-up runs, then samples.** Each benchmark reports the median of its samples (one slow run moves it
  little), the fastest and slowest, and the spread: how much the samples agree.
- **One JSON line per result** on stdout (`name`, `metric`, `value`, `unit`, `runs`, `min`, `max`, `spread`,
  `allocs`, `peak_kb`), a table on stderr.
- **Memory is counted:** everything the benchmarks allocate goes through a counting allocator, so each result has its
  allocations per operation and its peak heap in KiB.
- **Inputs are generated:** text files of 1 MB, 100 MB and 1 GB, and a tree of 5,000 files, kept in
  `.zig-cache/bench` so later runs skip making them.
- **Each benchmark checks it did its work:** characters typed, pages scrolled, every file of the tree found. A
  benchmark that measures nothing fails instead.

## swala's budgets in CI

The CI job `bench` (ubuntu-latest) runs `zig build bench -- --check src/bench/budgets.zon` and fails past any
budget, naming it ([swala#27](https://github.com/forinda/swala/issues/27)). Each benchmark has a budget for its best
sample, its allocations per operation and its peak heap, held as tightly as the number is steady on a shared runner:

- **Allocations and peak heap are close:** a quarter over what was measured (the peak rounded up to 64 KiB). They're
  counted, not timed, so they barely move between machines: 4 threads or 12 changed only a few allocations in a start
  or a project search. Find allocates nothing, so its budget is 0.
- **Times are wide:** the fastest sample within 10 times a desktop's, throughput's best within a tenth. Noise only
  makes a run slower, so the best of several samples is the steadiest a loaded runner gives; the margin catches a step
  change (an O(n²), a cache that stopped hitting), not a few percent. The warm start's own 31 ms (see
  [the budget](#the-budget)) is checked on a desktop; CI holds it, like every time, to 10 times its fastest run there.
- **Bytes held** (`memory_*`, one exact count) are a quarter over, like memory.
- **The file stays in step:** a benchmark without a budget fails the check, and so does a budget for a benchmark
  that's gone; `zig build test` checks the file names every benchmark of a full run. A startup's phases are parts of
  a budgeted whole and need none.
- **Every number beside its budget** goes into the job summary (`--summary`, a Markdown table); the JSON and the table
  are kept as the `bench` artifact.

A change that moves a number past its budget on purpose changes `budgets.zon` in the same pull request:
`zig build bench -- --propose` prints budgets for the numbers just measured. Instruction counts aren't gated yet:
shared runners often refuse `perf_event_open`.

## What's measured

| Benchmark | What |
|---|---|
| `type_<size>` | A frame after typing a character: edit, layout, draw, render. |
| `scroll_<size>` | A frame after the wheel scrolls a page. |
| `startup_cold_1MB`, `startup_warm_1MB` | swala's own start, as `main` runs it: settings, fonts, theme, syntax set-up, a 1 MB file, the view and its keys, then the first frame. Cold without the font catalog's cache, warm with it. Each phase as `startup_warm_1MB/<phase>`, the first frame as its build, render and present. |
| `font_catalog_cold`, `font_catalog_warm` | The system's fonts found: a scan of 1,200 font files, or the cache checked with a `stat` each. |
| `memory_open_<size>`, `memory_edited_<size>` | Heap for an open file, then after 1,000 edits. Files are mapped, not read, so their bytes don't count. |
| `find_literal_<size>`, `find_regex_<size>` | Find's search through the whole text, in MB/s. |
| `project_search_5000_files` | [Project search](/how-it-works/editor-core#project-search) over 100 MB in 5,000 files, to done. |
| `highlight_edit_1MB` | A 1 MB Zig file parsed again after one edit (on a worker thread). |
| `git_read_head` | [Git](/how-it-works/editor-core#git): swala's own repository opened, HEAD's commit read, then every tree and blob under it (`--git <folder>` reads another's; a folder in no repository is an error). |
| `git_status` | [Git status](/how-it-works/editor-core#status): swala's own repository opened and its status worked out: the index against HEAD, every tracked file's stat data, untracked files walked (`--git <folder>` another's). |

## Startup

The time from `main` to the first frame shown with a file open
([swala#26](https://github.com/forinda/swala/issues/26)). swala sets everything up in one function,
`Startup.init`, that both `main` and the startup benchmarks run, and times each part of it:

| Phase | What |
|---|---|
| `config` | config.json read. |
| `fonts` | The system's fonts found, the setting's faces loaded and added to the glyph cache. |
| `theme` | The theme picked, its file read. |
| `syntax` | Highlighting set up, grammars' crash flags read. |
| `file` | The file mapped, its language found, its parse started on a worker thread. |
| `view` | The view made: the widest line measured, for the horizontal scroll range. |
| `keymap` | keymap.json read over the default keys. |
| `window` | The Wayland connection and window (real runs only). |
| `servers` | Screen readers, the desktop's settings, the config watches, remote commands (real runs only). |
| `run` | The frame loop's own set-up before the first build: the time zone, the system bus (real runs only). |
| `first frame` | Build, render and present of the first frame. |

### The budget

**31 ms warm, cold reported**, for a 1 MB file in the headless benchmark (`startup_warm_1MB`): the first
measurement, 63.4 ms on an AMD Ryzen 5 5600G (12 threads), halved, rounded down. Today's warm start is 19.7 ms. In CI it's held with the
other times ([swala's budgets in CI](#swalas-budgets-in-ci)).

Two cuts got there, each landed for the phase it showed in:

| `startup_*_1MB` | Before | After |
|---|---|---|
| Warm, whole start | 63.4 ms | 19.7 ms |
| Cold, whole start | 64.1 ms | 29.8 ms |
| `fonts`, warm | 12.9 ms | 2.8 ms |
| `view` | 36.9 ms | 2.6 ms |
| `first frame` (build, render) | 13.3 ms | 13.6 ms (11.2, 2.0) |

- **The font catalog is cached.** zui's `scanCached` keeps it in `$XDG_CACHE_HOME/swala/fonts.cache` (else
  `~/.cache/swala`), with the modification time of every font folder and file: a start with no font changed
  checks them with a `stat` each and opens no font. 1,200 fonts: 12.3 ms scanned, 2.6 ms from the cache. A font
  added, removed or changed is a scan, written back for the next start. A cold start (the first, or after a font
  change) still scans before the first frame.
- **Lines of ASCII are counted a byte at a time.** The view measures its widest line in grapheme clusters; an ASCII
  byte followed by another is a cluster of its own (UAX #29; only CR LF joins two), so code's usual lines no longer
  go through the segmenter. That also took typing in a 1 MB file from 1.5 to 0.7 ms a frame.

What's left is mostly the first frame's build: text shaped and glyphs found for the first time.

### Measuring a start

`SWALA_LOG=startup:info` logs one line once the first frame is shown, for example:

```text
   0.084213 info(startup): first frame 84.2 ms after main: config 0.3, fonts 61.0 (catalog cached), theme 0.1, syntax 0.2, file 0.4, view 0.6, keymap 0.1, window 9.8, servers 0.3, run 0.5, first frame 11.4 (build 3.1, render 7.9, present 0.4)
```

From outside, with the time from exec to `main` too, `SWALA_STARTUP_EXIT=1` ends swala once the first frame is
shown:

```sh
hyperfine 'SWALA_STARTUP_EXIT=1 swala file.zig'                                    # warm
hyperfine --prepare 'rm -f ~/.cache/swala/fonts.cache' 'SWALA_STARTUP_EXIT=1 swala file.zig'  # cold
```

The exit waits for the compositor's next frame callback (a refresh, about 16 ms), which hyperfine counts and the
log line doesn't. "Shown" is the first frame handed to the compositor, not pixels on the screen.

In the benchmarks:

```sh
zig build bench -- --filter startup_
zig build bench -- --filter font_catalog
```

They run in a home of their own under `.zig-cache/bench`: a config.json, a theme file, keymap.json and a tree of
1,200 fonts (the bundled fonts as hard links, as many as a desktop has, though not its mix of formats), so the
numbers don't hang on the machine's fonts. Each checks its start was the one named: the warm one's catalog came from
the cache, the cold one's from a scan.

## Today's numbers

An 11th-gen Intel Core i7-1185G7 (8 threads), Linux, December 2026:

| Benchmark | Median |
|---|---|
| Typing, 1 MB / 100 MB / 1 GB | 3.0 / 2.9 / 3.5 ms a frame |
| Scrolling a page, any size | 16 to 17 ms a frame |
| Startup, 1 MB file | 44 ms (see [Startup](#startup) for today's) |
| Heap, 1 GB file open / after 1,000 edits | 13 KB / 529 KB |
| Find, literal / regex | 270 / 42 MB/s |
| Project search, 5,000 files | 686 ms (165,000 matches) |
| Reparse after an edit, 1 MB | 26 ms |

Typing costs the same on a 1 GB file as on a 1 MB one. Scrolling a page takes a whole frame at 60 Hz, and find is
far from memory speed. Those are the first targets.
