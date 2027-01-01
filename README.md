<p align="center"><img src="images/ibrion_banner.png" alt="Ibrion Programming Language Logo" width="420"></p>

# Ibrion

![Ibrion CI Tests](https://github.com/azeezibrahimt1-dot/ibrion/actions/workflows/test.yml/badge.svg)

A beginner-friendly programming language. One `.box` file can become a terminal program, a web app or an Android app.

**[Try it in the Playground](https://azeezibrahimt1-dot.github.io/ibrion)** · [Brainbox Player](https://azeezibrahimt1-dot.github.io/ibrion/player.html)

This is `v0.1.0-alpha.1`: early and experimental.

## The I⁺ logo

**I** is for Ibrahim, and **+** is for the *ion* in Ibrion.

## 10-second example

```
I ibrion I
app "Counter"

screen Home {
  state count = 0
  column {
    text "Count: {count}"
    button "Add" on tap { count += 1 }
  }
}
```

## Command line

You need [Node.js](https://nodejs.org) 20 or newer.

```
git clone https://github.com/azeezibrahimt1-dot/ibrion.git
cd ibrion
node ibrion.js app.box
node ibrion.js app.box --web
node ibrion.js app.box --android myapp --pkg com.example.app
npm test
```

Lessons are in [`LEARN_IBRION.md`](LEARN_IBRION.md) and sample apps in [`examples/`](examples).

## For AI assistants

Point your assistant at <https://azeezibrahimt1-dot.github.io/ibrion/llms.txt> before asking it to write Ibrion.
The same guide is in [`SKILL.md`](SKILL.md). In the Playground, **Copy AI Guide** copies it with a ready-made instruction.

## Android APKs on GitHub

Open **Actions → Build APK → Run workflow**, then download `app` from the finished run.
**Build Arena APK** publishes the 3D arena under Releases.

## Status

Many Android features have not been tested on a real phone. There is no iOS output and no `.bbl` compiler yet.
Online features need your own Supabase or Firebase project.

Built with help from AI tools.

## Found a problem?

Open an issue with your `.box` code, what you expected and what happened.

## License

MIT, see `LICENSE`.
