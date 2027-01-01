# Learn Ibrion

A step-by-step course for Abdul Azeez Ibrahim. Every example here is checked by a script (`node check_lessons.js`), so what you read is what really happens.

**How to use this course**

- Do one lesson at a time. Type the example yourself, run it, then do the **Try it** exercises.
- Run a file with `node ibrion.js myfile.box`. Or paste code into the playground (`playground.html`) and press Run.
- Ibrion files end in `.box`. Lines starting with `#` are comments: the computer ignores them.

---

## Lesson 1: Your first program

`print` shows something on the screen. Text goes inside double quotes.

```ibrion
print "Hello, Nigeria!"
print 2 + 3
```

```output
Hello, Nigeria!
5
```

**Try it:** print your name, then print your age plus 10.

---

## Lesson 2: Variables

A variable is a name that holds a value. Write the name, `=`, then the value. You can change it later.

```ibrion
price = 2000
print price
price = 2500
print price
```

```output
2000
2500
```

**Fixed values.** Put `!` before the name and it can never change. Use it for things that must stay the same.

```ibrion
!vat = 5
print vat
vat = 7
```

```output
ERROR: [Line 3] 'vat' is fixed (marked with '!') and cannot change.
```

Notice that `5` was not printed. Ibrion checks the whole file first, finds the broken rule on line 3, and refuses to run anything. The message tells you the line and why.

**Try it:** make a fixed value called `school` and try to change it.

---

## Lesson 3: Numbers and math

Use `+ - * /`. Use `%` to get the remainder after dividing. Use brackets to choose what happens first.

Where you put a space matters with brackets. This is a rule you will meet again with functions:

- `print (1 + 2) * 3` **with** a space: `print` is a statement and prints the whole calculation.
- `print(1 + 2)` **without** a space: `print` is a function call.
- `add(1, 2)` and `add (1, 2)` both call `add`. Only `print` is special: `print (1 + 2) * 3` prints 9.

```ibrion
print 10 + 5 * 2
print (10 + 5) * 2
print 17 % 5
print 10 / 4
```

```output
20
30
2
2.5
```

Big and small numbers can be written with `e`: `1e3` is 1000 and `2.5e-2` is 0.025.

**Try it:** a bag costs 4000 and you buy 3. Print the total. Then print how many full 1000s fit in 3500 (hint: you can use `%`).

---

## Lesson 4: Text with values inside

Put any value in `{ }` inside text and Ibrion fills it in. You can even do math inside the braces.

```ibrion
name = "Abdul"
price = 2000
vat = 5
print "Hello, {name}!"
print "VAT: {price * vat / 100}"
print "Name has {name.length} letters"
```

```output
Hello, Abdul!
VAT: 100
Name has 5 letters
```

Join text with `+`:

```ibrion
print "Good " + "morning"
```

```output
Good morning
```

You can print several things at once with commas. They are shown with a space between:

```ibrion
print "Total:", 4000 * 3, "naira"
```

```output
Total: 12000 naira
```

**Try it:** print a sentence with your name and your favourite number inside it.

---

## Lesson 5: Decisions

`if` runs code only when something is true. Add `elif` (never `else if`) for more choices, and `else` for everything else. Compare with `== != < > <= >=`. Join conditions with `and`, `or`, `not`.

```ibrion
score = 72
if score >= 80 {
  print "Great"
} elif score >= 70 {
  print "Pass"
} else {
  print "Try again"
}

age = 15
if age >= 13 and age < 18 {
  print "teenager"
}
```

```output
Pass
teenager
```

An `if` can also **give back a value**. It must have an `else`:

```ibrion
age = 15
kind = if age >= 18 { "adult" } else { "child" }
print kind
print "You are " + if age >= 13 { "a teenager" } else { "young" }
```

```output
child
You are a teenager
```

**Try it:** write grades A, B, C and F for a score.

---

## Lesson 6: Loops

`while` repeats while something is true.

```ibrion
count = 3
while count > 0 {
  print count
  count = count - 1
}
```

```output
3
2
1
```

`for` counts for you. Use `to`, or a comma. It counts down by itself if the first number is bigger.

```ibrion
for i in 1 to 3 {
  print i
}
for i in 3, 1 {
  print i * 10
}
```

```output
1
2
3
30
20
10
```

`break` stops a loop. `continue` skips to the next round.

```ibrion
for i in 1, 10 {
  if i == 2 { continue }
  if i == 5 { break }
  print i
}
```

```output
1
3
4
```

Need the position too? Write two names before `in`: the first is the position (starting at 0), the second is the item.

```ibrion
for i, fruit in ["mango", "pawpaw"] {
  print "{i}: {fruit}"
}
```

```output
0: mango
1: pawpaw
```

**Try it:** print the 7 times table up to 7 x 12.

---

## Lesson 7: Lists

A list holds many values in order. The first position is **0**, not 1.

```ibrion
items = ["soap", "bag", "pen"]
items.add("book")
print items.length
print items[0]
print items
for item in items {
  print "I have a {item}"
}
```

```output
4
soap
[soap, bag, pen, book]
I have a soap
I have a bag
I have a pen
I have a book
```

More list tools:

```ibrion
l = [1, 3]
l.insert(1, 2)
print l
print l + [4, 5]
print 3 in l
print 9 not in l
```

```output
[1, 2, 3]
[1, 2, 3, 4, 5]
true
true
```

- `l.insert(position, value)` puts a value in at that position.
- `+` joins two lists into a new one.
- `x in list` asks "is it in there?". It also works for text (`"a" in "cat"`) and maps (`"key" in map`).

**Try it:** make a list of five foods and print the last one.

---

## Lesson 8: Maps

A map holds named values. Use it to describe one thing.

```ibrion
student = { name: "Abdul", age: 15 }
print student.name
student.age = 16
print "{student.name} is {student.age}"
```

```output
Abdul
Abdul is 16
```

Go through every key and value with two names before `in`. `remove` takes a key out and gives back its value:

```ibrion
prices = { soap: 1500, bag: 4000 }
for name, price in prices {
  print "{name} costs {price}"
}
print prices.remove("soap")
print prices
```

```output
soap costs 1500
bag costs 4000
1500
{"bag":4000}
```

**Try it:** make a map for a product with a name and a price.

---

## Lesson 9: Functions

A function is a recipe you can use again. `fn` makes one, `return` gives back an answer. Use it like this: `total(1500, 3)`. Write the type of each input (`number`, `text`, `bool`) and of the answer after `->`.

```ibrion
fn total(p: number, q: number) -> number {
  return p * q
}
print total(1500, 3)
print "Total: {total(200, 4)}"
```

```output
4500
Total: 800
```

Types are optional. Leave them out and Ibrion checks while the program runs.

```ibrion
fn greet(who) {
  return "My name is {who}"
}
print greet("Abdul")
```

```output
My name is Abdul
```

An input can have a **default value**, used when you do not give one. Inputs with a default come last, and a default may use the inputs before it:

```ibrion
fn price(item, qty = 1, discount = 0) {
  return item * qty - discount
}
print price(1500)
print price(1500, 3)
print price(1500, 3, 200)
```

```output
1500
4500
4300
```

**Try it:** write a function that gives back the area of a rectangle.

---

## Lesson 10: Mistakes caught before running

If you wrote a type, Ibrion checks it **before** the program starts, so nothing runs with a mistake in it.

```ibrion
fn add(a: number, b: number) -> number {
  return a + b
}
print "this never prints"
print add("wrong", 5)
```

```output
ERROR: [Line 5] Argument 'a' of 'add' expects number, got text
```

Put `strict` on the first line and every variable and function needs a type:

```ibrion
strict
x = 5
```

```output
ERROR: [Line 2] This file is 'strict', so 'x' needs a type. Write: x: number = ...
```

**Try it:** break a rule on purpose and read the message. Learning to read errors is a real skill.

---

## Lesson 11: When things go wrong: try, catch, fail

