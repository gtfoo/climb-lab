# Climb Lab

Work out the beta before you climb. Set your feet, hips and free leg, make the move, and see your centre of
gravity and the load on every hold. Two problems so far: the barn door (flagging) and the long reach (hip turn).

```bash
npm install
npm run dev      # http://127.0.0.1:4020
npm test         # physics checks, and the expected outcome of each technique
npm run build    # static site in dist/
```

## How it works
- `src/body.js`: the jointed body. Pose numbers plus holds give joint positions and bone rotations.
- `src/forces.js`: which pushes at the holds keep that body still, asking least of the grips.
- `src/solve.js`: searches for the pose a climber would settle into. Hold types and their limits are here.
- `src/judge.js`: turns the result into stuck it, barn door, out of reach, or hand came off.
- `src/effort.js`: muscle colours, estimated from the turning load at each joint.
- `src/problems.js`: the problems. Hold positions are metres across and up the wall.
- `tools/scan.mjs`: lists which techniques work for a hold layout. Use it when setting a new problem.

## What the numbers are not
Hold strengths, joint limits and the 1.75 m average body are reasonable guesses, not measurements. Moves are
judged as held positions, apart from jumps (`src/dyno.js`), which are worked out as a push from the legs, a flight and a catch. Other momentum
(deadpoints, swinging) is not modelled.

## Licences
- Climber: MakeHuman base mesh, CC0 (`assets-src/makehuman/LICENSE.ASSETS.md`). `npm run model` rebuilds both climbers. The physics always works on the man's measurements; the woman is drawn at the same size with her hands and feet on the same points, so every wall plays the same.
- Muscle figure (`models/muscles.glb`): copied from the exercise-anatomy project. Adapted from BodyParts3D
  (The Database Center for Life Science, CC BY-SA 2.1 Japan) via Z-Anatomy (CC BY-SA 4.0). Keep the credit line
  on the page; adapted versions of this file must stay CC BY-SA.

## Dragging, falling and "Why?"

- Drag a hand, a foot or the hips with a mouse or a finger. The grabbed part follows the pointer and the body is re-solved in a worker (about 15 to 40 ms each on a laptop CPU). Dragging empty wall turns the view. The hips move in the plane facing you, so turn the view side-on to move them in or out.
- Let go near a hold to grab it. If the position can't be held (out of reach, swinging, a hand peeling off or overloaded, an arm giving out, no hands or no feet on), the climber falls. "Why?" puts them back at the failure and explains it. "Go back" returns to the last position that held.
- The muscle view shows idle muscles in flat grey; yellow to dark red means more work. Idle muscles over a hard-working deep one turn see-through. This is an estimate from joint loads, not a measurement.
- `node tools/drag.mjs <cross|barn|hips|misc|feet|two|muscles|far> [touch]` drives the page with real mouse or touch events. It needs the dev server running.

## Walls, moves and controls

- `src/problems.js` holds the single-move lessons, the boulders (V0 to V5) and the roped climbs (5c to 7a). The newest routes wander sideways and each has one or two moves clearly harder than the rest. Grades are estimates. Every lesson has a wrong way that must fail and a right way that must work (`test/lessons.test.js`). `node tools/climb.mjs <id> v` has the model climber climb a wall and prints its beta and loads; `test/climb-*.test.js` fails if a wall can't be topped.
- A move is a hand and a hold. Choose them under "Reach with" and press "Make the move", or drag that hand to the hold: both run the same check. A fall puts you back at the last position that held.
- `src/beta.js` finds the smallest change of feet, hips or free leg that makes a reach work. Climbs use it for hints.
- Controls: Drag only, Buttons only, or Drag + buttons. Small screens start in Drag only, others in both; the choice is remembered. In Drag only, tap a crossed free foot to switch it between behind and in front.
- The tutorial opens on the first visit and from "How to play". `tools/drag.mjs teach` plays it.
- Legs have limits too: ankle, foot roll, knee twist and hip roll (`LEG` in `src/body.js`). A standing leg past them is refused as "Leg can't bend that way". `tools/legs.mjs` measures them; add positions people report as impossible to `REPORTED` there, and `test/legs.test.js` keeps them fixed.
- Each foot turns by itself, or can be set to toes in, at the wall or out. In Drag only, tap a standing foot to cycle through them.

## Jumps

