# Ibrion: the complete guide for writing .box code

Ibrion (version 0.1.0-alpha.1) is a beginner-friendly language. One `.box` file can become a terminal
program, a web app or an Android app. It is early software: write only what this guide shows, and do not
borrow syntax from JavaScript, Python, Swift or Kotlin.

- Playground: https://azeezibrahimt1-dot.github.io/ibrion/playground.html
- Repository: https://github.com/azeezibrahimt1-dot/ibrion (LEARN_IBRION.md has full lessons)

## Rules to follow first

1. Start an app file with the header `I ibrion I`, then `app "Name"`.
2. Blocks use braces `{ }`. A new line ends a statement. No semicolons are needed.
3. Write `elif`, never `else if`.
4. Only `false` and `none` count as "no". `0`, `""` and `[]` count as true.
5. A name written `!name` is fixed and can never change.
6. Lists start at position 0.
7. A function call has no space before the bracket: `add(1, 2)`.
8. `go` and `back` work only inside a screen (or a widget used on a screen).
9. Anything that can fail (cloud, `get`, `post`) goes inside `try { } catch e { }`.
10. Never put a secret or `service_role` key in a `.box` file.

## Header and comments

```
I ibrion I
# a one-line comment
! a long comment starts with "! " and ends at a line holding only "!"
!
```

Header options: `I ibrion strict I` (every variable and function needs a type), `I ibrion and share I`
(other files may import this one).

## Variables, values and text

```ibrion
price = 2000
!vat = 5
let city: text = "Osogbo"
items = ["soap", "bag"]
student = { name: "Abdul", age: 15 }
nothing = none
price += 500
print "Total: {price * vat / 100} in {city}"
print items[0], student.name, len(items)
```

Types: `number`, `text`, `bool`, `list`, `map`. Types are optional unless the file is strict.
`{ }` inside text inserts a value. `+` joins text and joins lists. `x in list` and `x not in list` test membership.

## Truthiness and decisions

```ibrion
score = 72
if score >= 80 {
  print "Great"
} elif score >= 70 {
  print "Pass"
} else {
  print "Try again"
}
kind = if score > 50 { "high" } else { "low" }
print kind
```

Compare with `== != < > <= >=`. Combine with `and`, `or`, `not`. `==` compares lists and maps by value.

## Loops

```ibrion
for i in 1 to 3 { print i }
for i in 3, 1 { print i }
for i in 1 to 10 step 3 { print i }
for fruit in ["mango", "pawpaw"] { print fruit }
for i, fruit in ["mango", "pawpaw"] { print "{i}: {fruit}" }
prices = { soap: 1500 }
for name, price in prices { print "{name} {price}" }
n = 3
while n > 0 {
  n -= 1
  if n == 1 { continue }
  print n
}
```

Ranges include both ends and count down when the first number is bigger. `break` leaves a loop.

## Functions and errors

```ibrion
fn total(price: number, qty = 1) -> number {
  return price * qty
}
print total(1500)
print total(1500, 3)
try {
  fail "boom"
} catch e {
  print "caught: {e}"
} finally {
  print "done"
}
```

Inputs with default values come last. `map`, `filter`, `reduce`, `any`, `all` take a function by name.

## Standard library

Numbers: `abs round floor ceil sqrt power min max sum random`. `random(6)` is 1 to 6.
Text: `upper lower trim replace split join startsWith endsWith repeat len str number`.
Lists and maps: `sort reverse slice contains indexOf keys values`, and `list.add(x)`, `list.insert(i, x)`, `map.remove(key)`.
Dates: `now() today() time() date(y, m, d) formatDate(d, "DD MMM YYYY") addDays(d, n) daysBetween(a, b)`.
Other: `type(x)`, `commas(n, places)`.
Maths: `sin cos tan` (radians), `ln`, `log10`.

## calc

Inside `calc(...)` only: `**` (power), `÷`, `×`, `pi`, `e`, `tau`, `phi`.

```ibrion
print calc(2 + 3 * 4)
print calc(2 ** 10)
print round(calc(pi * 3 ** 2), 2)
```

In styles, `calc` may mix sizes: `padding calc(2aw + 4b)`.

## Tables (local database)

`id` is added automatically. The four commands are `save`, `find`, `update`, `delete`.