`fail` stops with your own message. `try` and `catch` let the program recover.

```ibrion
try {
  fail "boom"
} catch e {
  print "caught: {e}"
}
print "still running"
```

```output
caught: boom
still running
```

`catch` does not need a name if you do not care about the message. `finally` runs **always**, whether there was an error or not. Use it to tidy up.

```ibrion
try {
  fail "network down"
} catch {
  print "something went wrong"
} finally {
  print "always runs"
}
```

```output
something went wrong
always runs
```

**Try it:** write a function that fails if the number it gets is negative, and catch it.

---

## Lesson 12: The standard library

Ready-made helpers. They are plain functions: `abs(-3)`.

**Numbers**

```ibrion
print abs(-3)
print round(2.567, 2)
print floor(2.9)
print ceil(2.1)
print sqrt(16)
print power(2, 10)
print min(4, 2)
print max([3, 9, 5])
print sum([1, 2, 3])
print random(6) >= 1
```

```output
3
2.57
2
3
4
1024
2
9
6
true
```

`random(6)` is a whole number from 1 to 6. `random(5, 10)` is 5 to 10. `random()` is between 0 and 1.

**Text**

```ibrion
print upper("ab") + lower("CD")
print "[" + trim("  hi  ") + "]"
print replace("a-b-c", "-", "+")
print split("a,b,c", ",")
print join(["a", "b", "c"], " / ")
print startsWith("hello", "he")
print endsWith("hello", "llo")
```

```output
ABcd
[hi]
a+b+c
[a, b, c]
a / b / c
true
true
```

**Lists, text and maps**

```ibrion
nums = [3, 1, 2]
print sort(nums)
print nums
print reverse(nums)
print slice(nums, 0, 2)
print contains(nums, 2)
print indexOf(nums, 2)
m = { a: 1, b: 2 }
print keys(m)
print values(m)
```

```output
[1, 2, 3]
[3, 1, 2]
[2, 1, 3]
[3, 1]
true
2
[a, b]
[1, 2]
```

`sort` and `reverse` give you a **new** list. The old one does not change.

**Other helpers**

```ibrion
print type(5)
print type("x")
print commas(1234567)
print commas(1234.567, 2)
print len(today())
print len(time())
print now() > 0
```

```output
number
text
1,234,567
1,234.57
10
5
true
```

- `type(x)` says `number`, `text`, `bool`, `list`, `map`, `none` or `function`.
- `commas(n)` puts commas in a big number (good for naira amounts).
- `today()` is like `2026-12-18`, `time()` is like `14:30`, `now()` is a big number for "right now".
- `len(x)`, `str(x)` and `number(x)` still work too.

You can use quote marks inside `{ }` in text:

```ibrion
names = ["Ade", "Bisi"]
print "Team: {join(names, ", ")}"
```

```output
Team: Ade, Bisi
```

If you name your own variable or function `sum` or `max`, yours wins.

**Lists and maps compare by value**, so `[1, 2] == [1, 2]` is true:

```ibrion
print [1, 2] == [1, 2]
print { a: 1 } == { a: 2 }
print 1 == "1"
```

```output
true
false
false
```

A map can also be read and changed with a text key:

```ibrion
prices = { soap: 1500 }
item = "soap"
print prices[item]
prices["bag"] = 4000
for name in keys(prices) {
  print "{name}: {prices[name]}"
}
```

```output
1500
soap: 1500
bag: 4000
```

**Doing something with every item.** `map`, `filter`, `reduce`, `any` and `all` take one of your own functions:

```ibrion
fn double(n) {
  return n * 2
}
fn isBig(n) {
  return n > 2
}
fn add(a, b) {
  return a + b
}
nums = [1, 2, 3]
print map(nums, double)
print filter(nums, isBig)
print reduce(nums, add, 0)
print any(nums, isBig)
print all(nums, isBig)
```

```output
[2, 4, 6]
[3]
6
true
false
```

Give the function by name, with no brackets. `reduce` also needs a starting value (here 0).

**Dates.** A date is a number (milliseconds), like `now()` gives. Make one with `date(year, month, day)`, show it with `formatDate`:

```ibrion
d = date(2026, 12, 25)
print formatDate(d)
print formatDate(d, "dddd, DD MMM YYYY")
print formatDate(addDays(d, 10))
print daysBetween(date(2026, 12, 18), d)
print repeat("=", 5)
```

```output
2026-12-25
Friday, 25 Dec 2026
2027-01-04
7
=====
```

In `formatDate`: `YYYY` year, `MMMM` month name, `MMM` short month, `MM` month number, `DD` day, `dddd` weekday name, `ddd` short weekday, `HH:mm:ss` time.

**Try it:** ask for a sentence, then print it in capitals, how many words it has (use `split`), and the words sorted.

---

## Lesson 13: Tables (a small database)

A `table` stores many rows. `id` is added for you. Use `save`, `find`, `update` and `delete`.

```ibrion
table Orders {
  id: number
  item: text
  price: number
}
save Orders { item: "Soap", price: 1500 }
save Orders { item: "Bag", price: 4000 }
save Orders { item: "Pen", price: 200 }

update Orders where price < 2000 { price: price + 100 }
delete Orders where item == "Bag"

rows = find Orders
for r in rows {
  print "{r.id} {r.item} {r.price}"
}
big = find Orders where price > 1000
print big.length
```

```output
1 Soap 1600
3 Pen 300
1
```

Put rows in order with `order by` (add `desc` for biggest first). Count rows with `len(...)`:

```ibrion
table Scores {
  id: number
  name: text
  points: number
}
save Scores { name: "Ade", points: 40 }
save Scores { name: "Bisi", points: 90 }
save Scores { name: "Chi", points: 65 }

for r in find Scores order by points desc {
  print "{r.name}: {r.points}"
}
print len(find Scores where points > 50)
```

```output
Bisi: 90
Chi: 65
Ade: 40
2
```

**Try it:** make a `Students` table with a name and a score, then find everyone above 50, best first.

---

## Lesson 14: Asking the user

Three ways to ask. In each one you say the type, the name, and the question.

- `collect` asks for any type. The answer stays until the program closes.
- `request` is the same, but the typing is hidden and the answer is forgotten when the app is minimised or closed. Use it for passwords.
- Add `required` and the answer can't be empty and can't be skipped.

```ibrion answers=Abdul;
collect text who "What is your name?" required
print "Nice to meet you, {who}!"
```

```output
Nice to meet you, Abdul!
```

When the answer is empty and the question is `required`, it asks again:

```ibrion answers=;Abdul
collect text who "Name?" required
print "Hi {who}"
```

```output
'who' is required. Please answer.
Hi Abdul
```

`collect number age "Age?"` gives a number, `collect bool ok "Sure?"` gives true or false.

**Try it:** ask for two numbers and print their sum.

---

## Lesson 15: Files and sharing

Every file can start with a **header** that says what it is:

```text
I ibrion I
I ibrion bare and share I
I ibrion strict and share I
```

The header starts and ends with `I`, and `and` joins the options:

- `ibrion` is the language (always first).
- `bare` means the file may only use things that need no operating system. Needed later for the kernel and OS.
- `strict` means every variable and function needs a type.
- `share` means other files may import this file.

A file without `share` is private and cannot be imported. Inside a shared file you can still hide one thing with `private`:

```text
# cart.box
I ibrion and share I

private fn tax(p: number) -> number {
  return p * 7 / 100
}

fn total(p: number, q: number) -> number {
  return p * q + tax(p * q)
}
```

```text
# main.box
I ibrion I
import cart
print cart.total(1000, 2)    # works
print cart.tax(1000)         # error: 'tax' in module 'cart' is private
```

Packages (folders with a `package.box`) are imported with `import pkg name`.

---

## Lesson 16: Screens (your first app)

A `screen` is one page of an app. `state` is a value the screen watches: when it changes, the screen updates itself. Use `column` and `row` to place things.

