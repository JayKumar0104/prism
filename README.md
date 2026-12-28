# PRISM workshop simulations

Eight hands-on computer hardware simulations for Grades 3 to 6, one or two for each of the six PRISM workshops.

**Open them here: https://jaykumar0104.github.io/prism/**

## The simulations

| Workshop | Simulation | Folder |
|---|---|---|
| 1. Inside a computer | Open a Picture | [sim_open_a_picture](sim_open_a_picture) |
| 1. Inside a computer | Build a Computer | [sim_build_a_computer](sim_build_a_computer) |
| 2. Memory and storage | Leaky Memory | [sim_leaky_memory](sim_leaky_memory) |
| 2. Memory and storage | Which Slots? | [sim_which_slots](sim_which_slots) |
| 3. CPUs, GPUs and specialized processing | Render Race | [sim_render_race](sim_render_race) |
| 4. Power, cooling and physical engineering | Shape the Heatsink | [sim_heatsink](sim_heatsink) |
| 5. Networks and communication | Save the Call | [sim_save_the_call](sim_save_the_call) |
| 6. Modern computing systems and engineering design | Build an AI Machine | [sim_ai_machine](sim_ai_machine) |

## Choose which workshop shows

Open [now.js](now.js), press the pencil, change the last line, and commit.

- `window.PRISM_NOW = "all";` shows all six workshops
- `window.PRISM_NOW = [2];` shows only Workshop 2
- `window.PRISM_NOW = [2, 3];` shows Workshops 2 and 3

A link can also choose for itself, whatever `now.js` says: add `?w=2` for Workshop 2, or `?w=all` for every workshop.

## Visit counts

The online copy counts visits to each page with [GoatCounter](https://www.goatcounter.com), without cookies. The code is in `shared/counter.js`. Delete that file to stop counting.

## What is where

- `index.html`: the home page
- `now.js`: which workshops show on the home page
- `sim_...`: one folder for each simulation. `steps.js` holds its instructions, and `index.html` is the page
- `shared`: the photos, fonts, step guide and styles that several simulations use
- `credits`: photo credits, and the font and software licenses

## Run it without internet

Download the repo as a ZIP, unzip it, and open `index.html` in Chrome or Edge.
