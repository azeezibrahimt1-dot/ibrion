# Put an Ibrion app on your phone (no Kotlin knowledge needed)

There are two ways. Way 2 is the safest first try; Way 1 is easier once it works.

## Way 1: a whole Android project (one command)

    node ibrion.js myapp.box --android myproject --pkg com.example.myapp

In Android Studio choose **Open** and pick the `myproject` folder, wait for the sync, then press the green **Run** button.
It needs the newest stable Android Studio, because the project uses very recent Android tools (copied from Google's own sample app).
`image` shows real pictures in this way (it adds the Coil library for you). Details: `myproject/README_ANDROID.md`.

## Pictures
Put them in an `images` folder next to your `.box` file and write `image "images/name.png" alt "..."`.
Way 1 packs them inside the app (works offline). Way 2 shows only the description.
Ready-made Jam projects are in `android-projects/`: open `jam_tracker` or `jam_flashcards` in Android Studio and press Run.

## Games and media
Drawing, swipes, sound, animations and Google Fonts work on Android. Try the ready-made project `android-projects/media_demo`.

## Way 2: paste one file into an "Empty Activity" project (below)


You write the app in Ibrion. Ibrion writes the Kotlin. Android Studio builds it.

## One time
1. Install **Android Studio** (free): https://developer.android.com/studio
2. Open it, **New Project -> Empty Activity**.
   Name it anything. Note the **Package name** it shows (for example `com.example.myapp`).
3. Let it finish its first sync (it downloads things; this can take a while).

## Every time you change your app
1. Turn your `.box` file into Kotlin, using your package name:

       node ibrion.js myapp.box --kotlin --pkg com.example.myapp

   This writes `myapp.kt`.
2. In Android Studio, open `MainActivity.kt` (left panel: app -> java -> your package).
   Select everything and **replace it** with the contents of `myapp.kt`.
3. If the top of `myapp.kt` lists permission lines (`<uses-permission ...>`),
   copy them into `app/manifests/AndroidManifest.xml`, inside `<manifest>` and above `<application>`.
4. Plug in your phone (USB debugging on) or start an emulator, then press the green **Run** button.

## If Android Studio shows a red error
Copy the exact error text and send it to Claude together with the `.box` file.
Never edit `MainActivity.kt` by hand: the next compile replaces it.

## Good to know
- In a pasted file (Way 2), pictures show their description as text. Way 1 shows the real picture.
- Table rows, `saved state` and answers survive closing the app; nothing is sent to a server.
- The first real build of this project is still ahead: expect to send one or two errors.