```ibrion screen
I ibrion I
app "Counter"

screen Home {
  state count = 0

  column {
    text "Count: {count}"
    row {
      button "+" on tap { count = count + 1 }
      button "-" on tap { count = count - 1 }
    }
  }
}
```

Build it with `node ibrion.js counter.box --web`, then open `counter.html`. Or paste it in the playground and press **Preview Screen**.

**Try it:** add a **Reset** button that sets `count = 0`.

---

## Lesson 17: More on screens

Widgets: `text`, `button`, `input`, `image`, `list`, `if`. An `input` is tied to a state: whatever the person types lands in it as they type. Add `required` to mark it red while empty.

```ibrion screen
I ibrion I
app "Shopping"

routes {
  home: Home
  about: About
}

screen Home {
  state item = ""
  state items = []

  column {
    input item placeholder "Add an item" required
    button "Add" on tap {
      items.add(item)
      item = ""
    }
    list items as it {
      text "- {it}"
    }
    button "About" on tap { go about }
  }
}

screen About {
  column {
    text "A tiny shopping list"
    button "Back" on tap { back }
  }
}
```

- `routes { }` names every screen in one place. `go about` moves to a screen, `back` returns.
- Questions can be asked at the top of the file, inside functions, and inside button taps.

**Device features.** List what the app uses at the top with `needs`, then use it inside a button tap:

```ibrion screen
I ibrion I
app "Scanner"
needs camera "To scan receipts", location "To tag the place", notifications "To tell you when it is done"

screen Home {
  state photo = none
  state place = { lat: 0, lng: 0 }

  column {
    button "Take photo" on tap { photo = camera.take() }
    button "Where am I" on tap { place = location.get() }
    button "Tell me" on tap { notify "Receipt saved" }
    text "Photo: {type(photo)}"
    text "Latitude: {place.lat}"
  }
}
```

- `camera.take()` opens the camera and gives back the photo (or `none` if cancelled).
- `location.get()` gives back `{ lat, lng }` (or `none`).
- `notify "text"` shows a notification (or a message on the screen if notifications are not allowed).
- If the code uses a feature that is not in `needs`, the build stops and tells you what to add.

```ibrion screen
I ibrion I
app "Hello"
collect text who "What is your name?" required

screen Home {
  column {
    text "Hello, {who}!"
  }
}
```

The screen appears after the person answers.

---

## Lesson 18: Putting it online

Build your app into one `.html` file: `node ibrion.js myapp.box --web`. That file runs in any browser, and you can publish it for free on GitHub Pages from a PC.

The playground (`playground.html`) is built from the engine itself. After you change `ibrion.js`, run `node build_playground.js` so the playground gets the change.

---

## Lesson 19: Reserved words, and what Ibrion cannot do yet

Some words have a special job in Ibrion (`if`, `for`, `fn`, `screen`, `table`, `find`, `get`, ...). A few of them only matter in one place, so you can use them as your own names (Lesson 26 shows how to use other special words too): `where`, `text`, `row`, `column`, `tap`, `on`, `input`, `state`.

```ibrion
where = "Lagos"
text = "hello"
print where, text
```

```output
Lagos hello
```

Be clear with yourself about the edges:

- Ibrion makes web apps and Android apps (Lesson 21). iPhone (Swift) output is not built yet.
- `bare` files are checked but cannot run yet: the bare compiler is a later stage.
- Functions can call themselves tens of thousands of times in a terminal program. In a browser the limit is lower (about ten thousand).

---

## Lesson 20: Types, and why Kotlin and Swift care

A **type** says what kind of thing a value is: a `number`, some `text`, a `bool` (true or false), a `list`, a `map`.

Think of a **box with a label**. Kotlin and Swift (the languages Android and iPhone apps are written in) are *fully typed*: every box must have a label, and the label can never change. A box labelled "number" can only ever hold a number. If you try to put text in it, the app will not even build.

Ibrion is *gradual*: you may leave the label off, or write it.

**1. Ibrion guesses.** After `age = 15` it already knows `age` holds a number, so it protects you even without a label:

```ibrion
age = 15
age = "fifteen"
```

```output
ERROR: [Line 2] Type mismatch: 'age' is number, cannot assign text.
```

**2. Where it cannot guess, the value is "any".** A function input with no label could receive anything, so Ibrion just lets it through:

```ibrion
fn echo(x) {
  return x
}
print echo(5)
print echo("five")
```

```output
5
five
```

**3. You can add the label yourself** to close the gap. Then Ibrion checks it before the program runs:

```ibrion
fn echo(x: number) {
  return x
}
print echo("five")
```

```output
ERROR: [Line 4] Argument 'x' of 'echo' expects number, got text
```

When Ibrion later writes the Kotlin or Swift for your app, every box needs a label. Where Ibrion guessed or you wrote one, it uses it. Where the value is "any", it must use a catch-all label (`Any` in Kotlin), and then the generated app has to check the value each time it is used. That works but it is slower and less safe, so the plan is: **guess as much as possible, and ask you to write a type only where Ibrion cannot guess.**

You can try this strictness today: put `strict` on the first line and Ibrion will make you label every variable and function.

**Try it:** take one of your programs, add `strict` to the first line, and add the types it asks for.

---

## Lesson 21: Your app on an Android phone

Ibrion can write the Android code for you. You write Ibrion; Ibrion writes Kotlin; Android Studio builds the app.

```
node ibrion.js myapp.box --kotlin --pkg com.example.myapp
```

This writes `myapp.kt`. Then, in Android Studio (free), make a **New Project > Empty Activity** with the package name
`com.example.myapp`, replace everything in `MainActivity.kt` with `myapp.kt`, and press Run. The full steps are in
`ANDROID_STUDIO_STEPS.md`. You never edit the Kotlin by hand: change the `.box` file and compile again.

What turns into what:

| You write | Android gets |
|---|---|
| `state count = 0` | a Compose state value that redraws the screen when it changes |
| `saved state name = "Ade"` | the same, and the value is kept in the phone after the app closes |
| `table Cards { ... }` | a table of rows, saved on the phone after every change |
| `button "Next" on tap { ... }` | a Material button |
| `collect text who "Name?"` | a question box on the screen (the app waits for the answer) |
| `camera.take()`, `location.get()` | the phone camera and location, after asking permission |
| `go details` / `back` | moving between screens (the Back button works too) |

**A whole project instead of a pasted file:** `node ibrion.js myapp.box --android myproject --pkg com.example.myapp` writes a complete
Android project (Gradle files, manifest, your app). In Android Studio choose **Open**, pick the folder, and press Run. In this form
`image` shows real pictures (from a web address or a `camera.take()` photo), because Ibrion adds the Coil library for you.

Each feature you use that needs a permission (camera, location, notifications, internet for `get`) is listed in
a comment at the top of the Kotlin file, with the exact line to add to `AndroidManifest.xml`.

A complete small app to start from: `examples/jamb_flashcards.box` (a table, two screens, `saved state`, inputs).

**What it cannot do yet:** custom fonts, dark mode, or run on iPhone. Real pictures need the whole project form (`--android`).
See `MISSING_FEATURES.md`.

**Try it:** compile `examples/jamb_flashcards.box`, put it on your phone, then change one card in the table and add a
second subject screen.

---

## Lesson 22: Making your app look good (styles)

A style is a few words after a widget, on the same line. It is the same idea as CSS, but there is no separate file.

```
text "Hello" size 24 bold color blue
button "Save" background green color white padding 8 on tap { ... }
column padding 16 gap 12 background gray center { ... }
```

| Word | Works on | What it does |
|---|---|---|
| `size 24` | text, button, input | letter size |
| `bold` | text, button, input | thick letters |
| `color blue` | text, button, input | letter color |
| `background gray` | text, button, input, column, row, list | background color |
| `padding 16` | text, button, input, column, row, list | space inside the edge |
| `gap 12` | column, row, list | space between the things inside |
| `center` `left` `right` | text, input, column, row | where things sit |

