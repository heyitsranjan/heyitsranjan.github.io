# Tools and agents

Every change to a design goes through a tool. Buttons and drags call the same tools an agent does.

## Rules for changing this code

- Only `js/tools.js` calls `mutate()`. The interface never edits project data directly.
- New feature: add `defineTool()` in `js/tools.js` first, then call it from `js/ui.js` or `js/stage.js`.
- Tool inputs and results are plain JSON.
- Calls that share `tx`, such as one drag, become one undo step.

## Add a tool

```js
defineTool('set_opacity', 'Set how see-through an element is.',
  { id, opacity: num('0 to 1', { minimum: 0, maximum: 1 }) },
  (input, opts) => mutate(s => { need(s, input.id).opacity = input.opacity }, opts.tx),
  { required: ['id', 'opacity'] });
```

It then appears in **Menu > Tools for agents** and in `carousel.schemas()`.

## Use from an agent

On the page, `window.carousel` offers:

- `carousel.schemas()`: definitions with `name`, `description` and `input_schema`
- `await carousel.execute(name, input)`: `{ok: true, result}` or `{ok: false, error}`, and never throws
- `carousel.history()`: recent calls
- `await carousel.execute('list_activity', { limit: 20 })`: the saved activity log

```js
const { result: photo } = await carousel.execute('add_photo', { src: dataUrl, name: 'beach' });
const { result: frame } = await carousel.execute('add_frame', { photo: photo.photo, slide: 1 });
await carousel.execute('apply_filter', { id: frame.id, filter: 'warm' });
await carousel.execute('move_layer', { id: frame.id, to: 'front' });
```

Agent loop: send `schemas()` as the model's tools, run each tool call through `execute()`, and return the result to the model. `export_slide` returns an image, so the agent can look at its own work.

Keep model API keys on a server. A GitHub Pages site is public, so any key in its code can be read by anyone.

## Coordinates

A slide is 1080 x 1350. All slides share one wide canvas, so slide 2 starts at x = 1080. The `add_` tools take `slide` plus an `x` measured from that slide's left edge. `update_element` takes `x` on the whole canvas.

## Activity log

`call()` in `js/registry.js` logs every tool, so a new tool is logged without extra work. Calls through `window.carousel` are marked `agent`; the interface is marked `you`. Add a plain-words line for a new tool in `sentence()` in `js/activity.js`.

The log is kept in the visitor's browser. To collect logs from many people, send entries from `onActivity()` to your own server, and tell people you do it.

## Custom frames and designs

An agent can make its own: call `get_pack_format`, write the JSON, then `import_pack`. `add_frame` and `add_decoration` accept the new ids straight away, and `apply_design` lays out a whole carousel.

## Quality

Photos are stored as the original file. `download_slides` takes `size`: `full` (default, enough pixels for the most detailed photo), `high` or `instagram`. During export only originals are drawn; if one cannot be opened, the export fails with a message instead of using the preview.

## Looks

Shuffle looks live in `LOOKS` in `js/layout.js`: a list of frames and stickers plus optional colours, fonts, titles, tilt and slot layout. Add an entry and it appears in the Style panel and in the `shuffle` tool.

## The built-in AI designer

`js/ai.js` holds the providers, the instructions and the list of tools the chat may use; `js/chat.js` is the panel. Every edit goes through `execute(name, args, 'agent', group)`; calls with the same `group` become one undo step.

`create_design` lays out a whole carousel in one call (custom elements, frames and items in the pack format). It and `get_project` return `problems`: text that overlaps, is cut off, is covered, or is hard to read, and empty slides. Fix those, then use `export_slide` to look.