```ibrion
table Orders {
  id: number
  item: text
  price: number
}
save Orders { item: "Soap", price: 1500 }
save Orders { item: "Bag", price: 4000 }
update Orders where price < 2000 { price: price + 100 }
delete Orders where item == "Bag"
for row in find Orders order by price desc { print "{row.id} {row.item} {row.price}" }
print len(find Orders where price > 1000)
```

## Screens, state, routes

- `screen Name { }` is a page. `screen Details(id: number) { }` takes inputs.
- `state x = 0` redraws the screen when it changes. `saved state` is kept after the app closes.
  `manual state` redraws only when you call `refresh()`.
- A `state` that starts with `find TableName` refreshes itself after that table changes.
- `routes { home: Home }` names screens. `go home`, `go Details(id: 5)`, `back`.
- `tabs { Home "Home" Settings "Settings" }` at the top level makes a bottom menu.

```ibrion
I ibrion I
app "Pages"

routes {
  home: Home
  details: Details
}

screen Home {
  state items = ["a", "b"]
  list items as it {
    button "{it}" on tap { go Details(name: it) }
  }
}

screen Details(name: text) {
  text "{name}" size 24
  button "Back" on tap { back }
}
```

## Widgets

| Widget | Form |
|---|---|
| text | `text "Hello {name}" size 24 bold` |
| button | `button "Save" on tap { ... }`, or `on press { ... } on release { ... }` |
| input | `input name placeholder "Name" required`, add `hidden` or `multiline` |
| image | `image "images/logo.png" alt "Logo"`, add `on tap { ... }` |
| list | `list items as it { ... }`, add `sideways` to scroll left and right |
| layout | `column { }`, `row { }`, `box { }` (inside `box`, children take `x` and `y`) |
| checkbox, switch | `checkbox agree "I agree"`, `switch news "News"` (bool state) |
| dropdown | `dropdown city ["Lagos", "Osogbo"]` (text state) |
| link | `link "Website" "example.com"` |
| media | `video url autoplay loop`, `audio url`, `webview "https://example.com"` |
| feeds | `pager posts as p { ... }`, `on bottom { ... }` |
| conditions | `if x > 0 { ... } else { ... }` between widgets |
| platform only | `on web { ... }`, `on android { ... }` |

Screen-level blocks (put directly inside `screen`): `every 1 { }` (timer; 0.014 is the smallest),
`swipe left { }` (also `right`, `up`, `down`), `receive room as m { }`.

Your own widget (top level; each input needs a type; it sees its inputs and global names only):

```ibrion
I ibrion I
app "Rows"

widget ItemRow(name: text, price: number) {
  row gap 10 {
    text name bold
    button "Buy N{price}" on tap { toast "Bought {name}" }
  }
}

screen Home {
  ItemRow("Soap", 500)
}
```

## Styles (words after a widget, on the same line)

`size bold color background padding margin gap width height radius center left right`
`font serif|sans|mono|cursive`, `border 2 green`, `shadow 8`, `gradient #10B981 #2563EB`,
`animate fade|slide|pulse|bounce|spin`, and `darkmode value` as its own line.
Colors: red green blue black white gray yellow orange purple pink brown, or `#RRGGBB` after `color` or `background`.
Sizes: a plain number or `b`; `aw` is percent of screen width; `ah` is percent of screen height.

## Device features (`needs`)

List what the app uses at the top, then call it inside `on tap`.

```ibrion
I ibrion I
app "Device"
needs camera "To take photos", location "To tag the place", notifications "To tell you", microphone "To record", contacts "To find friends"

screen Home {
  state photo = none
  state place = none
  state note = none
  state friends = []
  button "Photo" on tap { photo = camera.take() }
  button "Gallery" on tap { photo = gallery.pick() }
  button "Video" on tap { clip = camera.recordVideo() }
  button "Hold to talk" on press { microphone.start() } on release { note = microphone.stop() }
  button "Where" on tap { place = location.get() }
  button "Contacts" on tap { friends = contacts.list() }
  button "Notify" on tap { notify "Saved" }
  button "Ask camera" on tap { ok = request camera }
  button "Sound" on tap { sound "coin" }
  if photo != none { image photo }
  if note != none { audio note }
}
```

Also: `toast "text"`, `get "url"`, `post "url" { ... }`. Sounds: `"beep"`, `"coin"`, `"win"`, `"boom"` or a file address.
Asking questions at the top of a file: `collect text name "Your name?" required`,
`request text password "Password?"`. In terminal programs `input("Question?")` returns text.

## Offline mesh (Android only)