**Colors:** red, green, blue, black, white, gray, yellow, orange, purple, pink, brown. The same color looks the same on a web page and on an Android phone.

**Sizes.** A plain number and a number with `b` are the same: `size 19` and `size 19b`. The unit `b` is Ibrion's own: 1b is 1.02 px on a web page and 1.02 dp (1.02 sp for letters) on an Android phone.
Two more units follow the screen, so one app fits every phone:

- `50aw` means 50% of the device **w**idth (`100aw` is the full width).
- `10ah` means 10% of the device **h**eight.

```
text "Big title" size 8aw
column padding 3aw gap 2ah { ... }
input name size 18 padding 6 placeholder "Your name"
list items as item gap 8 background gray { ... }
```

A size with a unit only works inside a style. `x = 5aw` is an error. `size`, `padding` and `gap` cannot be negative.

Hex colors and picture sizes are in Lessons 34 and 35.

**Not yet:** styles in the tag form (`<text>`); named styles you can reuse (like a CSS class). Fonts and dark mode are in Lesson 42.

**Try it:** open `examples/jamb_flashcards.box`, change the size of the question, and give the Next button a new color.

---

## Lesson 23: Ibrion inside a web page (no compile step)

You do not have to turn your `.box` file into an `.html` file first. Put the Ibrion engine on the page once, and write
your Ibrion code right in the page:

```html
<script src="ibrion-browser.js"></script>
<script type="text/ibrion">
  app "Counter"
  screen Home {
    state count = 0
    column {
      text "Count: {count}" size 28 bold
      button "+" on tap { count = count + 1 }
    }
  }
</script>
```

Or keep your code in its own file and load it: `<script type="text/ibrion" src="app.box"></script>`.

- `ibrion-browser.js` is made from `ibrion.js` by `node build_browser.js`. Run that again after you change the engine, and
  `node build_browser.js --check` tells you if it is out of date.
- A program with no screen just shows what it prints.
- A mistake in your code shows as a red "Ibrion error" on the page, with the line number.
- Saved values and tables work (the browser keeps them).
- `import` does not work in a page yet. Use one script, or the older way: `node ibrion.js app.box --web`.
- `src="app.box"` needs the page to be on a web address (like GitHub Pages). A file opened from your computer can block it, so
  use the inline form when you test locally.

Why this works: the browser only runs HTML, CSS and JavaScript, so a page always exists in the end. Ibrion's engine builds that page
in the browser, so you never make or touch the HTML yourself. A phone app (Kotlin) never goes through HTML at all.

**Try it:** open `examples/counter_page.html` in a browser, then change the colors of the buttons in the page.

---

## Lesson 24: A whole app: the expense tracker

`examples/expense_tracker.box` is a complete app in about 60 lines. Read it top to bottom; every part is something you already learned.

| Part | What it does | Lesson |
|---|---|---|
| `table Expenses { ... }` | keeps the rows on the phone | tables |
| `fn amountOf(e) { return e.amount }` | a function we hand to `map` | functions, standard library |
| `state total = sum(map(find Expenses, amountOf))` | adds up every amount | standard library |
| `commas(total, 2)` | shows 13000.5 as 13,000.50 | standard library |
| `list expenses as e { ... }` | one row per expense | screens |
| `delete Expenses where id == e.id` | removes the row you tapped | tables |
| `try { let value = number(amount) ... } catch { ... }` | refuses text like "abc" | errors |
| `go add` / `back` | two screens | routes |

Two ideas worth noticing:
- A state that starts with `find` refreshes itself after the table changes (Lesson 29). The example file may still set it by hand, which is also fine.
- `input amount` always gives text, so the app turns it into a number with `number(amount)`. That is where "abc" is caught.

**Try it:** add a `category` field (text) to the table and the form, and show it in the list.

---

## Lesson 25: calc, maths the way you learned it in school

Put any sum inside `calc( ... )` and Ibrion follows the rules of maths: brackets first, then powers, then times and divide, then plus and minus.
Inside `calc` you also get three extra signs and some constants that normal code does not have.

```ibrion
print calc(2 + 3 * 4 - (2 ** 2))
print calc(10 ÷ 4)
print calc(6 × 7)
print calc(-2 ** 2)
print calc(2 ** 3 ** 2)
print round(calc(pi * 2), 2)
```

```output
10
2.5
42
-4
512
6.28
```

| In `calc` | Meaning |
|---|---|
| `**` | power: `2 ** 3` is 8. It goes from the right: `2 ** 3 ** 2` is `2 ** 9`. |
| `÷` | divide (the same as `/`) |
| `×` | times (the same as `*`) |
| `pi` `e` `tau` `phi` | 3.14159..., 2.71828..., 2 times pi, and the golden ratio 1.618... |

- `-2 ** 2` is **-4**, like in maths (the power is done before the minus). Write `(-2) ** 2` to get 4.
- If you have your own variable called `e` (or `pi`...), your variable wins inside `calc`.
- `**`, `÷` and `×` only work inside `calc(...)`. Outside, Ibrion tells you so.
- A power with no real answer, like `calc((-8) ** (1 ÷ 3))`, is an error. Dividing by zero is an error too.
- You can also use `calc` inside text: `"{calc(1 + 2 ** 3)}"` gives 9.

**calc for sizes.** In a style, `calc` mixes sizes. A plain number counts as `b`.

```ibrion screen
screen Home {
  column padding calc(2aw + 4b) gap calc(10ah / 2) {
    text "Big" size calc(2 * (1aw + 4))
    text "Wide" padding calc(100aw - 2b)
  }
}
```

You can add and subtract sizes, and multiply or divide a size by a plain number. You cannot multiply two sizes, or use variables.
On a web page it becomes CSS `calc(100vw - 2.04px)`; on Android it becomes the same sum in dp.

**Try it:** print the area of a circle with radius 3: `calc(pi * 3 ** 2)`.

---

## Lesson 26: special words as variable names

The easy way: give the word a value with `=`. The plain word keeps its normal job, and `{word}` (no spaces inside) means your variable.

```ibrion
get = 5
print {get}
print {get} + 1
get = {get} + 10
print "Got {get}"
```

```output
5
6
Got 15
```

The name on the left of `=` needs no braces. A few words stay special: `if`, `else`, `while`, `for`, `in`, `return`, `let`, `import`, `private`, `try`, `catch`, `finally`, `break`, `continue`, `delete`, `true`, `false`, `none`.

The older way, `/e/`, still works. It turns the plain word into your variable, so the word loses its normal job:

Write `/e/` in front, and declare the name with `let`:

```ibrion
let /e/request = "what do you need"
request = "I am smart"
request = "who is this"
print(request)
print "Said: {request}"
```

```output
who is this
Said: who is this
```

- The first time you must write `let /e/word = ...`. Using `/e/word` without declaring it gives an error that tells you how.
- After the `let`, write just `word`. It is a normal variable from there to the end of the file.
- It also works for a map key: `{ /e/text: 5 }`, and for names inside functions.
- Choose carefully: after `let /e/print = 5`, the `print` statement no longer works in that file, because `print` is your variable now.
- `/e/` right after a value is still dividing: `8 /e/ 2` is 8 divided by the variable `e`, divided by 2.

---

## Lesson 27: long comments with ! or ?

`#` comments one line. For many lines, start a line with `!` (or `?`) and a space, and finish with a line that has only that sign:

```ibrion
print "start"
! This is a comment.
   print "nothing in here runs"
   it can be as long as you like
!
? A question mark works the same way.
  The comment ends at a line with only ?
?
print "end"
```

```output
start
end
```

- The opening sign must be the first thing on its line, followed by a space. (`!vat = 5` is still a fixed value, because there is no space.)
- A comment that begins and ends on the same line also works: `! like this !`.
- The `!` comment ends only at a line with `!`, and the `?` comment only at a line with `?`.
- If you forget to close it, Ibrion says where the comment started. Line numbers in error messages still count the comment lines.

---

## Lesson 28: `let` and typed variables

