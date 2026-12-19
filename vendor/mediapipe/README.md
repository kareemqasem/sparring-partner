# MediaPipe, kept in the app

These files are copied unchanged so the code that sees the camera is served
from this site only (see `src/pose.js` and the Content-Security-Policy in
`index.html`).

- `vision_bundle.mjs` and `wasm/`: npm package `@mediapipe/tasks-vision`
  version 0.10.14 (registry.npmjs.org), Apache License 2.0, by Google.
- `pose_landmarker_full.task`: the MediaPipe Pose Landmarker (full, float16,
  version 1) model from storage.googleapis.com/mediapipe-models, Apache
  License 2.0, by Google.

License text: https://www.apache.org/licenses/LICENSE-2.0

SHA-256, to check a copy:

```
e77f281f9619150d937023c355bae170e9120e3b9e43f1e23a2a7bee07197669  vision_bundle.mjs
9440cf0cc0cea21800e31581ec32aeedcc5fbf9df4509796bbc7d3f99e52ab9c  wasm/vision_wasm_internal.js
f82a8e6c05e08a44cc9f9e7ec5f845935bcbb1b1500ebe8c2f4812fb4e2917dc  wasm/vision_wasm_internal.wasm
abe9b6fbeaf86fcb53a5edce3926c82ccb0619e18fed4d9d9ce561ee7f55e054  wasm/vision_wasm_nosimd_internal.js
38b61feab2fd7934e05cbe9f68baa308978a5e3b7f85c1913bb8ae89b8ef8b97  wasm/vision_wasm_nosimd_internal.wasm
5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1  pose_landmarker_full.task
```

To update: download the new version, replace these files, update the
version here and in `src/pose.js`, and check the camera still tracks.
