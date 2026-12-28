# Circuit Workout Log

A mobile workout log for a 20-station circuit with 60 seconds of exercise and 15 seconds to change stations.

Open [index.html](index.html) in a browser. The timer starts paused. Pick a station, then press play at the gym's start bell. Swipe between stations to review sets. Drag the timeline to change upcoming stations while running or to adjust the clock while paused.

[demo.html](demo.html) uses five fictional workouts and a separate local storage key.

## Data

Workouts and settings stay in the current browser. Export history from the menu to make a backup before clearing site data or switching devices. Importing replaces the history and settings in that browser.

## Hosting

The site uses relative paths and needs no build step. For GitHub Pages, publish the root of the main branch. The site includes the station photos and runs without external services.