`let` says "this is a new variable". Using `let` twice on one name is an error. A type can be written after the name.

```ibrion
let city = "Osogbo"
let population: number = 5
score: number = 10
population = population + 1
print city, population, score
```

```output
Osogbo 6 10
```

`str` turns a value into text, `number` turns text into a number, and `len` counts.

```ibrion
print str(5) + str(6)
print number("5") + number("6")
print len("soap")
```

```output
56
11
4
```

---

## Lesson 29: live tables (screens refresh themselves)

A state that starts with `find` is read again after `save`, `update` or `delete` on that table. You do not need to set it yourself.

```ibrion screen
app "Shop"
table Sales {
  id: number
  item: text
}
screen Home {
  state records = find Sales
  column {
    text "Sales: {records.length}"
    button "Add" on tap { save Sales { item: "Soap" } }
  }
}
```

If a button gives the state a **different** value (such as `records = find Sales where id > 3`), it is no longer refreshed for you, so your filter is not overwritten. `manual state` and `saved state` are never refreshed this way.

This is the line in `ibrion.js` that decides:

```js
st.liveTables = tables.length && !st.manual && !st.saved && own.every(d => plain(d.value) === plain(st.value)) ? tables : null;
```

---

## Lesson 30: messages, the internet and permissions

`toast` shows a short message (`show` is the same word). `get` fetches from a web address and gives back the data. A connection can fail, so wrap it in `try`. `request camera` asks for permission only.

```ibrion screen
app "News"
needs camera, notifications
screen Home {
  state data = none
  state ok = false
  column {
    button "Load" on tap {
      try {
        data = get "https://example.com/items.json"
        toast "Loaded"
      } catch {
        show "No internet. Try again."
      }
    }
    button "Allow camera" on tap { ok = request camera }
    button "Notify me" on tap { notify "Done" }
  }
}
```

---

## Lesson 31: every screen tool

- `saved state` is kept after the app closes. `manual state` updates the screen only when you call `refresh()`.
- `image "logo.png" alt "Logo"` shows a picture. `alt` describes it.
- `input x placeholder "Name" hidden required` sets up a typing box.
- `if` works between widgets. `on web { }`, `on android { }` and `on ios { }` run on one platform only.
- A screen can take inputs: `screen Details(id: number)`, opened with `go Details(id: 5)`.

```ibrion screen
app "Tools"
screen Home {
  saved state visits = 0
  manual state cache = 0
  state secret = ""
  column {
    image "logo.png" alt "Logo"
    input secret placeholder "Password" hidden required
    if visits > 0 {
      text "Welcome back"
    } else {
      text "Hello"
    }
    on web { text "You are on the web" }
    button "Count" on tap { visits = visits + 1 }
    button "Cache" on tap {
      cache = cache + 1
      refresh()
    }
    button "Open" on tap { go Details(id: 5) }
  }
}
screen Details(id: number) {
  column {
    text "Item {id}"
    button "Back" on tap { back }
  }
}
```

**The tag form.** The same screens can be written with tags. Styles do not work on tags yet.

```ibrion screen
screen Home {
  state count = 0
  state name = "Ade"
  <column>
    <text>Hello {name}, count {count}</text>
    <input bind={name} placeholder="Your name" />
    <button onTap={ count = count + 1 }>Add</button>
    <list items={[1, 2]} as="n">
      <text>Row {n}</text>
    </list>
  </column>
}
```

**Platform blocks** also work in normal code:

```ibrion
on web {
  print "web only"
}
on android {
  print "android only"
}
print "done"
```

```output
done
```

(The terminal is neither web nor Android, so both are skipped.)

---

## Lesson 32: packages

A package is a folder inside `packages/`, next to your program. Its `package.box` says its name and version, and `uses` lists what it needs:

```text
package "boxmaps" version "1.2.0"
uses geometry "1.1"
```

Then `import pkg boxmaps` loads it, and you call `boxmaps.plotArea(4)`.

---

## Lesson 33: commands

| Command | What it does |
|---|---|
| `node ibrion.js app.box` | run in the terminal |
| `node ibrion.js app.box --web` | make `app.html` |
| `node ibrion.js app.box --kotlin --pkg com.example.app` | make Android Kotlin |
| `node ibrion.js app.box --android folder --pkg com.example.app` | make a whole Android project |
| `node ibrion.js --test tests` | run the tests |
| `node build_playground.js` | rebuild the playground after changing the engine |
| `node build_browser.js` | rebuild `ibrion-browser.js` |
| `node check_lessons.js` | check every example in this course |

---

## Lesson 34: hex colors

After `color` or `background` you can write any color as `#` and six digits. Anywhere else, `#` starts a comment.

```ibrion screen
screen Home {
  column padding 12 background #F5F5F5 {
    text "Ibrion" color #1E88E5 size 24
  }
}
```

In `ibrion.js`, the tokenizer only reads a hex color when the word before it is `color` or `background`:

```js
if (c === "#" && tokens.length && ["color", "background"].includes(tokens[tokens.length - 1].value) && /^#[0-9a-fA-F]{6}(?![0-9a-zA-Z_])/.test(src.slice(i, i + 8))) {
```

---

## Lesson 35: picture sizes

Pictures accept `width`, `height`, `padding` and `background`. With both `width` and `height`, a web page crops the picture to fit.

```ibrion screen
screen Home {
  column {
    image "photo.png" width 100aw height 30ah alt "Photo"
  }
}
```

In `ibrion.js`, the sizes become CSS:

```js
if (st.width != null) o += `${el}.style.width = "${cssLength(st.width)}"; `;
```

---

## Lesson 36: sending data with `post`

`post "address" data` sends data and gives back the answer. Like `get`, it goes inside `on tap`, and should be in `try`. The address above is only an example.

```ibrion screen
screen Home {
  column {
    button "Send" on tap {
      try {
        answer = post "https://example.com/messages" { name: "Abdul", msg: "Hi" }
        toast "Sent"
      } catch {
        toast "Could not send"
      }
    }
  }
}
```

In `ibrion.js`, the web app sends it as JSON:

```js
if (body !== undefined) { opts.method = "POST"; opts.headers = { "Content-Type": "application/json" }; opts.body = JSON.stringify(body); }
```

Never put a secret key (such as an AI service key) inside an app. People can read it.

---

## Lesson 37: your own widgets

Define a widget once at the top level, then use it on any screen. Each input needs a type. A widget sees its inputs and global names, not a screen's states. Widgets must be in the same file as the screens.

```ibrion screen
widget ItemRow(name: text, price: number) {
  row gap 10 {
    text name bold
    text "N{price}"
    button "Buy" on tap { toast "Bought {name}" }
  }
}
screen Home {
  column {
    ItemRow("Soap", 500)
    ItemRow("Bag", 1500)
  }
}
```

In `ibrion.js`, each use gets its own copy of the inputs:

```js
const inside = w.params.map((p, k) => `let ${p.name} = __a${id}_${k};`).join(" ");
```

---

## Lesson 38: sizes, margin and round corners

`width`, `height`, `margin` and `radius` work on text, button, input, column, row, list and image. `font-size` (or `fontsize`) means the same as `size`.

```ibrion screen
screen Home {
  state name = ""
  column padding 4aw gap 10 {
    text "Sign up" font-size 24 bold
    input name placeholder "Name" width 80aw height 8ah radius 12
    button "Join" width 80aw margin 6 radius 20 on tap { toast "Hi {name}" }
  }
}
```

In `ibrion.js`, they become CSS:

```js
if (st.radius != null) o += `${el}.style.borderRadius = "${cssLength(st.radius)}"; `;
```

---

## Lesson 39: asking in the terminal, `+=` and `step`

`input("question")` asks in a terminal program and gives back text. On screens, use an input box. In the playground, type the answers in the answers box, one per line.

```text
name = input("Your name?")
print "Hello {name}"
```

`+=`, `-=`, `*=`, `/=` and `%=` change a value. `step` sets how far a loop jumps.

