# Circuit Gym Log

A mobile workout log for a 22-station circuit with 60 seconds of exercise and 21 seconds to change stations by default. Adjust Cycle length on the home menu even during a workout. Work stays at 60 seconds.

Open [index.html](index.html) in a browser. The timer starts paused. Pick a station, then press play at the gym's start bell. Swipe between stations to review sets. Drag the timeline to change upcoming stations while running or to adjust the clock while paused.

[demo.html](demo.html) starts with an empty history and keeps it separate from the real app.

## Workout sound

Choose a mode in Sound settings. The next machine and setting are announced at the start of the transition. Each workout starts muted. Tap the speaker beside Play to turn sound on or off independently of the workout clock. Pausing audio from the lock screen also mutes the track.

- Track loops announcements and beats, including with the screen locked. It may interrupt other audio.
- Mix requests ambient playback alongside other apps. Keep the workout visible. Unsupported browsers may interrupt other audio.
- Disabled hides the speaker and turns off workout audio.

For a quick check, start a podcast, open the demo, select a mode, tap the speaker and press Play. Listen for the next announcement after 60 seconds and the next station after another 21 seconds. To get there sooner, drag the timeline before pressing Play. Repeat with the screen locked.

The site ships with the spoken prompts in `voice.js`. After adding or renaming a station, run `./make-voice.ps1` on Windows with Microsoft Zira Desktop installed to regenerate them.

## Data

Workouts and settings stay in the current browser. Export history from the menu to make a backup before clearing site data or switching devices. Importing replaces the history and settings in that browser.

## Hosting

The site uses relative paths and needs no build step. For GitHub Pages, publish the root of the main branch. The site includes the station photos and runs without external services.

After the first visit over HTTPS, `sw.js` keeps the app's files on the phone so it opens without a signal. It never touches workout history.

Before every release, run `./update-offline.ps1` on Windows and commit `sw.js` with the other changes. Phones download the new version in the background and use it the next time the app is closed and opened. If the script isn't run, phones keep the previous version. Add `-Check` to see whether it needs running. When the app starts using a new file, add it to the list in `sw.js`.

## Changing the circuit

Edit the `stations` list at the top of `app.js`. Its order sets the station numbers. Each row has a permanent numeric ID, display name, measurement type, and photo index. For example, Mid row is station 8 but its ID is 6.

- Rename or move a row without changing its ID.
- Add a station with a new ID and a photo index from `photos.js`. Append new photos to preserve existing indices.
- To remove an exercise, move its row to `retiredStations`. Keep its ID, type, and photo available for old backups and Progress. Give a replacement exercise its own ID.

Completed workouts store the station label alongside the ID. Older workouts use their saved order and the available name when first upgraded. An in-progress workout keeps its route until it ends. The next workout uses the current list.