Nearby phones pass messages without internet (Bluetooth and Wi-Fi). Messages are not encrypted.

```
mesh.start("Ade")
mesh.send("Hello")
text "Phones: {mesh.peers()}"
text "{mesh.messages()}"
```

## Cloud (Supabase)

Connect once at the top with your own project address and publishable key:
`cloud.connect("https://YOUR-PROJECT.supabase.co", "YOUR-PUBLISHABLE-KEY")`

| Call | Purpose |
|---|---|
| `cloud.signup(email, password)`, `cloud.login(...)`, `cloud.logout()`, `cloud.myId()` | accounts |
| `cloud.sendCode(phone)`, `cloud.verifyCode(phone, code)` | phone login (needs an SMS provider) |
| `cloud.save(table, map)`, `cloud.find(table, order, limit, filter)`, `cloud.update(table, id, map)`, `cloud.delete(table, id)` | data; `"-score"` means highest first |
| `cloud.upload(file)` | returns a public address |
| `cloud.send(room, map)` with `receive room as m { }` | live rooms; public; at most about 10 a second |
| `cloud.listen(myName)`, `cloud.call(name)`, `cloud.videoCall(name)`, `cloud.answer()`, `cloud.hangup()`, `cloud.callStatus()`, `cloud.caller()` | calls; put `callvideo` where video should show |
| `cloud.enablePush()` | notifications while the app is closed |

## Canvas (2D drawing, positions 0 to 100)

Shapes: `circle x, y, r`, `rect x, y, w, h`, `line x1, y1, x2, y2`, `label x, y, "text"`,
`sprite "images/hero.png", x, y, w, h` (optional `frame 2 of 6`, `rotate angle`), `triangle`, `polygon`,
`cube x, y, size, turn, tilt`, `pyramid ...`, `world blocks, x, z, turn`, `camera x, y`.
`for` and `if` work inside (`for idx, item in list` too). Controls: `joystick jx, jy`.
Collision helpers: `hits(x1, y1, w1, h1, x2, y2, w2, h2)`, `physics`, `raycast`, `canSee`.

```ibrion
I ibrion I
app "Dots"

screen Home {
  state dots = [20, 50, 80]
  state x = 50
  swipe left { x = max(10, x - 10) }
  swipe right { x = min(90, x + 10) }
  canvas background #0F172A {
    for idx in 0 to len(dots) - 1 {
      circle dots[idx], 30, 5 color yellow
    }
    circle x, 70, 8 color green
    label 50, 10, "Swipe" color white
  }
}
```

## 3D (web and Android)

`scene3d` shows `.glb` models kept in a `models` folder next to the file.

```ibrion
I ibrion I
app "Three D"

screen Home {
  state trees = [[-3, 0], [3, -2]]
  state x = 0
  scene3d height 60ah {
    camera3d x, 7, 9 lookAt x, 1, 0
    light sun 45, 60
    model "models/floor.glb", 0, 0, 0
    model "models/player.glb", x, 0, 0 rotate 180
    for t in trees {
      model "models/crate.glb", t[0], 0, t[1]
    }
  }
  button "Right" on tap { x += 1 }
}
```

A solid is `[x, z, width, height, depth]`. Helpers: `floor3d(solids, x, z)`, `blocked3d(solids, x, y, z)`,
`hit3d(x, y, z, tx, ty, tz, reach)`, `bounce3d(speed, keep)`.
The web version must be served by a web server. Android does not paint a sky colour behind the scene.

## Imports

`import cart` loads `cart.box` (it must say `and share` in its header). `private fn` hides a name.
`import pkg name` loads a package from `packages/`.

## Working example: Counter

```ibrion
I ibrion I
app "Counter"

screen Home {
  state count = 0
  column center gap 12 padding 16 {
    text "Count: {count}" size 32 bold
    row gap 10 {
      button "+" on tap { count += 1 }
      button "-" on tap { count -= 1 }
    }
    button "Reset" on tap { count = 0 }
  }
}
```

## Commands

```
node ibrion.js app.box                  # run in the terminal
node ibrion.js app.box --web            # make app.html
node ibrion.js app.box --android out --pkg com.example.app   # Android project
node ibrion.js --test tests             # run the tests
```

## Not available

No classes, no `else if`, no `=>` arrow functions, no `const`/`var`, no `===`, no `null`/`undefined`
(use `none`), no semicolon style, no iOS output.
