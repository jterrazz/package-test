# Rendered views

Two ways to pin what a rendered view looks like beyond its outline: a text file with positions and paint, and a small set of exact pictures. This page defines both formats. Read it when you build a rendering kit that records them.

For an ordinary component or page you do not need either. `result.tree` compares the outline ([Component specs](../guides/component-specs.md#the-result)).

## What exists today

This package specifies the view golden and records none yet. A result offers `result.tree` alone. A project's own rendering kit records view goldens in this format. The package does enforce one row of the picture rules, their weight ([ADR-024](https://github.com/jterrazz/package-test/blob/main/docs/decisions/024-a-rendered-view-is-a-text-golden-and-pixels-are-a-curated-exact-set.md)).

A recorder written here would offer it as `result.view`. `result.tree` would then be the same file without the part in brackets.

## The view golden

One file per view, `<subject>[.<variant>].view.yaml`, in `__expected__/` beside its test. It is the outline of the view, and each line also carries its frame, its type, its paint and its state.

### The grammar

It extends the `.aria.yaml` format, so one reader reads both. A file is a header, the tokens, then the tree. An overlay replaces the tree with `base`, `changes` and `added`.

| Part      | Holds                                                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `canvas:` | `scheme`, `scale`, `unit: pt`, `still`, `ground`, and optionally `contrast`, `transparency`                                                                             |
| `tokens:` | Every token the drawing read, by its source name, with its value once                                                                                                   |
| A line    | `- <role> ["<name>"] [attr]*`, then `:` and its children                                                                                                                |
| `<role>`  | An ARIA role, spelled as [the visitor](visitor.md) does where it has a word: heading, text, button, listitem, region, dialog, menu, menuitem, separator, img, group ... |

The attributes of a line:

| Attribute                                                      | Says                                                              |
| -------------------------------------------------------------- | ----------------------------------------------------------------- |
| `at=x,y`                                                       | Where it starts, in pt, from its parent, on a grid of 0.5 pt      |
| `size=WxH`                                                     | Its size, in pt                                                   |
| `font=<token>`                                                 | Its type role; family, size and weight are in `tokens:`           |
| `ink=`, `fill=`, `stroke=`, `corner=`, `shadow=`, `rim=`       | A paint, by token name and never by value                         |
| `kit=<Component>`                                              | A container with no ARIA role, named by the kit                   |
| `lines=N pitch=P`, or `width=W`                                | How a text wrapped, never its glyphs                              |
| `state=`                                                       | `lit`, `expanded`, `selected`, `disabled`, `checked` or `focused` |
| `visible=H`, `under=fade`, `hidden=scrolled`, `clipped=edge N` | What part of it shows                                             |

### Seven rules make it exact

1. **Every drawn element is a line.** The recorder sits on the kit's primitives, the only way the kit may draw. Drawing outside them is refused.
2. **Paint is named, never sampled.** A colour is its token, and `tokens:` gives the value once. Editing a token is then a diff of one line.
3. **Frames are local.** A change of padding moves its own subtree and its later siblings, never the whole file.
4. **Text is its words and how they wrapped.** Wrapping is layout. The shape of a glyph is pixels.
5. **States are explicit.** What a picture shows as an absence, such as a row scrolled away, is a word.
6. **It is compared whole**, character by character, and written by `TEST_UPDATE=1`.
7. **An overlay names its base.** The runner builds the whole expected tree from the two and compares that. The file holds only what the overlay owns.

### An overlay, as a file

A context menu over a page:

```yaml
# view golden · story menu.context.stopped · light · standard contrast · glass
story: menu.context.stopped
canvas: { scheme: light, scale: 2, unit: pt, still: true, ground: FlatDesk }
base: ./mac.this.overview.light.view.yaml
tokens:
    Metric.Menu.padding: 5
    Metric.Menu.radius: 11
    color.menu: '#F1F1F3'
    color.t1: rgba(0 0 0 / 0.85)
    color.down: '#EC3B30'

changes:
    - group [kit=Panel] › region "VMs" › listitem "api" [state=lit]
added:
    - menu "api on This Mac" [at=44.5,332] [size=199x123.5] [fill=color.menu] [corner=Metric.Menu.radius] [shadow=Menu.shade]:
          - menuitem "Open" [at=5,24.5] [size=189x24] [ink=color.t1]
          - separator [at=5,48.5] [size=189x11]
          - menuitem "Delete…" [at=5,94.5] [size=189x24] [ink=color.down]
```

Changing `Metric.Menu.padding` to 6 fails on the token's line and on each frame the padding moved, and nowhere else.

## Pixel goldens

A text file cannot show blending, shadows, blur, the drawing of a glyph, the curve of a chart or a gradient. A picture proves those. **It earns its place by proving one paint recipe that no view golden can state and no other picture proves.** The test names that recipe: `pixels: "<recipe>"`.

| Rule       | Value                                                                                                                                                                        |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compare    | byte-exact on the decoded 8-bit RGBA, no tolerance and no share of pixels                                                                                                    |
| Renderer   | the pinned reference renderer, a still frame at a fixed clock with the image's own fonts; the golden names it in a sidecar line, `renderer: <image>@sha256:...`              |
| Scale      | 2x, the renderer's real output                                                                                                                                               |
| Crop       | the subject's own frame plus its shadow's reach, never a margin of desk; a ground drawn only where the recipe needs one                                                      |
| Format     | PNG, written by ONE pinned lossless encoder at a fixed level, every metadata chunk stripped, so the same pixels are the same bytes                                           |
| Write rule | `TEST_UPDATE=1` writes a pixel golden only when its decoded pixels differ, and lists what it rewrote                                                                         |
| Naming     | `<subject>.<scheme>[.<contrast>\|.<transparency>].png`, beside its `.view.yaml` in `__expected__/`                                                                           |
| Storage    | plain git: no LFS, no external baseline service                                                                                                                              |
| Weight     | 192000 bytes per image and 3000000 per repository, a total held down by the ratchet: rule [`pixel-golden-within-budget`](../reference/linting.md#pixel-golden-within-budget) |

The package enforces the weight. The other rows are what a recorder and its comparison owe, and the kit that renders implements them.
