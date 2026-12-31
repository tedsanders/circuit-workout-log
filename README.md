# Circuit Workout Log

A mobile workout log for a 22-station circuit with 60 seconds of exercise and 20 seconds to change stations.

Open [index.html](index.html) in a browser. The timer starts paused. Pick a station, then press play at the gym's start bell. Swipe between stations to review sets. Drag the timeline to change upcoming stations while running or to adjust the clock while paused.

[demo.html](demo.html) uses five fictional workouts and a separate local storage key.

## Workout sound

On the workout screen tap Track, Mix, or Cues. Tap the selected mode again to mute. Settings controls announcements and rep rhythm. The clock runs independently of audio. Pausing audio from the lock screen mutes the track while the workout continues.

- Track plays a single looping WAV with all prompts and beats.
- Mix uses the same WAV and requests ambient playback alongside other apps. Unsupported browsers may interrupt other audio.
- Cues schedules individual Web Audio sounds while the page is visible. Missed sounds are skipped when returning.

For a quick check, start a podcast, open the demo, select a mode and press Play. A fresh demo starts 48 seconds into a station. Listen for the next announcement after 12 seconds and the next station after another 20 seconds. Repeat with the screen locked.

The site ships with the spoken prompts in `voice.js`. After adding or renaming a station, run `./make-voice.ps1` on Windows with Microsoft Zira Desktop installed to regenerate them.

## Data

Workouts and settings stay in the current browser. Export history from the menu to make a backup before clearing site data or switching devices. Importing replaces the history and settings in that browser.

## Hosting

The site uses relative paths and needs no build step. For GitHub Pages, publish the root of the main branch. The site includes the station photos and runs without external services.
## Changing the circuit

Edit the `stations` list at the top of `app.js`. Its order sets the station numbers. Each row has a permanent numeric ID, display name, measurement type, and photo index. For example, Mid row is station 8 but its ID is 6.

- Rename or move a row without changing its ID.
- Add a station with a new ID and a photo index from `photos.js`. Append new photos to preserve existing indices.
- To remove an exercise, move its row to `retiredStations`. Keep its ID, type, and photo available for old backups and Progress. Give a replacement exercise its own ID.

Completed workouts store the station label alongside the ID. Older workouts use their saved order and the available name when first upgraded. An in-progress workout keeps its route until it ends. The next workout uses the current list.
