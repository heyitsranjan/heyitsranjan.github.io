# Pack format

One JSON format for custom frames, elements and designs. Put them all in one file, or use a separate file for each. Upload under **Menu > Your library**, or drop the file on the app.

`examples/starter-pack.json` is a working example.

```json
{
  "format": "carousel-studio",
  "version": 1,
  "name": "My pack",
  "images": {},
  "frames": [],
  "elements": [],
  "designs": []
}
```

Every part is optional. A file can also be just one frame, element or design on its own.

## Frames and elements

Both are drawings made of blocks. The only difference: a frame has a `photo` block, where the picture goes.

| Key | Meaning |
|---|---|
| `id` | Short name, unique. The app stores it as `my-<id>`. Uploading the same id again replaces it |
| `name` | Shown in the app |
| `width`, `height` | Size of the drawing, 10 to 4000. Block positions use these units |
| `fixed` | `true` keeps the shape. Otherwise the height adapts to the photo |
| `blocks` | Drawn in order, first at the back |

### Blocks

| `type` | What it draws | Its own keys |
|---|---|---|
| `photo` | The photo window | `shape: "ellipse"`, or `d` for any shape |
| `rect` | Rectangle | `radius` |
| `ellipse` | Circle or oval | |
| `line` | Line from `x, y` by `w, h` | |
| `path` | Any shape | `d`, an SVG path in the drawing's units |
| `text` | One line of text | `text`, `font`, `size`, `align`, `editable` |
| `image` | A picture | `image`, a key in `images` |

**Position:** use `x`, `y`, `w`, `h`, or use `inset` to follow the edges: one number, or `[top, right, bottom, left]`. An inset stays the same thickness when a frame changes shape, so it suits borders. With neither, the block fills the drawing.

**Look:** `fill`, `stroke`, `strokeWidth`, `dash` such as `[20, 10]`, `cap: "round"`, `evenodd: true`, `rotate`, `opacity`, `shadow: true`.

**Colours:** `#rrggbb`, or `accent`, `ink`, `background` to follow the project, or `none`. When someone changes the item's colour in the app, `accent` changes.

**Editable text:** `"editable": true` lets people retype it. The first one is used.

## SVG

The easiest way in for designers. Export an SVG from Figma, Canva, Illustrator or Inkscape and upload it under **Your library > Upload SVG**. Or put it in a pack: a frame or element can have `"svg": "<svg ...>"` in place of `blocks`.

| In the SVG | Becomes |
|---|---|
| A shape or layer named `photo` (its `id`) | The photo window. Two are allowed and show the same photo |
| `<text>` | Text blocks. The first can be retyped in the app |
| `class` or `id` of `accent`, `ink` or `background` | Follows the project's colours |
| One colour only | Follows the accent colour, so the colour picker works |
| Gradients, masks, filters, pictures | Kept as drawn, but not recolourable |

- With no `photo` shape, the drawing becomes an element. **Picture as frame** can also find a see-through hole.
- In Figma, turn on **Include "id" attribute** when exporting, so layer names are kept.
- Text uses the app's fonts. For another font, turn the text into outlines first.
- Files up to 3 MB. Scripts and links to the internet are ignored.

## Images

```json
"images": { "flower": "data:image/png;base64,..." }
```

PNG, JPEG, WebP or SVG as data URLs, up to 6 MB each. Web addresses are not accepted, so a pack always works offline and cannot track anyone. A frame or element can also hold its own `images`.

## Designs

| Key | Meaning |
|---|---|
| `slides` | 1 to 20. Each is 1080 x 1350 |
| `palette` | `background`, `ink`, `accent` as `#rrggbb` |
| `fonts` | `heading`, `body` |
| `items` | What is on the slides, back to front |

Each item is one of `"frame": "<id>"`, `"element": "<id>"` or `"text": "words"`, with:

- `slide`, and `x`, `y` from that slide's top left. An `x` past the edge continues onto the next slide
- `width`, `height`, `rotation`, `opacity`, `color`
- Frames: `photo` (1 is the first photo), `text` for the caption, `border_width`, `adjust` such as `{ "zoom": 1.4, "warmth": 20 }`
- Text: `size`, `align`, `font` (a font name, `heading` or `body`)

Ids can be built-in ones such as `polaroid` or `daisy`, or ones in the same file. The easiest way to write a design is to lay it out in the app, then use **Save design** and **Download my pack**.

## Fonts

Bricolage Grotesque, DM Serif Display, Caveat, Anton, DM Sans, Fraunces, Syne, Space Mono, Abril Fatface, Permanent Marker
