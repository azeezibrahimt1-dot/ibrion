# Ibrion: what is built and what is still open (third audit, before the Kotlin output)

## Latest (2026-12-26): read this first

Already built: timers (`every`), dark mode, basic and Google fonts, checkboxes, dropdowns, tabs, links, design styles, offline pictures,
and on Android now drawing, swipes, sound and animations (checked against stand-ins, not yet on a phone).
Still open: iOS output, running `bare` code, a screen with up or down swipes does not scroll, and the Supabase login has not been tested against the live project.
Anything below that says otherwise is out of date.

Checked by running about 130 programs in the terminal engine and in web builds
(`node tests_web/parity_check.js`), plus the test folder, the web-page checks and the lessons.

## Built in the last two rounds

- **Standard library, 41 functions**, written once and shared by terminal programs and web pages:
  numbers (`abs round floor ceil sqrt power min max sum random`), text (`upper lower trim startsWith endsWith repeat replace split join`),
  lists/maps (`contains indexOf slice reverse sort keys values`), helpers that take a function (`map filter reduce any all`),
  dates (`today time now date formatDate addDays daysBetween`), and `type commas`.
- **Device features:** `camera.take()`, `location.get()`, `notify "..."` (each must be listed in `needs`).
- **Tables:** `find T order by field` (add `desc`).
- **Errors:** `finally`, and `catch` without a name.
- **Equality by value:** `[1, 2] == [1, 2]`.
- **Functions:** default inputs (`fn greet(name, hi = "Hello")`); functions can be used above where they are written, as calls or as values; calling a function that does not exist is caught before running.
- **Loops:** with position `for i, x in list`, with key and value `for k, v in map`.
- **Expressions:** `print a, b`, `1e3`, `x in list` / `x not in list`, `x = if a { 1 } else { 2 }`, `[1] + [2]`.
- **Lists and maps:** `list.insert(position, value)`, `map.remove(key)`, maps read and changed by text key (`m["a"]`).
- **Names:** letters such as ẹ, ọ, ú are allowed; the words `where text row column tap on input state` can be your own variable names; any reserved word can follow a dot or be a map key.
- **Text:** quotes allowed inside `{ }`.
- **Safety:** wrong-type maths, divide by zero, endless recursion (terminal programs handle tens of thousands of calls) and `none` all give clear errors in both the terminal and web builds, never a raw JavaScript error.

## Still open (none of these block the Kotlin output)

1. **Constants** such as `pi`. (Use `3.14159` for now.)
2. **Timers / waiting** (for example "do this after 2 seconds"). Not in the spec yet, and it needs a design for screens.
3. **Other reserved words** (`if for fn screen table find get save update delete request collect ...`) still cannot be variable names. Only the screen words listed above can.
4. **`bare` code** is checked but cannot run: the bare compiler is a later stage.
5. **Dates** have no time zones or "5 minutes ago" style text.
6. **A function that waits for the person** (a question or camera call inside it) cannot be passed to `map`/`filter` in web pages.
7. **Browser limit:** a web page can nest about ten thousand calls inside each other.

## Kotlin output (M6): where it stands

Files: `ibrion_kotlin.js` (the compiler), `ibrion_kotlin_std.js` (the 40 standard-library functions in Kotlin),
`test_kotlin.js` (comparison tests and Compose checks), `test_kotlin_suite.js` (your whole `tests/` folder).
Run: `node ibrion.js app.box --kotlin --pkg com.example.myapp`, then follow `ANDROID_STUDIO_STEPS.md`.

**Done and tested against real Kotlin:** the whole language (variables, `!` fixed values, functions with types and
default inputs, `if/elif/else`, `while`, all `for` forms, `break/continue`, lists, maps, `if` as a value, `try/catch/finally`,
`fail`, `import` and `import pkg`), the standard library, `table` (`save find update delete`, saved on the phone),
`collect/request` questions, `toast/notify`, `camera.take()`, `location.get()`, `request <device>`, `get`.
Screens as Jetpack Compose: `column row text button input list image if`, `state`, `saved state`, `manual state` with
`refresh()`, `routes/go/back`, screen inputs, `on android`.
Result: every runnable program in `tests/` prints exactly what the terminal version prints.

