# Ibrion

A beginner-friendly programming language. One `.box` file can become a terminal script, a web app or an Android app.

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

## Try it in your browser

- [Playground](https://azeezibrahimt1-dot.github.io/Ibrion/playground.html): write code and preview it
- [Brainbox Player](https://azeezibrahimt1-dot.github.io/Ibrion/player.html): open and run a `.box` file

## Get the source and examples

Download `ibrion.zip` and extract it. Lessons are in `LEARN_IBRION.md`, sample apps in `examples/`.

With [Node.js](https://nodejs.org) installed, run these in the extracted folder:

```
node ibrion.js app.box
node ibrion.js app.box --web
node ibrion.js app.box --android myapp --pkg com.example.app
```

## Build an Android APK on GitHub

Open **Actions → Build APK → Run workflow**, then download `app` from the finished run. This builder is new and experimental.

## Status

Early and experimental. Many Android features have not been tested on a real phone. There is no iOS output and no `.bbl` compiler yet. Online features need your own Supabase or Firebase project.

Built with help from AI tools.

## Found a problem?

Open an issue with your `.box` code, what you expected and what happened.

## License

MIT, see `LICENSE`.
