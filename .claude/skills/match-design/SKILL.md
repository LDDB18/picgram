---
name: match-design
description: Make a Picgram screen match its reference image in design/ by looping on the Android emulator — screenshot, measure against the reference, fix, repeat until every element lines up. Use when asked to make a screen "look like", "match" or be "identical to" a design PNG (e.g. design/app-create-story.png, design/app-explore-screen.png), or to "loop on screenshots" against a reference.
argument-hint: "<design/xxx.png> [screen or route, e.g. /story/create]"
---

# Match a screen to its reference image

You keep building until the running screen matches the reference image. Each pass:
take a screenshot from the emulator, compare it with the reference, fix the largest differences.
Stop only when the stop rule at the end is met.

Inputs: the reference image (e.g. `design/app-create-story.png`) and the screen it shows.
If either is unclear, look in `design/` and `src/app/` before asking.

## 1. Read the reference first

- Open the reference image with Read. Note every element: header, title, buttons, icons,
  overlays, lists, spacing, colours, font weights.
- Read the screen's code and the components it uses. Also look at the other references in
  `design/`: shared pieces (`AppHeader`, `PicgramTabBar`, `Icon`) appear on several screens.
- If two references disagree on a shared piece, don't change it for one screen. Keep it
  consistent with the others and tell the user (see "Shared components" below).

## 2. Get the app running on the emulator

All commands below run in Git Bash from `d:\Picgram`. **Always `export MSYS_NO_PATHCONV=1`**
before `adb` commands that take device paths (`/sdcard/...`), otherwise Git Bash rewrites them.

```bash
adb devices                                   # need one "device" line
# none? list and boot an AVD (run in the background, then wait for boot):
"$LOCALAPPDATA/Android/Sdk/emulator/emulator.exe" -list-avds
adb wait-for-device; until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 3; done

curl -s localhost:8081/status                 # "packager-status:running" = Metro is up
# not running: start it in the background (run_in_background), then poll /status:
npx expo start --dev-client --port 8081

adb reverse tcp:8081 tcp:8081
adb shell am start -a android.intent.action.VIEW \
  -d "picgram://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081" com.benj.picgram
```

- If the app isn't installed or the install fails with `INSTALL_FAILED_UPDATE_INCOMPATIBLE`,
  ask before `adb uninstall com.benj.picgram`: it wipes the app's data on the device.
- If you changed anything in `convex/`, the backend must be pushed before the screen can work.
  Run `npx convex dev --once`, with `CONVEX_TMPDIR` set to an existing folder on the D: drive
  (the default temp folder is on another drive and breaks it). Delete that folder afterwards.
  This deploys to the user's **dev** deployment only.
- Screen size: `adb shell wm size` / `adb shell wm density` (usually 1080×2400 at 420 dpi,
  so **2.625 px per dp**).

## 3. Reach the screen and put it in the reference's state

- Navigate with taps: `adb shell input tap X Y` (device pixels, read off a screenshot).
  Typing: `adb shell input text "Positano,%sItaly"` (`%s` is a space). Dragging:
  `adb shell input swipe X1 Y1 X2 Y2 700` (a slow swipe triggers pan gestures).
- Recreate what the reference shows, using the app's own UI where you can. That also tests it.
  For the story screen: pick photos, add the location sticker, the Script text "Sunset" and
  the heart doodle, then drag each one into place.
- Need photos in the gallery? Push mock images and register them with the media scanner:
  ```bash
  export MSYS_NO_PATHCONV=1
  adb push assets/mock/explore-positano.jpg /sdcard/Pictures/
  adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE \
    -d file:///sdcard/Pictures/explore-positano.jpg
  ```
- **The dev-client gear button** floats over the app and catches taps (it once sat on top of the
  story screen's "Aa" button). Drag it into a corner the screen doesn't use:
  `adb shell input swipe 970 345 1000 2330 800`. It isn't part of the app: ignore it when comparing.

## 4. The loop

Save screenshots in the session scratchpad, never in the repo:

```bash
adb exec-out screencap -p > "<scratchpad>/shot.png"
```

Then Read both `shot.png` and the reference image, and **measure; don't eyeball**:

1. **Find the scale.** The references are phone mock-ups at a different size, with a device
   frame. Find the screen's left and right edges in the reference (for the mock-ups so far,
   roughly x = 20 → 832, i.e. 812 px across a 411 dp screen, about **1.98 px per dp**).
   Device px = (reference px − frame offset) × (1080 / reference screen width).
2. **List the edges of each element** in both images: x/y of the left, right, top and bottom
   edges, plus text widths. Convert the reference values to device px and write them side by side.
3. **Fix the largest differences first**, in dp: overall position (margins, top offset) before
   sizes, sizes before font sizes and colours. Change constants rather than adding one-off padding.
4. Fast Refresh applies most edits. Wait about 4 s, take a new screenshot, compare again.
   State changes (new defaults for added items) only appear on items you create after the edit:
   remove and re-add them, or drag them into place.
5. After each pass, say in one line what you changed and what still differs.

Check things you can't measure too: weights, colours, corner radius, shadows, icon stroke width.
Prefer the project's existing tokens (`src/theme/colors.ts`) and icons (`src/components/icon.tsx`).
New icons are SVG files in `assets/icons/`, tinted by `Icon`. Register them there.

## 5. Stop rule

Stop when every element is within about **2 dp (≈5 device px)** of the reference in position
and size, and fonts, colours and icons match. Don't stop because it "looks close".

These don't count as differences:
- photo content when the reference's photos aren't in the repo (use the closest mock image)
- the status bar, clock and the dev-client gear
- text the user would type, as long as its style and placement match

## 6. Before you report back

- `npx tsc --noEmit` and `npx expo lint` must be clean. Typed-route errors for a new route
  (`"/story/create" is not assignable…`) clear once Metro has run. Re-run with Metro up.
- React Compiler lint rules apply: use `sharedValue.get()` / `.set()` instead of `.value`, and
  don't set state inside effects (derive the value during render instead).
- Test the flow itself, not just the look: the main action (share, save, send) and whatever it
  should change elsewhere (for example, the stories ring on Home).
- Report: what now matches, what still differs and why (shared components, missing photos),
  anything you pushed or changed outside the app code (Convex dev deployment, emulator gallery,
  new packages), and any background processes you left running.

## Shared components

`AppHeader`, `PicgramTabBar` and theme colours show up on several screens. When one reference
disagrees with the others (the explore design has a gradient-tile logo and a 4-tab bar; home has
the plain logo and the centre "+"), keep the shared component consistent. Explain the conflict
in your report and offer to change it everywhere, rather than making it change from tab to tab.
