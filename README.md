<div align="center">

<img src="docs/logo.svg" width="88" alt="Vector Motion Kit logo" />

# Vector Motion Kit

**A developer-friendly toolkit for animated vector assets.**
Browse a growing icon library, preview motion frame-by-frame, tweak colors, and export production-ready files — right from the browser.

[**🚀 Live demo →**](https://vectormotionkit.web.app)

<br/>

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)

<br/>

<img src="docs/screenshots/gallery.png" width="100%" alt="Vector Motion Kit icon gallery" />

</div>

<br/>

## ✨ What it does

Vector Motion Kit is built around the [ShapeShifter](https://github.com/alexjlockwood/ShapeShifter) animation format. It gives you a fast, visual way to work with animated icons without leaving the browser:

- 🎬 **Preview animations** — inspect motion, timing, and easing on a real-time canvas player
- 🎨 **Recolor on the fly** — override fill/stroke colors per path before exporting
- 📦 **Export anywhere** — download an Android `AnimatedVectorDrawable` (AVD) XML or an editable `.shapeshifter` file
- 🔁 **Reverse-engineer** — drop an existing AVD or `.shapeshifter` file to turn it back into an editable animation
- 🌈 **Mesh gradients** — a bonus WebGL mesh-gradient editor with live code + PNG export
- 🌓 **Light & dark themes**, shareable URL state, and drag-and-drop anywhere

<br/>

## 🖼️ A closer look

### Inspect & export
Select any icon to open the inspector: scrub the timeline, change playback speed (0.25× / 0.5× / 1×), loop or reverse, recolor paths, then export.

<img src="docs/screenshots/detail.png" width="100%" alt="Icon inspector with playback controls, color override, and export" />

### Reverse converter
Already have an `AnimatedVectorDrawable` XML or a `.shapeshifter` file? Drag it in and get an editable animation back.

<img src="docs/screenshots/reverse.png" width="100%" alt="Reverse converter — drop an AVD or ShapeShifter file" />

### Mesh gradient editor
Drag control points on a phone/tablet frame, pick your palette, and copy the generated code or export a PNG.

<img src="docs/screenshots/mesh.png" width="100%" alt="Mesh gradient editor" />

<br/>

## 🚀 Getting started

You'll need [Node.js](https://nodejs.org/) 18+ and npm.

```bash
# 1. Clone
git clone https://github.com/rmnkhr/vector-motion-kit.git
cd vector-motion-kit

# 2. Install
npm install

# 3. Run the dev server
npm run dev
```

Then open the printed local URL (default http://localhost:5173).

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the production build locally |

<br/>

## 🧩 Adding an icon

Icons live in `public/samples/` as `.shapeshifter` files (ShapeShifter JSON) and are registered in `public/samples/icons.json`.

1. Drop your `your_icon.shapeshifter` file into `public/samples/`.
2. Add an entry to `public/samples/icons.json`:

   ```json
   {
     "file": "/samples/your_icon.shapeshifter",
     "name": "Your Icon"
   }
   ```

   An icon with several animations is one entry; its card shows the count and the player shows a chip for each:

   ```json
   {
     "name": "Your Icon",
     "animations": [
       { "file": "/samples/your_icon_1.shapeshifter", "name": "Morph" },
       { "file": "/samples/your_icon_2.shapeshifter", "name": "Spin" }
     ]
   }
   ```

3. Run `npm run dev` — it appears in the gallery and is searchable by name.

> **Tip:** You don't even need to add it to the repo to try it — just drag a `.shapeshifter` or AVD `.xml` file onto the gallery to preview it instantly.

<br/>

## 🛠️ Tech stack

- **React 19** + **TypeScript** + **Vite 6**
- A custom animation engine (`src/engine/`) — path parser, interpolators, animator, and a `<canvas>` renderer
- Format parsers for ShapeShifter JSON and Android AVD XML (`src/parser/`, `src/reverse/`)
- **WebGL** for the mesh gradient editor
- **Firebase Hosting** for deployment

### Project structure

```
src/
├── engine/      # animation core: pathParser, interpolators, animator, renderer
├── parser/      # ShapeShifter JSON + AVD XML parsers and shared types
├── reverse/     # AVD → ShapeShifter conversion
├── export/      # AVD XML exporter
├── components/  # UI: gallery, inspector, reverse, mesh, docs, controls
└── theme/       # light/dark theme context
public/
└── samples/     # icon library (.shapeshifter files + icons.json manifest)
```

<br/>

## 📤 Deployment

The app is a static site built to `dist/` and deployed to Firebase Hosting:

```bash
npm run build
firebase deploy --only hosting
```

<br/>

## 🤝 Contributing

Contributions are welcome! Whether it's a new animated icon, a bug fix, or a feature:

1. Fork the repo and create a branch (`git checkout -b my-feature`)
2. Make your change (`npm run build` should pass)
3. Open a pull request describing what you changed

For new icons, follow the [Adding an icon](#-adding-an-icon) steps above.

<br/>

## 💛 Credits

Built on the excellent [**ShapeShifter**](https://github.com/alexjlockwood/ShapeShifter) format and tooling by [Alex Lockwood](https://github.com/alexjlockwood).

**Team**

- **Roman Khrupa** — Creator & Dev · [GitHub](https://github.com/rmnkhr) · [LinkedIn](https://linkedin.com/in/romankhrupa) · [X](https://x.com/romankhrupa)
- **Danyil Kobzar** — Software Engineer · [GitHub](https://github.com/polodarb) · [LinkedIn](https://www.linkedin.com/in/polodarb/) · [X](https://x.com/polodarb)

<br/>

## 📄 License

Released under the [MIT License](LICENSE).

<div align="center">
<br/>
<sub>Made with ♥ for people who sweat the small motions.</sub>
</div>
