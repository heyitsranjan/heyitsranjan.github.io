# Carousel studio

A browser editor for seamless Instagram carousels of up to 20 slides. Plain HTML, CSS and JavaScript: no build step and no server. Photos stay in the browser.

## Put it on GitHub Pages

1. Create a repository and upload everything in this folder, keeping the `css` and `js` folders.
2. In the repository, open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`.
4. The site address appears on that page after the first deployment.

## Run it on your computer

Opening `index.html` directly does not work, because browsers block JavaScript modules from local files. Start a small server in this folder instead:

    python3 -m http.server 8000

Then open http://localhost:8000

## Files

| File | What it holds |
|---|---|
| `js/registry.js` | The tool system: `defineTool`, `call`, `execute`, input checks |
| `js/tools.js` | Every action in the app, as a tool |
| `js/packs.js` | Custom frames, elements and designs from JSON |
| `js/svg.js` | Turns SVG files into frames and elements |
| `js/library.js` | The library window |
| `examples/starter-pack.json` | Example pack |
| `js/activity.js` | Activity log, saved in the browser |
| `js/store.js` | Project data, undo, autosave |
| `js/art.js` | Drawings of all frames and decorations |
| `js/extras.js` | 60 built-in frames and elements, written in the pack format |
| `js/images.js` | Photo import, crop and filters |
| `js/original.js` | Keeps uploaded files untouched, minus hidden details such as location |
| `js/layout.js` | Shuffle and automatic layout |
| `js/render.js` | Draws the project |
| `js/export.js` | Slides, zip and downloads |
| `js/stage.js` | Canvas gestures: move, rotate, resize, crop, pinch |
| `js/planner.js` | The "How many slides?" window |
| `js/keys.js` | Keyboard shortcuts, copy and paste |
| `js/ui.js` | Panels, layers, dialogs and shortcuts |
| `css/app.css` | Colour and font tokens, layout |
| `css/retro.css` | The retro look |

See `FORMAT.md` for making your own frames, elements and designs, and `AGENTS.md` for adding tools and connecting an agent.

Fonts come from Google Fonts, and JSZip loads from cdnjs when someone saves a zip.

## AI designer

Press **AI** in the top bar. Choose Claude or OpenAI, paste your own API key, and say what you want: "I just watched Doomsday", "a weekend in Goa", "make slide 2 calmer". It draws its own elements, uses the built-in ones and your photos, and each answer can be undone in one step.

- The key goes straight from your browser to Anthropic or OpenAI. It is forgotten when the tab closes unless you tick **Remember on this device**. Never put a key in this repository: anyone can read the code of a public site.
- The company that issued the key charges for use. A Claude, ChatGPT or Codex subscription is not an API key.
- Photos and slide pictures are only sent if you tick **See my photos and slides**. Your message, photo file names and the words on the slides are always sent.
- Inside Claude, the chat uses the viewer's Claude account and needs no key.
