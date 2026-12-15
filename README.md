# Sonora

A browser-based 3D sand plate with a synthesised soundscape. Requires WebGL 2. All assets are local, with Three.js r180 and its MIT licence in vendor/. No build step, API keys or backend.

[Play Sonora](https://mrlexinky.github.io/Cymatics/)

## Development

GitHub Pages serves the root of the main branch.

For local development run `python3 -m http.server 8000 --bind 127.0.0.1` here and open http://localhost:8000. Opening index.html directly from disk can block JavaScript modules. Use HTTPS for capture on a hosted site.

## Controls

- Tap the piano or hold several keys for chords. A S D F G H J K play the white keys from C to the next C. W E T Y U play the sharps. Use [ and ] or the octave controls to shift the keyboard.
- Tap the frequency to enter an exact value or drag the slider. The resonance arrows step through the disc’s natural frequencies. Play tone generates a sine wave. The adjacent minus and plus controls change the frequency by 1 Hz.
- Audio offers an ambient soundscape, microphone, local file and, on supported desktops, system audio. Choose Entire Screen and enable system audio in the browser picker. The square stop control releases capture. Playing a key or setting the frequency also switches back to manual control.
- On iPhone, use touch, microphone or a file. Safari cannot capture other apps’ playback. Audio is processed locally. The site does not record or upload screen or sound.
- Drag the plate to rotate, pinch or scroll to zoom. Settings include background, sand amount, vibration, orbit, pause and reset. Full screen hides controls.

## Plate model

The simulator uses a linear Kirchhoff–Love disc with an ideal clamped rim. The assumed aluminium disc is 400 mm across and 0.5 mm thick, with Young’s modulus 69 GPa, density 2700 kg/m³, Poisson ratio 0.33 and modal damping ratio 0.008. The point drive sits 112 mm from the centre. These choices define this virtual instrument.

The solver uses ordinary and modified Bessel functions, imposing zero displacement and zero radial slope at the rim. It sums the complex driven response of 256 mode families up to 6.6 kHz. The tuner steps through natural frequencies. Nearby modes can both respond to the same tone, particularly at 430.75 and 430.91 Hz. For an isolated example, try 122.32 Hz and look for an interior circle near 38% of the plate radius.

The keyboard drives the model with equal-power note fundamentals. It retains the last pitch after release so the figure can settle. Live audio and files use their strongest detected spectral peak. The ambient setting uses the selected frequency. The display uses a normalized RMS acceleration map, with gain compression and stochastic grain migration toward quiet regions. It omits transient beating, contact mechanics and grain collisions. It does not predict absolute grain motion or represent a measured plate.

Run `node --test tests/physics.test.mjs` with Node 22.19 or later. Reference values come from A. W. Leissa, [Vibration of Plates, NASA SP-160](https://ntrs.nasa.gov/citations/19700009156), tables 2.1 and 2.2.
