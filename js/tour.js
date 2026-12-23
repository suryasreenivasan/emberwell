// The guided tour. Each stop sets the scene, says one thing, and offers something to try. "e" is the equations, always shown under the text.
const eq = s => `<span class="eq">${s}</span>`;
export const STOPS = [
  { t: 'A black hole, lit by its own dinner', set: { a: .9, incl: 80, dist: 48 }, speed: 6,
    b: `<p>The dark patch is a black hole that spins. The glowing disk is gas going round it, hot enough to shine. Nothing here is a painted picture: the page works out where every ray of light goes, using Einstein’s equations.</p><p>The specks in the disk are particles. Each one follows its own true path round the hole.</p>`,
    e: `<p>Everything comes from the Kerr metric, which describes empty space round a spinning mass. It has only two numbers: mass M and spin a. Lengths are in units of GM/c², so the picture is the same for a small hole and a giant one.</p>${eq('r₊ = 1 + √(1 − a²) &nbsp; (the horizon)')}` },
  { t: 'Straight lines in bent space', set: { a: .9, incl: 62, dist: 48 }, speed: 8, rings: .5, map: 1, lines: 'fan',
    b: `<p>A <b>geodesic</b> is the straightest path there is. Near a black hole space and time are bent, so even the straightest path curves.</p><p>Here are seven rays of light sent in side by side. Far ones bend a little. Close ones swing round. The closest never come back.</p>`, act: [['Send them again', 'again']],
    e: `<p>Along every geodesic four things never change: energy E, spin round the axis L, Carter’s constant Q, and the mass of the thing moving. That is enough to fix the whole path.</p>${eq('(dr/dλ)² = [E(r²+a²) − aL]² − Δ[μ²r² + (L−aE)² + Q]')}${eq('(dθ/dλ)² = Q − cos²θ [a²(μ²−E²) + L²/sin²θ]')}<p>Δ = r² − 2r + a², and μ is 0 for light. Far from the hole, a ray that misses by b bends by about 4/b, the bending measured at the 1919 eclipse.</p>` },
  { t: 'The shadow', set: { a: .9, incl: 80, dist: 34, dust: .1, gas: .16 }, speed: 6,
    b: `<p>The dark middle is not the hole itself. It is the hole’s <b>shadow</b>: every direction from which no light can reach you, because that light would have had to come out of the hole.</p><p>It looks more than two and a half times as wide as the hole, because gravity pulls in light that would have missed. Spin also flattens one side of it.</p>`, act: [['Spin off / on', 'spin']],
    e: `<p>The edge is made by light that circles at an unstable radius r before escaping. For each such r:</p>${eq('ξ = L/E = −(r³ − 3r² + a²r + a²) / [a(r−1)]')}${eq('η = Q/E² = r³(4a² − r(r−3)²) / [a²(r−1)²]')}<p>With no spin the edge is a circle of radius √27 ≈ 5.196. The tests compare the picture with this formula.</p>` },
  { t: 'You can see the back of the disk', set: { a: .9, incl: 82, dist: 48 }, speed: 6,
    b: `<p>The disk is flat, like a record. So what is the arch over the top? It is the part of the disk <b>behind</b> the hole. Its light starts upwards, then gravity bends it over the hole and down to you.</p><p>The band underneath is the bottom of the disk, seen the same way.</p>`, act: [['Bending off / on', 'lensing']],
    e: `<p>The page follows each ray backwards from your eye with a fourth-order Runge–Kutta method, and notes every time it crosses the plane of the disk: 1st crossing = arch and front, 2nd = underside, 3rd = part of the thin ring.</p>` },
  { t: 'The photon ring', set: { a: .9, incl: 65, dist: 17, dust: .35, gas: .5 }, speed: 4, map: 1, lines: 'ring',
    b: `<p>The thin bright line hugging the shadow is light that went <b>round the hole</b> before it reached you.</p><p>At one special distance light can even go in a circle. It is like a pencil balanced on its tip: the smallest nudge sends it in or out. The path on the map shows one ray going round and then leaving.</p>`, act: [['Send it again', 'again']],
    e: `<p>Circular light orbits in the plane of the disk are at</p>${eq('r = 2{1 + cos[⅔ arccos(∓a)]}')}<p>which is 3 with no spin. Each extra half turn makes a thinner ring inside the last one. This page draws the first three crossings.</p>` },
  { t: 'Why one side is brighter', set: { a: .9, incl: 78, dist: 48 }, speed: 6,
    b: `<p>The gas on the left is coming towards you at around half the speed of light. Its light is squeezed: bluer and much brighter. On the right it is moving away, so it looks redder and dimmer.</p><p>It is the same effect that makes a siren change pitch as it goes past.</p>`, act: [['Beaming off / on', 'doppler']],
    e: `<p>The frequency ratio g is exact, from the photon and gas four-momenta:</p>${eq('g = 1 / [uᵗ − λu<sup>φ</sup> − (p<sub>r</sub>/E)u<sup>r</sup> − (p<sub>θ</sub>/E)u<sup>θ</sup>]')}<p>Hot-body light of temperature T is seen as hot-body light of temperature gT. Total brightness goes as g⁴, so g = 1.5 means five times brighter.</p>` },
  { t: 'Time runs slowly down there', set: { a: .9, incl: 74, dist: 26 }, speed: 6, rings: .5, clocks: 1,
    b: `<p>Light loses energy climbing away from the hole, so gas near the middle looks redder. For the same reason, clocks near the hole run slow.</p><p>One clock is far away. The other rides on the inner edge of the disk, the blue-green line.</p>`, act: [['Reddening off / on', 'gravity']],
    e: `${eq('dτ/dt = 1/uᵗ = √(1 − 3/r + 2a/r<sup>3/2</sup>) / (1 + a/r<sup>3/2</sup>)')}<p>Part of this is gravity and part is speed. The switches split them by using an observer who stands still in the dragged space at each place.</p>` },
  { t: 'Space itself is dragged round', set: { a: .95, incl: 35, dist: 30, dust: .25, gas: .25 }, speed: 7, rings: .7, map: 1, lines: 'drop',
    b: `<p>This particle was dropped straight in, with no turning of its own. It still ends up going round. A spinning hole <b>drags space</b> with it, and everything in that space too.</p><p>Inside the pink line, the <b>ergosphere</b>, nothing can stand still, not even light aimed backwards.</p>`, act: [['Drop it again', 'again'], ['Drop it with no spin', 'drop0']],
    e: `<p>Something with no angular momentum still turns at</p>${eq('ω = 2ar / [(r²+a²)² − a²Δ sin²θ]')}<p>The ergosphere reaches r = 1 + √(1 − a²cos²θ), which is 2 at the equator for every spin.</p>` },
  { t: 'The last safe orbit', set: { a: .5, incl: 58, dist: 26 }, speed: 6, rings: .8, map: 1, lines: 'isco',
    b: `<p>Planets can circle a star at any distance. Not here. Inside the blue-green line, the <b>innermost stable orbit</b>, no circle holds: a tiny push and you spiral in.</p><p>Faster spin lets gas orbit closer. That is how astronomers measure the spin of real black holes.</p>`, act: [['No spin', 'a0'], ['Fast spin', 'a998']],
    e: `${eq('r = 3 + Z₂ − √[(3 − Z₁)(3 + Z₁ + 2Z₂)]')}<p>It is 6 with no spin, 2.32 at a = 0.9 and 1.24 at a = 0.998. In the standard thin-disk model the light stops here. The falling gas is given a made-up faint glow so that you can see it.</p>` },
  { t: 'Your turn', set: { a: .9, incl: 80, dist: 48 }, speed: 6,
    b: `<p>Drag to move round the hole. Scroll or pinch to zoom. Open <b>Controls</b> to change the spin, heat and angle, or to launch your own light and matter.</p><p>Press <b>Pause</b> and wait: the picture sharpens by itself, using all 5.2 million particles.</p>`, act: [['Open the controls', 'panel'], ['What is simplified?', 'about']],
    e: `<p>The notes list what is exact, what is simplified and where the equations come from.</p>` }];

