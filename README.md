# Emberwell

**A spinning black hole you can fly around, in the browser.** Every ray of light follows Einstein's equations. So do up to 5.2 million glowing particles.

[![Emberwell trailer: a spinning black hole, first with straight light, then with gravity bending it](docs/trailer-preview.webp)](https://suryasreenivasan.github.io/#trailer-emberwell)

[▶ Watch the trailer with sound](https://suryasreenivasan.github.io/#trailer-emberwell)

![A spinning black hole: a bright disk of gas, with its far side bent up over a dark shadow](docs/emberwell.jpg)

**[Open it in your browser](https://suryasreenivasan.github.io/emberwell/)**

Nothing in the picture is painted on. The dark shadow, the thin ring of light, the arch over the top and the bent stars all come out of the maths.

## What you can do

- **Take the tour.** Ten short stops explain what you are seeing and move the simulation as they go. Each one shows its equations.
- **Look around.** Drag to turn, scroll or pinch to zoom. Change the spin, angle, temperature and speed of time.
- **Switch effects off.** Turn off light bending, beaming or reddening to see what each one does.
- **Launch your own light or matter** and watch where it goes, in the main view and on a map.
- **Pause and wait.** The picture sharpens with all 5.2 million particles. Then save it.

## Run it

You need Python and nothing else.

    python serve.py

Then open http://127.0.0.1:8870. Every path is relative, so it also works on GitHub Pages as it is. It needs a browser with WebGL 2.

## The science in one minute

- **Light bends.** Space near a black hole is curved, so the straightest path light can take is a curve. The far side of the flat disk looks like an arch because its light is bent over the top.
- **The shadow** is every direction from which no light can reach you.
- **One side is brighter** because the gas there is rushing towards you at around half the speed of light.
- **The hole drags space round with it.** Close in, nothing can stand still.
- **There is a last stable orbit.** Inside it, gas falls in. The faster the hole spins, the closer that orbit is.

## How it works

- **Light.** The graphics chip follows one ray back from each pixel through the Kerr metric, with a fourth-order Runge–Kutta method and a step that shrinks near the hole. The equations use 1/r and a direction on a sphere, which behave well at the poles and at turning points. The paths are kept until the camera or the hole changes. See [js/shaders.js](js/shaders.js) and [js/kerr.js](js/kerr.js).
- **Matter.** The page works out 4,000 different orbits in double precision, 200 of them plunges. A black hole looks the same at every moment and from every side, so one orbit started at another time or angle is still an exact orbit. Each particle takes one of the 4,000 and its own starting point. Its place is worked out from its number, so the particles need no stored list. See [js/orbits.js](js/orbits.js).
- **Bending the particles' light.** The light map is turned inside out to give a table: for each place in the disk, where on the screen does its light arrive? Every particle is drawn through it twice, once for each of its two brightest images.
- **Colour.** The exact frequency ratio multiplies the gas temperature, and the blackbody law gives the colour and brightness. Disk temperature follows Page and Thorne's formula.

## Tests

    python dev/test.py

This needs numpy, and Edge or Chrome. It takes ten minutes or more on a small laptop. `python dev/test.py quick` runs the physics only.

The page is checked against [dev/reference.py](dev/reference.py), which solves the same paths another way: Hamilton's equations in Kerr–Schild coordinates, in double precision. That reference is itself checked against known results.

| Check | Result |
|---|---|
| Horizon, ergosphere, last stable orbit, light orbit at spins 0, 0.9 and 0.998 | match the published formulas |
| Shadow outline against Bardeen's formula (reference) | within 0.08% of its radius |
| Shadow drawn by the graphics chip | area within 0.03% |
| Weak bending against theory, passing at 100, 300 and 1,000 GM/c² | 0.041223 / 0.041178, 0.013466 / 0.013464, 0.004012 / 0.004012 radians |
| No spin, against the exact Schwarzschild bending | within 6 × 10⁻⁸ radians |
| Energy, angular momentum, Carter's constant and the light/matter condition | drift under 1.1 × 10⁻⁶ |
| Where light meets the disk, graphics chip against reference | typical miss 0.00003 GM/c², worst 0.004 (one pixel is 0.03) |
| Escape or capture, 1,500 pixels at each spin | no mismatches |
| Disk heat against the Page–Thorne integral | within 0.02% |
| Orbiting and falling particles against the reference, whole life | worst miss 0.04%, at spin 0.998 |
| Colour shift of each particle | typical error 2 × 10⁻⁷ |

The tests also use the page like a visitor would, at desktop and phone size: the tour, every control, the launches and saving a picture. They fail on any console error.

## Speed

Measured by `python dev/bench.py` on a laptop with Intel UHD Graphics.

| Level | Particles | Picture size | Still camera | Moving camera |
|---|---|---|---|---|
| Phone | 320,000 | 895 × 503 | 18–29 ms | 30–39 ms |
| Low | 640,000 | 1116 × 627 | 33–51 ms | 45–66 ms |
| Medium | 1,300,000 | 1366 × 768 | 50–94 ms | 83–126 ms |
| High | 2,600,000 | 1366 × 768 | 75–118 ms | 115–200 ms |
| Full | 5,200,000 | 1366 × 768 | 154–209 ms | 139–152 ms |

These are the lowest and highest typical (median) frame times from two or three runs. Full runs at 5 to 7 frames a second. Another 3D program was running each time and the load kept changing, so a quiet laptop should do better, but that has not been measured. That is also why Full can look faster with the camera moving.

The page starts low and picks a level by itself. You can also choose one. The number at the top left is always the number of particles really being moved and drawn.

## Trailer

Every frame is drawn by the page itself, with all 5.2 million particles. The music is made in code. To make it again you need ffmpeg, Pillow and numpy:

    python dev/trailer/music.py
    python dev/trailer/film.py full

## What is simplified

- Particles do not push on each other, and there is no magnetism or gas pressure. Real gas drifts inwards because of those. Here each particle keeps its orbit for one to three turns, fades, and starts again.
- The swirls are a noise pattern sheared by the real orbital speeds, not a fluid simulation.
- Part of the light comes from a smooth thin sheet of gas under the particles.
- The standard disk model gives no light inside the last stable orbit. The falling gas is given half the peak temperature so that you can see it.
- Light is treated as arriving from everywhere at once.
- Particles are shown in two images. The smooth gas has three.
- No polarisation, no scattering, and no disk light falling back on the disk.
- Brightness is squeezed to fit a screen, and the disk is far cooler than a real one, which would shine in X-rays. A switch shows the true contrast. Exposure also follows the spin, like a camera's iris, so that the outer disk stays visible.
- The stars are invented. They are not our sky.

## What is weak

- All 5.2 million particles run at only a few frames a second on this laptop. Browsers on Windows draw points in a slow way, and that is most of the cost.
- Particles off the disk plane are placed with a first-order step. Seen nearly edge-on, a few land some pixels off.
- When the camera is close, single particles look like grain.
- It was tested at phone size, but not on a real phone.

## Sources

Kerr (1963), Carter (1968), Bardeen, Press and Teukolsky (1972), Bardeen (1973), Novikov and Thorne (1973), Page and Thorne (1974), Luminet (1979), James and others (2015). Full references are in the page, under Controls, Notes.

## Licence

[MIT](LICENSE). Everything is made in code. There are no downloaded images, models or libraries.