**Checked against the real Compose source (2026-12-20).** Every Compose and activity call the generated code uses
(`OutlinedTextField`, `AlertDialog`, `Button` + `ButtonDefaults.buttonColors`, `Text`, `TextStyle`, `Column`/`Row` + `Arrangement.spacedBy`,
`Alignment`, `Modifier.background/padding/fillMaxWidth/verticalScroll/systemBarsPadding`, `BackHandler`, `setContent`,
`ActivityResultContracts.TakePicturePreview/RequestPermission`, `mutableStateListOf`, `VisualTransformation.None`) was compared
with the public androidx source (main branch): names, parameters and types all match. Not covered by that check: the plain Android
phone calls (Toast, notifications, location, Base64, SharedPreferences) and the Gradle setup.

**Not checked on a real phone yet.** The Android parts (screens, camera, location, notify, saving) were compiled
against small stand-ins for Android, because there is no Android SDK in the test machine. Do the first real
Android Studio build before trusting them.

**Still open for Kotlin:**
1. ~~Real pictures~~ done in a whole project (`--android`, Coil 2.7.0). In a single pasted file the app still shows the picture's description.
2. **More styling:** styles work on text, button, input, column, row, list and image, with hex colors. Not yet: the tag form, fonts, reusable named styles, dark mode.
3. ~~A full Android project~~ done: `ibrion_android.js` (`--android folder`). Versions are copied from Google's sample app (AGP 9.5.3, Gradle 9.6.0,
   Kotlin 2.5.0, Compose 2026.12.00). Checked by `test_android_project.js` (files, XML, every `libs.*` name); Gradle itself has not run here.
4. **Camera photos** are small preview pictures, not full size. **Location** uses the last known position.
5. A question or device call inside a function passed to `map`/`filter`/`reduce` (or inside `a and b`) does not compile.
6. `on web` / `on ios` blocks are left out of the Android app (correct), but there is no iOS output yet.

## What the Swift output will need (M7)

- **Typing.** See Lesson 20 in `LEARN_IBRION.md`. Plan: Ibrion guesses a type wherever it can, and asks you to write one only where it cannot.
- **The standard library** needs a Swift version of each function. `ibrion_kotlin_std.js` is a working model to copy, and
  `tests/std_*.box` is the checklist: every program must print the same answers on every target.
- **Device features** need iOS code plus permission entries (the `needs` list already says which).
- **Exact rules to copy:** only `false` and `none` are "no"; `0` and `""` are true; `and`/`or` give back one of the two values;
  `==` compares by value; `"x" - 1` is an error; functions can be used above where they are written.
- **Waiting:** questions and device calls wait for the person: Swift needs async/await for these.

## Web pages without a compile step

`ibrion-browser.js` (see Lesson 23) runs Ibrion code that sits in a page. Not yet: `import` inside a page, more than one
screen app per page, and loading `src="app.box"` from a file opened straight from your computer.

## Newest language features (2026-12-20)

Done: `calc(...)` (maths with `**`, `÷`, `×`, constants; calc sizes in styles), special words as variables with `/e/`, long `!` / `?` comments.
Known limits:
- `calc(...)` must fit on one line (a line break inside it is an error). `calc` is a reserved word; to use it as a name write `let /e/calc = ...`.
- After `let /e/word`, the word is a variable for the rest of the file (not only in one block).
- `/e/` is not understood inside the `<text>` tag form yet.
- `input("question")` as a function (it appeared in the `/e/` example) does not exist: use `collect text name "question"`. Open question for Abdul.
- `print({request})`: `{request}` alone is not valid Ibrion (a map needs `name: value`). Open question for Abdul: should it mean "print request"?
