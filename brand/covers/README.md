# How Pliny covers are made

Every story gets one square cover: flat Bauhaus shapes in the brand palette, no text. This doc is the method behind the 73 reference covers in `pliny-covers.zip`. Follow it when making covers for new stories. It costs effectively nothing: one small model call per story at publish time, no image models, rendering done locally.

## 1. The idea: one object, one twist

A cover shows **the specific thing in this story**, doing the strange thing that makes it a story. Not the topic.

- Bad: a generic "medicine" icon for every medical story. A shark for "the shark that can live for centuries".
- Good: the noun plus the twist.

| Story | Noun | Twist | Cover |
|---|---|---|---|
| The shark that can live for centuries | shark fin | centuries | fin rising out of tree rings |
| Why surgeons put teeth in eyes | eye | a tooth inside it | a tooth where the pupil should be |
| The town where a border runs through houses | house | border | a house split in two colours by a dashed line |
| The war that lasted less than an hour | stopwatch | under an hour | a stopwatch with less than a full sweep |
| Why this squid has two different eyes | eyes | different | one huge eye, one tiny eye |
| The egg a blowtorch couldn't cook | egg | survives fire | a flame jet hitting a perfect white egg |

Find the noun and the twist from the title and the first paragraph of the script. If the twist can't be drawn, draw the noun in the state the story is about (broken, reversed, missing, doubled, hidden, tiny, enormous).

## 2. Composition rules

- **Canvas:** SVG, `viewBox="0 0 200 200"`.
- **Shapes only:** `rect`, `circle`, `ellipse`, `polygon`, `path`. No `text`, `image`, gradients, filters or blur.
- **3 to 14 shapes.** Fewer is better. If it needs more than 14, the idea is too complicated.
- **One hero filling 50 to 80% of the canvas.** It's fine to crop it at the edges; big and cropped beats small and complete.
- **One background colour, one accent.** The accent goes on the twist (the red tooth, the yellow spark, the one red helmet).
- **Flat.** The only "depth" allowed is a flat offset shape or a lower-opacity shape.
- **Must read at 76 px,** the size of a list thumbnail. Shrink it and check before accepting.

## 3. Palette

Six colours, nothing else:

| Name | Hex |
|---|---|
| Ink | `#17191B` |
| Vermilion | `#FF5438` |
| Yellow | `#EFFF00` |
| Blue | `#2447FF` |
| Lilac | `#8D82FF` |
| Paper | `#F7F7F4` |

Combinations to avoid:
- **Transparent yellow on ink** turns olive and muddy. Use solid yellow, or paper at low opacity.
- **Lilac details on blue** are too low-contrast for anything small. Lilac on blue only as a large area.
- **Transparent yellow on vermilion** turns orange, which isn't a brand colour.

Spread background colours across a topic, so stories next to each other in a list don't share a background.

## 4. Content rules

- **No text, letters or numbers** on the art. The title sits next to the cover in the app.
- **No brands, logos or trademarked characters,** even when the story is about one (the McDonald's Monopoly cover is a peel-off ticket, not a logo).
- **No real people's faces or likenesses.** People appear only as the generic figure: a circle head and a rounded body.
- **Don't add facts the title doesn't state.** No religious symbols, dates, flags or numbers you haven't checked against the story. (A tombstone gets plain lines, not a cross.)
- **Sensitive stories** (deaths, attacks, slavery, abuse, crime victims): show an object or a place, never victims, injuries or violence. For example, the nerve gas story is a subway car under a lilac cloud, and the man who mailed himself to freedom is the crate with "this way up" arrows.
- **No two covers share the same motif on the same background.** Check new covers against existing ones before accepting.

## 5. Pipeline (cost: about $0.001 per story)

1. **At publish time**, ask the cheapest text model (the one already used for metadata) for the cover as part of the existing metadata call. Add a `cover_svg` field to the JSON it already returns, so there's no extra call. If that's not possible, make one separate small call (about 1,500 output tokens).
2. **Validate** in code:
   - parses as XML; root `svg` with `viewBox="0 0 200 200"`
   - only the allowed elements; at most 14 shapes
   - every colour is one of the six hexes (plus `none`)
   - no `text`, `image`, `filter`, gradient, `href` or script
3. **If it fails, retry once** with the validation error included. If it fails again, use the fallback: a deterministic cover built from the story's topic colour and a simple shape (no call).
4. **Render** the SVG to a 1024 px PNG on our server (`resvg` or `cairosvg`). Free.
5. **Store** both in Supabase storage, `covers/{slug}.svg` and `covers/{slug}.png`. Generate once and never regenerate unless a human asks.
6. **Review weekly:** render a contact sheet of the new covers, and swap any weak ones by hand or with one re-ask. Reviewing takes minutes; most covers will pass.

No image-generation models. They cost more, drift off-brand, and add text and faces we'd have to filter out.

## 6. Prompt for the model

```
Draw a square cover for a Pliny story as SVG.

Story title: {title}
Topic: {topic}
First paragraph: {first_paragraph}

Method:
1. Name the one concrete object at the centre of this story (the noun).
2. Name what is strange about it (the twist).
3. Draw the noun in the state that shows the twist, big, as flat shapes.

Rules:
- <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">, then shapes only:
  rect, circle, ellipse, polygon, path. 3 to 14 shapes.
- Colours only: #17191B #FF5438 #EFFF00 #2447FF #8D82FF #F7F7F4.
  One background colour (first shape is a full 200x200 rect), one accent colour for the twist.
- The hero fills 50 to 80% of the canvas; cropping at the edges is fine.
- Flat. No text, letters, numbers, gradients, filters, images, logos, brands,
  faces or real people. People are a circle head and a rounded body.
- Don't add facts the title doesn't state. Sensitive stories show an object or a place, never victims.
- Avoid transparent yellow over #17191B or #FF5438.

Return JSON: {"noun": "...", "twist": "...", "cover_svg": "<svg ...>...</svg>"}

Examples:
{"noun":"eye","twist":"a tooth inside it","cover_svg":"<svg ...>"}   (paste 3 SVGs from the reference set)
```

Use three reference covers from the zip as examples, chosen to differ from each other (for example the squid, the house on the border and the stopwatch). Rotate them now and then, so new covers don't all look like the same three.

## 7. Reference set

`pliny-covers.zip` contains:
- `svg/` and `png/` (1024 px): 73 covers, one per story, named by slug
- `index.json`: title, topic, slug
- `pliny_covers.py`: the helpers and every cover as code, useful as model examples or to tweak by hand
- `pliny-covers-all.jpg`: all 73 on one sheet, for review
