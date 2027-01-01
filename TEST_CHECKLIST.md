# Testing checklist (do one step at a time; stop at the first thing that fails)

Send me: which step number, and either what you saw or the exact red error text (a photo of the screen is fine).

## Part 1: on your PC (about 10 minutes)
1. Unzip `ibrion-repo-m6.zip` into a new folder. Open a terminal in it.
2. `node ibrion.js --test tests`
   Expected: `151 passed, 0 failed`
3. `node build_playground.js --check` and `node build_browser.js --check`
   Expected: both say "up to date"
4. Open `playground.html` in a browser. Pick an example, press Run.
   Expected: the example runs.
5. Open `examples/counter_page.html` in a browser. Press + + - Reset.
   Expected: the number changes; reload the page and the number is still there (saved state).
6. Open `examples/jamb_flashcards.html`. Press Show answer, Next, Add a card (fill all three boxes, Save card).
   Expected: you see 9 cards after saving; the Studied count is kept.

## Part 2: on your phone, web version (about 10 minutes)
7. Put `examples/jamb_flashcards.html` in your GitHub Pages repo, push, and open the link on your phone.
   Expected: same as step 6. Tell me: is the text big enough? Are the buttons easy to tap?

## Part 3: the real Android app (the important one; allow an hour the first time)
8. Install Android Studio. New Project > Empty Activity. Package name: `com.example.myapp`. Wait for the first sync.
9. `node ibrion.js examples/jamb_flashcards.box --kotlin --pkg com.example.myapp`
   This writes `examples/jamb_flashcards.kt`.
10. Replace the whole of `MainActivity.kt` with that file.
11. If the top of the file lists `<uses-permission ...>` lines, add them to `AndroidManifest.xml`
    (the flashcard app needs none).
12. Phone: Settings > About phone > tap Build number 7 times > Developer options > USB debugging ON.
13. Plug the phone in, tap Allow, press the green Run button.
    Expected: the flashcard app opens on the phone.
    If Android Studio shows red errors, copy the FIRST error (the top one) and send it to me. Do not fix the Kotlin by hand.
14. Try: Show answer, Next, Random card, Add a card (save one), close the app fully and open it again.
    Expected: your new card and the Studied count are still there.

## If something fails
- Only send the first error. Later errors are usually caused by the first one.
- Also tell me your Android Studio version (Help > About).

## Part 4: the expense tracker (a second app, written to try tomorrow)
15. PC, browser: `node ibrion.js examples/expense_tracker.box --web`, then open `examples/expense_tracker.html`.
    Tap Add expense, write "Bread" and 500, Save. Add "Rice" and 12500.5.
    Expected: the total shows ₦13,000.50 and both items are listed, newest first.
    The two boxes on the Add screen are styled (bigger text, space inside); check they look neat, also on your phone.
    Also try: a word as the amount ("abc"), a negative number, an empty note. Expected: a red message and nothing is saved.
    Press Delete on one item: the total drops. Reload the page: your expenses are still there.
16. Optional automatic check of step 15 (needs `npm i jsdom`): `node examples/expense_tracker_web_flow_test.js`
    Expected: ALL EXPENSE TRACKER CHECKS PASSED
17. Android: do steps 8-14 again with `examples/expense_tracker.box` instead of the flashcard app
    (`node ibrion.js examples/expense_tracker.box --kotlin --pkg com.example.myapp`).
    This app has no permissions to add. Expected: the same behavior as step 15, and the expenses are still there after you close the app.

## Part 5: the same app as a whole Android project (try this AFTER Part 3 works)
18. `node ibrion.js examples/expense_tracker.box --android expense_android --pkg com.example.expenses`
    This writes a complete Android project (14 files) into the folder `expense_android`.
19. Android Studio: **Open** (not New Project) and choose `expense_android`. Wait for the sync.
    Say yes if it offers to install an Android SDK Platform or update Gradle.
    Expected: it syncs without red errors, then Run opens the app on your phone.
    This project uses very new Android tools (copied from Google's own sample app), so it needs the newest stable Android Studio.
    If sync fails, send me the first error and the Android Studio version. Part 3 (pasting the file) is the safe fallback.
20. Images: make a small `.box` with `image "https://upload.wikimedia.org/wikipedia/commons/4/47/PNG_transparency_demonstration_1.png" alt "Test"`
    inside a screen, build it with `--android`, and check that the picture appears. (Needs internet on the phone.)

## Part 6: the three newest language features (about 5 minutes, in the playground or a terminal)
21. Save this as `try.box` and run `node ibrion.js try.box`:

        print calc(2 + 3 * 4 - (2 ** 2))
        print calc(10 ÷ 4)
        print calc(-2 ** 2)
        let /e/request = "I am smart"
        request = "who is this"
        print(request)
        ! this long comment is ignored
          print "never"
        !
        print "done"

    Expected: 10, 2.5, -4, who is this, done (five lines).
22. Make a mistake on purpose: `x = 2 ** 3` should say `'**' only works inside calc(...)`. `print /e/word` should say to declare it with `let /e/word` first.
23. Styles: `text "Hi" size calc(2aw + 4b)` inside a screen; open it in the browser and resize the window: the text size should follow the width.
