# SHADOW REQUIEM: ECHOES OF ASTRA
## Android-first playable prototype — development build

### Included
- Three.js third-person 3D scene
- Farmer character as Auren, Orc enemy, marble bust prop
- Supplied environment models and extracted character animation GLBs
- Touch joystick, attack, dodge, interaction
- Persian dialogue with English translation
- Dialogue lock disables gameplay controls during dialogue
- Browser speech synthesis as a temporary Persian voice fallback (availability varies by device/browser)

### Run
This is a web prototype, **not an APK**. Serve this folder over HTTP; do not open index.html as file://. Three.js is loaded from jsDelivr, so internet is required.

Example: `python -m http.server 8000`, then open `http://localhost:8000`.

### Limitations
- Not packaged as an Android APK and not tested on the user's physical phone.
- Browser TTS is temporary; final character voice recordings are not included.
- Combat, enemy AI, quests, save/load, and world streaming remain early prototype systems.

Project owner: **SEPEHR KHORAMI — KOI**
