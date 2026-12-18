---
title: "swala"
description: "A fast code editor in Zig, built from scratch on zui: files of any size open at once, every action a command, built for agents and collaboration."
layout: /src/layouts/home.tscl
---

## What it is

- **Fast everywhere**, not only while typing: files of any size open at once (mapped, never read whole), typing a
  character on a 1 GB file costs what it does on a 1 MB one, and every claim is measured (`zig build bench`).
- **From scratch:** its own window system code, renderer, font engine, text layout and regex engine, through
  [zui](https://zui.forinda.org/). tree-sitter is the one third-party library, for syntax trees.
- **Built for agents and collaboration:** every action is a named command with JSON arguments, edits are operations
  with an author, the core runs headless, and `swala --remote` drives a running editor over a socket.
- Project search and replace across files, a command palette, multiple cursors, find with our own regex engine,
  syntax highlighting for JSON, Zig and Markdown, themes and keymaps as JSON files, and [plugins](/guide/plugins).

## Get it

Each [release](https://github.com/forinda/swala/releases) has Linux builds for x86_64 and aarch64 (glibc 2.31 or later):
an AppImage, a Debian package and an archive. [Installing](/guide/install) says how, checksums first; then
[Using swala](/guide/using).

## License

[MIT](https://github.com/forinda/swala/blob/main/LICENSE). Releases up to v0.1.0 are under MPL-2.0. What swala compiles
in keeps its own license.