export const ABOUT = `
<h3>What is real</h3><ul>
<li>Light follows exact light paths of the Kerr metric. The shadow, photon ring, arch and bent stars all come out of that. None are drawn on.</li>
<li>Matter follows exact paths too. There are 4,000 different orbits, worked out in double precision. Each particle rides one of them, with its own starting time and direction. That is still exact, because a spinning black hole looks the same at any time and from any side.</li>
<li>Each particle’s own speed sets its colour and brightness, through the exact frequency ratio.</li>
<li>Disk temperature follows the Page–Thorne formula. Colours come from the blackbody law and the eye’s response.</li>
<li>The number at the top left is the number of particles really moved and drawn.</li></ul>
<h3>What is simplified</h3><ul>
<li>Particles do not push on each other or feel magnetism or gas pressure. Real disk gas does, and that is what makes it drift inwards. Here each particle keeps its orbit for one to three turns, fades out, and starts again elsewhere on it.</li>
<li>The swirls are a noise pattern that gets sheared by the real orbital speeds. They are not a fluid simulation.</li>
<li>Part of the light is a smooth, very thin sheet of gas under the particles. You can hide either one.</li>
<li>The standard disk gives no light inside the innermost stable orbit. The falling gas is given half the peak temperature there so that you can see it.</li>
<li>Light is treated as arriving at once from everywhere. Really, light from the back sets off a little earlier.</li>
<li>Particles above or below the plane are placed with a first-order step along the bent ray. This is worst when the disk is seen nearly edge-on.</li>
<li>Particles are drawn in their first two images. The smooth gas has three.</li>
<li>No polarisation, no scattering in the gas, no light from the disk hitting itself again.</li></ul>
<h3>Adjusted for your eyes</h3><ul>
<li>The real range from bright to dark is far too big for a screen. The “true contrast” switch shows it without squeezing. Normally brightness is raised to the power 0.42, then film-style toned, with a slight glow round bright parts. Exposure also changes with spin, like a camera’s iris, so the outer disk stays visible.</li>
<li>A real disk round a black hole of a few suns is about ten million degrees and shines in X-rays. The temperature slider picks a cooler disk that your eyes could see.</li>
<li>The stars are invented, with realistic colours and numbers of bright and faint ones. It is not a map of our sky.</li></ul>
<h3>Sources</h3><ul>
<li>R. P. Kerr, <i>Physical Review Letters</i> 11, 237 (1963): the metric.</li>
<li>B. Carter, <i>Physical Review</i> 174, 1559 (1968): the fourth constant.</li>
<li>J. M. Bardeen, W. H. Press and S. A. Teukolsky, <i>Astrophysical Journal</i> 178, 347 (1972): orbits, and observers who do not rotate.</li>
<li>J. M. Bardeen, in <i>Black Holes</i>, ed. DeWitt and DeWitt (1973): the outline of the shadow.</li>
<li>I. D. Novikov and K. S. Thorne, in the same book (1973), and D. N. Page and K. S. Thorne, <i>Astrophysical Journal</i> 191, 499 (1974): the thin disk.</li>
<li>J.-P. Luminet, <i>Astronomy and Astrophysics</i> 75, 228 (1979): the first computed picture of a disk round a black hole.</li>
<li>O. James and others, <i>Classical and Quantum Gravity</i> 32, 065001 (2015): how spinning black holes were drawn for film, and how star images behave.</li>
<li>C. Wyman, P.-P. Sloan and P. Shirley, <i>Journal of Computer Graphics Techniques</i> 2 (2013): the eye-response curves.</li></ul>`;
