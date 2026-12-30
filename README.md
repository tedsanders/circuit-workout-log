# Circuit Workout Log

A mobile workout log for a 20-station circuit with 60 seconds of exercise and 15 seconds to change stations.

Open [index.html](index.html) in a browser. The timer starts paused. Pick a station, then press play at the gym's start bell. Swipe between stations to review sets. Drag the timeline to change upcoming stations while running or to adjust the clock while paused.

[demo.html](demo.html) uses five fictional workouts and a separate local storage key.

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
