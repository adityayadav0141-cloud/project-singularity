# Project Singularity

Open Singularity.html directly in a modern WebGL 2 browser. It contains Three.js, the shaders and the entire application. No internet connection or build step is needed.

## VS Code

1. Extract the source ZIP and open its folder in VS Code.
2. With Node.js installed, open Terminal → New Terminal and run `node server.cjs`.
3. Visit http://127.0.0.1:8743/ and refresh after edits. If the preview is already running, use the existing server or change the port in server.cjs. Stop a terminal server with Ctrl+C.
4. Run `node build.cjs` to regenerate the standalone Singularity.html after editing. The developer server serves index.html directly.

## Explore

Drag to orbit, right-drag to pan, scroll or pinch to zoom. Double-click an object to follow it. Use WASD and Q/E to translate, Shift for boost, Space to pause, R to reset, F for fullscreen, C for cinematic, H for interface visibility and Escape to return to orbit. Use two fingers to pan and pinch to zoom. On touch screens tap the cinematic view to exit.

The Orbit menu contains the flight and physics sequences. Spawn object offers an orbital launch or a drag gesture. Drag from the starting position toward the desired velocity. The camera icon exports the canvas without the interface. Enable sound before starting a recording to include the generated soundtrack. The microphone is never used. Select the aspect ratio before recording. Click Stop & download when finished. Recordings are held in memory until stopped. Video support and format depend on the browser.

## Implementation

- space.js integrates u″ = 1.5u² − u for u = Rₛ/r with fourth-order Runge–Kutta steps of 12/639 radians. A nonuniform 3072 × 640 lookup texture stores reciprocal radius and deflection. The fragment shader samples successive crossings of the equatorial plane and evaluates turbulent thermal emission. A half-float framebuffer where supported feeds multiscale bloom, a filmic curve and grain.
- objects.js runs test bodies, velocity Verlet integration, path previews, particle orbits and debris. The trajectory uses a coarser step than the simulation. The central force ignores interactions between bodies. Escape speed is √2 times Newtonian circular speed. Tidal stretching, particle bursts and absorption are illustrative. Light tracers are constant-speed visual guides separate from the background ray solver.
- main.js handles rendering, camera, interface, sonification and exports. Quality sets a resolution ceiling and measured frame rate adjusts pixel count. Real speed varies by hardware. The unsupported hardware fallback provides a compatibility message.

## Scope

This is an artistic simulation. The exterior metric is Schwarzschild. Spin modifies disk appearance and motion without Kerr frame dragging. The camera offset, redshift, Doppler intensity and near-horizon view are approximate. At grazing angles the shader integrates a Gaussian plasma layer with 20 depth samples. The main disk uses a turbulent sheet with approximate circular-flow Doppler transfer and an analytic photon ring. Star filtering follows the local lens distortion. The optional magnetic field is schematic. Sky objects are procedural. Nearby meshes are rendered separately without lensing. The angular lookup has finite resolution near the critical impact parameter.

Mass uses a compressed logarithmic scene scale. The simulation runs in scaled time with a visual gravity multiplier. Telemetry uses SI constants for physical radii and unmodified Schwarzschild scales. The clock comparison uses stationary observers and excludes velocity effects. Preset spin and color temperatures are illustrative. No scientific inference should be drawn from the animation.

## Browser smoke test

Run `npm ci` for the optional test and formatting dependencies. Run `npm test` with Node.js 22.12 or newer to rebuild the offline file, check orbit closure, escape, tidal breakup, absorption and cleanup, and run the browser checks. This test defaults to Windows Brave. Set BROWSER_PATH to another Chromium executable if required. It writes preview.jpg and mobile.jpg and checks for browser errors, PNG dimensions and WebM audio and video tracks.

Three.js r180 is bundled under the MIT license in vendor/LICENSE.



## Rogue Black Hole

Choose **Orbit → Rogue Black Hole**, or open http://127.0.0.1:8743/?mode=rogue after starting the server. The offline HTML has the same mode menu. The encounter starts with autopilot and the Destruction camera. Open Flight to select a camera, change the gravity multiplier, view telemetry or restart.

- WASD applies horizontal thrust relative to the camera heading. Q/E thrust down/up. Shift boosts. Release to coast. Any thrust disengages autopilot. Use the top flight bar to resume it.
- Space pauses simulation. T targets the nearest surviving planet. V cycles Follow, Free camera, Planet surface, System overview, Destruction and Planet tracking. Right drag pans the free camera. Arrows and Page Up/Down move the camera independently. Double-click a visible body to track it.
- G toggles the most recently selected fictional multiplier (initially 10×). Flight offers 1×, 5×, 10×, 50×, 100× and 1000×. R returns to the original orbit simulator.
- The gravity solver uses softened Newtonian pair forces and velocity Verlet in a seeded, compressed world. The pilot supplies external thrust. Position and distance use simulation units (u). Mass uses solar masses. Absorption combines momentum and mass, with horizon radius proportional to mass. The 1× setting is a scaled model. Higher settings amplify both sides of black-hole interactions as a fictional effect.
- Four systems contain 24 planets, eight moons, eight comets and 2,400 massless belt tracers. Tracers react to their host and the black hole. The disruption counter counts systems with a tidal breakup. A broken body's center of mass continues on its trajectory until capture or escape. Pooled shader particles illustrate the luminous stream and are not independently gravitating fragments. The debris budget is split into thirds per burst with up to twelve simultaneous bursts.
- The shader evaluates a static Schwarzschild field relative to the moving center each frame. Foreground planet meshes are depth-tested but do not trace curved light paths. Sizes, tidal thresholds, field strength and time are compressed for visibility. The surface camera is a near-surface viewpoint, without terrain collision or landing physics.

The npm test suite includes rogue-test.mjs for numerical checks and rogue-browser.cjs for interaction and visual checks. Set BROWSER_PATH to your Chromium executable if needed.