A hold with `dyno: true` (`jumps: ['e']` in `climb()`) is too far to reach and is jumped for with both hands: pull the hips down and flick them toward it, or use the Down / up slider and the Jump button, which aims for you. `leap` in `src/dyno.js` turns the sink and the flick into a flight and the load of the catch. Partway up a climb the feet then go back on by themselves (`landings` in `src/beta.js`). The model climber jumps too (`findJump`), and `test/dyno.test.js` checks that each jump goes and can't be skipped. Grades count the catch as a pull, so they say little about how hard the timing is.

## Your own walls

Build opens a builder (`src/build.js`): tap to add a hold, drag to move it, tap one to change it. The start and finish follow from the holds: lowest to highest, or end to end for a traverse. "Check it" sends the model climber up and estimates a grade. Walls are kept in the browser's own storage. A shared link carries the whole wall after the `#`, so the server never sees it, and everything read from a link is checked in `src/walls.js`. The order of `TYPES` there is part of every link: only add to the end.

### From a photo

`src/photo.js` (the screen) and `src/spot.js` (the image maths). You mark four corners of a flat section (the crux, say; it can be anywhere up the wall) and its height; the picture is straightened, holds matching a tapped colour are found, and the builder opens with the photo behind them. It runs in the browser and the photo is never sent anywhere. Hold types and tilt are guesses from outlines. `node tools/drag.mjs photo` photographs one of the game's own walls from an angle and rebuilds it.

### Rotation, hold types and volumes

Any hold can carry a `tilt` in degrees, a full circle either way, set with the ↻ handle or the Rotate slider; `turned` in `src/solve.js` turns its pull, the hand and its shape together. Past about 110° from upright an edge is held from below, like an undercling. A ball has no tilt: it is held on whichever side is away from the other holds in use. A rail gives each hand its own half. Small footholds carry about half a body weight and big ones forgive more. Walls lean from a 20° slab to a 40° overhang.

Volumes (`src/volumes.js`) are raised pyramids, wedges and boxes. Their faces are added to the wall as extra places (`type: 'face'`) that hold by friction alone, holds on them are lifted and turned to match, and the climber's knees, hips and elbows are kept out of them. `node tools/drag.mjs volume`, `rotate` and `grips` try all this in the browser.

### How the search works

`solve` in `src/solve.js` takes many short looks from scattered guesses, then refines the best ones, first against a wall that gives a little and then against a hard one. Knees, thighs, hips and elbows can't enter the wall or a volume. Every built-in route has to pass this full search from two different starts (`tools/climb.mjs`), and every lesson has to fail the wrong way and work the right way (`test/lessons.test.js`).

### Strength used, and limited energy

`src/strength.js` adds up how hard each grip, elbow and shoulder works, squared, times seconds. Every lesson and climb ends with your total, your best and the model climber's. The seconds are fixed per move and per foot or hip change, so thinking is free. In Climb, players can switch on limited energy: each arm has a tank that drains in real time and refills when that arm rests. A tank holds one and a half times what the model climber's way takes at 5 seconds a move.

After changing a built-in wall or the physics, run `node tools/par.mjs` to redo the model climber's numbers in `src/par.js`. A test fails if a wall changed and they weren't redone.

### Dyno, as a trial

Open the page with `?dyno`. Pull the hips down, flick them up toward the hold and let go. `src/dyno.js` works out the jump: how far the legs push, the take-off speed, the flight under gravity, and whether the hands arrive slowly enough for the hold to stop you. It isn't linked from the page yet.

### Hints

Nothing helps you at first. After three failed tries in a lesson the part to change lights up, and after five so does the place to put it, one step at a time (`src/guide.js`). On a climb, three falls from the same holds bring up a hint button that works out the next move and shows it on the wall.

### Tired arms

A lesson with `hang` has nothing to reach for: hold on for that many seconds before either arm's energy (`tank`) runs out. It uses the same drain as limited energy, `flow` in `src/strength.js`. A climb ends with both hands on the top hold; `bothOnTop` in `src/beta.js` lists the positions to try.

### The physics text

"Show the physics" under Check it is written by `src/physics.js` from the attempts `climbWall` makes.

## Feedback

The Feedback box posts to `/api/feedback`, handled by `server/feedback.mjs`: no dependencies, loopback only, port 3009, mails through Resend. Its settings (`FEEDBACK_TO`, `FEEDBACK_FROM`, `RESEND_API_KEY`) live only in a private file on the server. The button appears, and the program is deployed, once the repository variable `FEEDBACK` is `1`.