```ibrion
score = 10
score += 5
score *= 2
print score
for i in 1 to 10 step 3 {
  print i
}
```

```output
30
1
4
7
10
```

In `ibrion.js`, `x += 2` is read as `x = x + (2)`:

```js
tokens.splice(start, pos - start, ...target, mk("="), ...target.map(t => ({ ...t })), mk(op.type[0]), mk("("), ...value, mk(")"));
```

---

## Lesson 40: game timers

`every 1 { }` on a screen runs again and again, once a second, until you leave the screen. Put it directly inside the screen. `examples/goat_chase.box` is a full game that uses it.

```ibrion screen
screen Home {
  state time = 10
  every 1 {
    if time > 0 { time -= 1 }
  }
  column {
    text "Time left: {time}" size 30
    button "Restart" on tap { time = 10 }
  }
}
```

In `ibrion.js`, the web app starts a timer for it:

```js
function __every(seconds, fn) { __timers.push(setInterval(fn, seconds * 1000)); }
```

---

## Lesson 41: checkboxes, switches and dropdowns

Each one is tied to a state of the screen. `checkbox` and `switch` need true or false. `dropdown` needs text and a list of choices.

```ibrion screen
screen Home {
  state agree = false
  state news = true
  state city = "Lagos"
  column {
    checkbox agree "I agree"
    switch news "Send me news"
    dropdown city ["Lagos", "Osogbo", "Abuja"]
    text "{city} {agree} {news}"
  }
}
```

In `ibrion.js`, a tap stores the new value and redraws the screen:

```js
el.onchange = function () { agree = el.checked; __persist(); render(); };
```

---

## Lesson 42: dark mode, fonts and a bottom menu

`darkmode` takes true or false. `font` is `serif`, `sans`, `mono` or `cursive`. On the web you can also write a Google Font in quotes, such as `font "Pacifico"` (needs internet). Android also downloads a quoted Google Font the first time (needs internet), then keeps it. `tabs` makes a bottom menu.

```ibrion screen
tabs {
  Home "Home"
  Settings "Settings"
}
screen Home {
  column {
    text "Hello" font serif size 28
  }
}
screen Settings {
  saved state dark = false
  column {
    darkmode dark
    switch dark "Dark mode"
  }
}
```

In `ibrion.js`, dark mode puts a class on the page:

```js
function __dark(on) { document.body.className = on ? "ib-dark" : ""; }
```

---

## Lesson 43: design and links

`border 2 green`, `shadow 8` and `gradient #10B981 #2563EB` style a widget. `animate` takes `fade`, `slide`, `pulse`, `bounce` or `spin` (web and Android). Inside a `box`, place things freely with `x` and `y`. `link` opens a web address.

```ibrion screen
screen Home {
  column padding 4aw gap 12 {
    column padding 16 radius 16 shadow 8 gradient #10B981 #2563EB {
      text "Card" color white
    }
    button "Bordered" border 2 #F59E0B radius 12 on tap { toast "Hi" }
    link "Website" "example.com"
    box height 30ah border 1 gray {
      text "Moved" x 40aw y 15ah
    }
  }
}
```

In `ibrion.js`, a gradient becomes CSS:

```js
if (st.gradient) o += `${el}.style.backgroundImage = "linear-gradient(135deg, ${css(st.gradient[0])}, ${css(st.gradient[1])})"; `;
```

---

## Lesson 44: drawing, sound and swipes

A `canvas` uses positions from 0 to 100. It draws `circle x, y, r`, `rect x, y, width, height`, `line x1, y1, x2, y2` and `label x, y, "text"`. `sound` takes `"beep"`, `"coin"`, `"win"`, `"boom"` or a sound file's address. `swipe left`, `right`, `up` or `down` goes directly inside a screen. Drawing, swipes and sound work on the web and on Android. On Android, a screen with up or down swipes does not scroll. See `examples/media_demo.box`.

```ibrion screen
screen Home {
  state x = 50
  swipe left { x = max(10, x - 20) }
  swipe right { x = min(90, x + 20) }
  column {
    canvas background #0F172A {
      circle x, 50, 8 color #F59E0B
      label 50, 10, "Swipe me" color white
    }
    button "Sound" on tap { sound "coin" }
  }
}
```

In `ibrion.js`, a short movement of the finger is ignored:

```js
if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return;
```

---

## Lesson 45: scientific maths

`sin`, `cos` and `tan` use radians. `ln` is the natural log and `log10` is the base 10 log.

```ibrion
print round(sin(calc(30 * pi / 180)), 4)
print log10(1000)
print ln(1)
```

```output
0.5
3
0
```

See `examples/scientific_calculator.box` for a full app.

---

## Lesson 46: Your own pictures

Make a folder called `images` next to your `.box` file and put the picture in it. Then write:

    image "images/jam_logo.png" alt "JAMB logo" width 120 height 120

Build with `--android` and the picture is packed inside the app, so it shows without internet. A web link (`https://...`) also works, but needs internet. A pasted `--kotlin` file shows only the description.

---

## Final projects

1. **Tip calculator:** ask for a bill and a percent, print the tip.
2. **Times table printer:** ask for a number, print its table with a loop.
3. **Shop list app:** a screen with an input, an Add button and a list.
4. **Student scores:** a table, a function that gives the average, and a screen that shows it.
5. **Rewrite one of your freeCodeCamp projects** as an Ibrion screen app.

Finish one project completely before you start the next.

## Lesson 47: login and a shared database (Supabase)

First run `supabase_setup.sql` in Supabase. Write `cloud.connect("project address", "publishable key")` at the top. Never use the secret key.

| Code | What it does |
|---|---|
| `cloud.signup(email, password)` | makes an account; gives `none` if the email must be confirmed first |
| `cloud.login(email, password)` | logs in |
| `cloud.logout()` | logs out |
| `cloud.save("scores", { name: "Ade", score: 250 })` | adds a row |
| `cloud.find("scores")` | reads the rows |
| `cloud.find("scores", "-score", 10)` | the 10 highest scores (no `-` means lowest first) |
| `cloud.update("scores", id, { score: 260 })` | changes your row |
| `cloud.delete("scores", id)` | deletes your row |

Use them inside `on tap` and inside `try`. The login lasts until the app closes. See `examples/cloud_scores.box`.

## Lesson 48: sprites and loops in canvas

`sprite "images/hero.png", x, y, width, height` draws your own picture. Positions run from 0 to 100.

Inside `canvas { }` you can also use `for` and `if`:

    canvas {
      for e in enemies {
        sprite "images/enemy.png", e.x, e.y, 15, 15
      }
      if over { label 50, 45, "Game over" color white }
    }

Keep the `images` folder next to your `.box` file (and next to the web page). See `examples/dodge_game.box`.

## Lesson 49: smooth movement and collisions

`every 0.0166 { }` runs 60 times a second, and `every 0.0143 { }` 70 times (0.014 is the smallest). A 60 Hz phone screen still shows only 60.

`hits(x1, y1, w1, h1, x2, y2, w2, h2)` is true when two boxes touch. Each box is its left, top, width and height:

    if hits(e.x, e.y, 15, 15, x, 78, 18, 18) { over = true }

## Lesson 50: phone improvements

- `input note placeholder "Notes" multiline` gives a box with several lines.
- `camera.take()` on Android now keeps a sharp photo (up to about 1600 pixels or a little more).
- `location.get()` on Android now asks for a new position, and waits up to 10 seconds.
- `request` answers are forgotten when the Android app is hidden.

See `examples/phone_tools.box`.

## Lesson 51: uploading photos

After logging in: `url = cloud.upload(photo)` sends a photo from `camera.take()` and gives back its web address. Show it with `image url`, or save the address in a table. Anyone who has the address can see the photo, so do not upload private pictures. Images only, up to 5 MB.

## Lesson 52: choosing a photo from the gallery

