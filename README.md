# Sonora

A browser-based 3D sand plate with a synthesised soundscape. Requires WebGL 2. All assets are local, with Three.js r180 and its MIT licence in vendor/. No build step, API keys or backend.

[Play Sonora](https://mrlexinky.github.io/Cymatics/)

## Development

GitHub Pages serves the root of the main branch.

For local development run `python3 -m http.server 8000 --bind 127.0.0.1` here and open http://localhost:8000. Opening index.html directly from disk can block JavaScript modules. Use HTTPS for capture on a hosted site.

## Controls

- Tap the piano or hold several keys for chords. A S D F G H J K play the white keys from C to the next C. W E T Y U play the sharps. Use [ and ] or the octave controls to shift the keyboard.
- Tap the frequency to enter an exact value or drag the slider. Play tone generates a sine wave. The adjacent minus and plus controls change the frequency by 1 Hz.
- Audio offers an ambient soundscape, microphone, local file and, on supported desktops, system audio. Choose Entire Screen and enable system audio in the browser picker. The square stop control releases capture. Playing a key or setting the frequency also switches back to manual control.
- On iPhone, use touch, microphone or a file. Safari cannot capture other apps’ playback. Audio is processed locally. The site does not record or upload screen or sound.
- Drag the plate to rotate, pinch or scroll to zoom. Settings include background, sand amount, vibration, orbit, pause and reset. Full screen hides controls.

The grains approximate Chladni figures by moving down a simulated vibration energy field. Notes set the wave modes and chords introduce interference. This is a visual instrument, not a calibrated physical model.