`photo = gallery.pick()` opens the phone's photo picker (a file picker on a computer). You get the picture back the same way as from `camera.take()`, so `image photo` and `cloud.upload(photo)` work with it. If the person cancels, you get `none`.

```
button "Choose from gallery" on tap { photo = gallery.pick() }
if photo != none { image photo alt "Your photo" }
```

No `needs` line is required: the app only receives the picture the person chooses. Like `camera.take()`, it works inside `on tap`.

## Lesson 53: video, sideways rows and tappable pictures

```
video "https://example.com/clip.mp4" autoplay loop
list movies as m sideways {
  image m.poster on tap { go Watch(url: m.url) }
}
```

`video` shows a player with play and pause. `autoplay` and `loop` are optional; web browsers only autoplay with the sound off. `sideways` makes a list scroll left and right. `on tap` makes a picture act like a button. Use a direct link to a video file (MP4 is safest), not a YouTube page. Only show videos you made, have permission to use, or that are free to share. See `examples/movie_app.box`.

## Lesson 54: game controls

```
joystick jx, jy
button "FIRE" on press { firing = true } on release { firing = false }

canvas {
  camera x, y
  sprite "images/run.png", x - 6, y - 6, 12, 12 frame step of 6 rotate angle
  camera 50, 50
  label 50, 8, "Score {score}"
}
```

`joystick` sets two number states from -1 to 1 and puts them back to 0 when you let go. `on press` / `on release` run when a finger goes down and up, and you can hold the joystick and a button together. `frame 2 of 6` shows one picture from a strip of 6 frames side by side; `rotate` turns the sprite in degrees. `camera x, y` puts that point in the middle for everything drawn after it; `camera 50, 50` goes back, for the score. Move things inside an `every 0.03` block. See `examples/runner_game.box`.

## Lesson 55: live rooms (chat and two players)

```
receive room as m {
  ox = m.x
  oy = m.y
}
every 0.1 {
  cloud.send(room, { x: x, y: y })
}
```

Everyone whose screen has `receive` with the same room name gets what others send, at once. You do not get your own messages. It needs `cloud.connect` and uses Supabase Realtime, so no table is needed. Messages are not stored: for chat history, also use `cloud.save`.

Rooms are public: anyone with your publishable key and the room name can read and send. Never send passwords or private things, and check what arrives. Do not send more than about 10 times a second, because Supabase limits messages. See `examples/live_game.box`.

## Lesson 56: voice notes, sound players and video recording

```
needs camera "Record a video", microphone "Record voice notes"

button "Hold to talk" on press { microphone.start() } on release { note = microphone.stop() }
if note != none { audio note }
button "Record video" on tap { clip = camera.recordVideo() }
if clip != none { video clip }
```

`microphone.stop()` and `camera.recordVideo()` give the address of the recording, or `none`. The first time you hold the button the phone asks for permission, so hold it again afterwards. A recording is not kept after the app closes unless you `cloud.upload` it.

To upload voice and video, your Supabase bucket must allow them (it only allows pictures at first). Run this once in Supabase, SQL Editor:

```sql
update storage.buckets set allowed_mime_types =
  array['image/jpeg','image/png','image/webp','image/gif','audio/webm','audio/mp4','audio/ogg','video/mp4','video/webm','video/quicktime']
where id = 'uploads';
```

The bucket is public and has a 5 MB limit, so anyone with a file's link can open it.

## Lesson 57: physics and line of sight

```
ball = physics(ball, walls, 0.3, 0.8)
if canSee(guard.x, guard.y, ball.x, ball.y, walls) { seen = true }
d = raycast(x, y, angle, walls, 100)
```

A wall is `{ x, y, w, h }`. A body is the same plus `vx` and `vy`. `physics` moves the body one step: it adds gravity, stops at walls and bounces (0 = no bounce, 1 = full), and sets `ground`. `canSee` is false when a wall is in the way. `raycast` gives the distance to the first wall in a direction (degrees, 0 = right, 90 = down), up to the range. Bodies bounce off walls, not off each other.

## Lesson 58: video feed and load more

```
on bottom {
  most = most + 10
  posts = cloud.find("posts", "-id", most)
}
pager posts as p {
  video p.url autoplay loop
}
```

`pager` shows one item per page; swipe up or down, and only the video on screen plays (on web it starts muted). `on bottom` runs when you reach the end of the screen or the last page. It does not run if everything already fits on the screen. See `examples/video_feed.box`.

## Lesson 59: phone number login and contacts

```
needs contacts "Find your friends"

cloud.sendCode("+2348012345678")
me = cloud.verifyCode("+2348012345678", code)
friends = contacts.list()
```

`sendCode` texts a code to the phone and `verifyCode` logs the person in. It works only after you turn on Phone login in Supabase (Authentication) and connect an SMS provider, which charges for every message. `contacts.list()` gives a list of `{ name, phone }`. Android asks permission first. On the web only some phone browsers can, and elsewhere the list is empty. Contacts are other people's private details: ask only when you need them and do not upload them without the person agreeing.

## Lesson 60: voice calls (web and Android)

```
cloud.listen("bola")
cloud.call("ade")
if cloud.callStatus() == "incoming" {
  print cloud.caller()
}
cloud.answer()
cloud.hangup()
```

`cloud.listen(myName)` makes you reachable under that name while the app is open. `cloud.call(theirName)` rings that person. Their status becomes `incoming` and `cloud.caller()` says who it is. `cloud.answer()` picks up and `cloud.hangup()` ends the call or says no. The status is `off`, `calling`, `incoming`, `connected` or `failed`. Ringing stops after 45 seconds.

Only one person presses Call. It does not ring a closed app (that needs push notifications). There is no login check on names, so anyone who knows your name can listen for your calls or ring you with any name: use long names that are hard to guess. Keep the screen that shows the call open, because changing screens ends a call. On some mobile networks a call cannot connect without a relay server (TURN), which is not set up. On the web the page must be opened over https. The Android calls have not been tried on a real phone yet. See `examples/voice_call.box`.

## Lesson 61: only the rows you want

```
rows = cloud.find("comments", "-id", 20, { post_id: 1 })
```

The 4th value is a map: only rows whose columns equal those values come back. This one gets the newest 20 comments of post 1. The table must exist in Supabase with Row Level Security. A filter only chooses what you ask for; it does not keep other rows private. Privacy comes from the table's security rules.

## Lesson 62: private chat

```
me = cloud.myId()
if me < them { room = "{me}_{them}" } else { room = "{them}_{me}" }
rows = cloud.find("messages", "id", 200, { chat: room })
cloud.save("messages", { receiver: them, body: message })
cloud.send("chat:{me}:{them}", { new: true })
```

`cloud.myId()` is the id of the logged-in person (empty if nobody is). Messages are saved in Supabase, where security rules let only the sender and receiver read them. The live room carries only "something new", never the message, because rooms are public. See `examples/chat_app.box`. The tables `profiles`, `messages`, `posts` and `comments` are already made in your project.

## Lesson 63: video calls (web and Android)

```
callvideo
button "Video call" on tap { cloud.videoCall("ade") }
```

`cloud.videoCall` rings like `cloud.call` but also sends the camera. The other person uses the same `cloud.answer()`. `callvideo` is where the pictures appear: the other person, then you, smaller. Video uses much more mobile data than voice. The same limits as Lesson 60 apply. See `examples/video_call.box`.

## Lesson 64: the gentle note

Asking for a position that does not exist still gives `none`, and the program keeps running. Ibrion now also shows a "Heads up" note with the line number, once per line. Positions start at 0.

## Lesson 65: notifications while the app is closed (Android)

```
cloud.enablePush()
```

Write it after `cloud.login`. The phone asks for permission, then new chat messages for you (rows in the `messages` table) arrive as notifications, even with the app closed. The Android build needs your `google-services.json` next to the `.box` file or in the Ibrion folder, with the same package name. On the web it does nothing yet. Calls do not ring a closed app yet. The message preview passes through Google's servers. See `examples/chat_app.box`.

## Lesson 66: offline mesh (Android only)

```
mesh.start("Ade")
mesh.send("Hello")
print mesh.messages()
print mesh.peers()
```

Nearby phones pass messages to each other without internet. `start` searches for phones, `send` sends text, `messages` is what has arrived and `peers` is how many phones are connected. Use it in a screen, with Bluetooth, Wi-Fi and Location turned on. A message can pass through other phones (up to 5 links). It is not encrypted and names are not checked, so send nothing private. Not yet tried on real phones. See `examples/test_all.box`.

## Lesson 67: 3D shapes (web and Android)

```
canvas {
  cube 30, 50, 30, turn, tilt color #38BDF8
  pyramid 72, 50, 28, turn, tilt
}
```

The five values are x, y, size, turn (left and right, in degrees) and tilt (up and down). Change `turn` or `tilt` in a button or swipe to rotate the shape. Shapes are drawn as edges only: no filled faces, lights or 3D models yet. Terminal programs cannot draw a canvas. See `examples/shapes_3d.box`.

## Lesson 68: the cloud in terminal programs

```
try {
  cloud.login("you@example.com", "password")
  print cloud.find("notes")
} catch e {
  print e
}
```

Terminal programs can use `cloud.connect`, sign up, log in, `myId`, save, find, update, delete, and `get`, without a button. Live rooms, calls, mesh, notifications, camera and drawing need a web or Android screen.

## Web notifications while the page is closed

`cloud.enablePush()` now also works on the web. Put `ibrion-sw.js` in the same folder as your page and open the page over https. The browser asks for permission. On iPhone, add the page to the Home Screen first.

## Triangles (web and Android)

```
canvas {
  triangle 10, 90, 50, 10, 90, 90 color #F472B6
}
```

Six values: the three corners as x, y pairs. The triangle is filled.

## How to test every feature

Web pages need an `https` address (GitHub Pages). Android needs a PC with Android Studio. Stop at the first thing that fails and note the exact message.

| Feature | Open | Do this | You should see | Where |
|---|---|---|---|---|
| Sign up, login, chat | `test_all` | Make two confirmed users in Supabase, log in on two devices, send a message | It appears on the other device | Web, Android |
| Calls | `test_all`, Calls | Both Go online, one calls, other picks up | Both say connected | Web, Android |
| Notifications, app closed | `test_all` | Log in, allow, close, send from the other user | A notification | Web (with `ibrion-sw.js`), Android |
| Camera, location, notify, saved counter | `test_all`, Phone features | Tap each button, reopen the app | Photo, place, message, count kept | Web, Android |
| Offline mesh | `test_all`, Offline mesh | Two phones, Bluetooth, Wi-Fi and Location on, Start mesh, send | Text on the other phone | Android |
| 3D and triangle | `shapes_3d` | Tap Left, Right, Up, Down | Shapes rotate | Web, Android |
| Cloud in terminal | your own `.box` | Run the lesson example with `node ibrion.js file.box` | Rows printed | Terminal |
| Language itself | the repo | `node ibrion.js --test tests` | 156 passed | Terminal |

This table covers the connected and device features. The games and media examples in `examples/` are tested by opening each one and using it.

## Custom shapes and a 3D world (web and Android)

```
canvas {
  polygon 44, 6, 50, 2, 56, 6, 53, 12, 47, 12 color #FDE047
  world town, x, z, turn
}
```

`polygon` fills any shape: give its corners in order as x, y pairs (at least three). `world` draws a 3D place you can walk in. `town` is a list of blocks, each `[x, z, width, height, depth, "#color"]`. `x` and `z` are where you stand, and `turn` is which way you look, in degrees. Change them with buttons to walk. See `examples/world_3d.box`.

Not yet in the world: walking into walls is not stopped, and there are no slopes, textures, 3D models, jumping or multiplayer. Test it by opening the example and pressing Forward and Turn.

## People, animals, walls and two players (web and Android)

```
state dog = [[0,2], [1,4], [7,4], [8,0], [10,3], [8,5], [8,10], [7,6], [2,10], [1,5]]
canvas {
  figure dog, 20, 80, 16 color #92400E
  world town + [[ox, oz, 1.2, 1.8, 0.5, "#DC2626", person]], x, z, turn
}
```

`figure` draws your own outline: list its corners going round, each from 0 to 10, then give x, y and size. In `world`, add an outline as a 7th item and that block becomes a person or animal that always faces you. They are flat, not 3D models.

Walls: check the new position before you move. Two players: each sends its position with `cloud.send` and reads the other with `receive`. The full program is in `examples/world_3d.box`: both players type the same room name and press Play together. Anyone who knows the room name can join, so it is not private.

## Asking a question in the terminal

```
input name
age = input("How old are you?")
print "Hi {name}, {age}"
```

`input name` asks `name?` and keeps the answer in `name`. `input("...")` lets you write the question. Both give text; use `num(age)` for a number. Inside a screen, `input name` is still a text box.

## Three games to try

`examples/world_3d.box` (two players, SHOOT and score), `examples/tower_battle_3d.box` (send soldiers up three lanes) and `examples/fruit_catch.box` (catch the fruit, best score is saved).

## Lesson 69: ready-made people and dogs (web and Android)

```
canvas background #7DD3FC {
  world [[2, 6, 1.2, 1.8, 0.5, "#DC2626", "person"]], x, z, turn
  figure "dog", 20, 85, 20 color #92400E
}
```

`"person"` and `"dog"` are built into Ibrion, without faces: solid 3D shapes in `world`, flat drawings with `figure`. Your color paints the shirt or the fur. Your own point lists still work.
In `world`, the camera now glides between steps, and you get sky, ground lines, haze, shadows and windows with no extra code.

## Lesson 70: a web page inside your app

```
webview "https://example.com" height 70ah radius 8
```

Android shows almost any site. On the web it uses a frame, and many sites (Google, YouTube, Facebook) refuse to be framed, so they stay blank.
See `examples/brainbox_browser.box`.

## Lesson 71: GPU 3D with scene3d

```
scene3d height 60ah background #7DD3FC {
  camera3d x, 7, z + 9 lookAt x, 1, z
  light sun 45, 60
  model "models/player.glb", x, 0, z rotate yaw
}
```

Put `.glb` files in a `models` folder next to your `.box` file. The web version needs the internet and a web server (opening the file directly cannot load models). On Android the `background` color is not applied yet. `world` works as before.

## Lesson 72: walls, jumping and shooting

`examples/arena_3d.box` does these with ordinary Ibrion: `ground()` gives the floor height at a spot, gravity lowers `vy` every tick, and `hits()` checks if the ball reached a target.

## Lesson 73: two players

`arena_3d` now has "Play with a friend". Both phones type the same room name and tap it. Each sends its position with `cloud.send`, and `receive` moves the blue player. Anyone who knows the room name can join.

## Lesson 74: built-in 3D physics

A solid is `[x, z, width, height, depth]`.

```
solids = [[3, -3, 1.2, 1.2, 1.2]]
print floor3d(solids, 3, -3)
print blocked3d(solids, 3, 0, -3)
```

`floor3d` is how high the ground is there, `blocked3d` says if something is in the way at that height, and `hit3d(x, y, z, tx, ty, tz, reach)` says if two things touch. Turn the camera by moving `camera3d` around the player, as `arena_3d` does.

## Lesson 75: bouncing, pushing and a map

`bounce3d(speed, keep)` turns a speed around and keeps part of it. `arena_3d` uses it for the ball, moves a crate when you walk into it, and draws a map with `canvas`.

## Lesson 76: many things in 3D

Inside `scene3d` you can use `for` and `if`, so one line draws every item in a list.

```
scene3d height 60ah {
  camera3d 0, 8, 11 lookAt 0, 0, 0
  for c in crates {
    model "models/crate.glb", c[0], 0, c[1]
  }
}
```

When the list grows, the new crate appears by itself. `for i in 1 to 5` works too. Try `examples/many_3d.box`.
