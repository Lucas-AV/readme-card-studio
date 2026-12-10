<a href="https://lucas-av.github.io/readme-card-studio/"><picture>
<source media="(prefers-color-scheme: light)" srcset="assets/card-light.svg">
<img src="assets/card.svg" width="100%" alt="Readme Card Studio: Build a project card in your browser, with a dark and a light version, and paste it into your GitHub README."></picture></a>

# Readme Card Studio

A card generator for GitHub READMEs. Write your text, adjust the look, download two SVGs and paste the code.

There are three kinds of card: a **project**, a **timeline** of your experience and your tech **stack**. They share fonts, colors and frame, so a README built from them looks like one piece.

## Using a card

1. Build the card on the [page](https://lucas-av.github.io/readme-card-studio/).
2. Download both SVGs and put them in your repository (`assets/` by default).
3. Paste the README code. GitHub picks the dark or light file to match the reader's theme.

For places that do not accept SVG, download the PNG instead.

Click any text in the preview to jump to its field. Ctrl+Z undoes any change.

## What you can change

- Sixteen templates to start from, without touching your text
- Text: category, title, description, highlight, tech and button
- Timeline: up to 20 entries, with six marker styles, optional boxes and dates on the right or below
- Stack: up to 20 categories, with tech as plain text, or as outlined, tinted or solid tags
- Size, padding, alignment, corners and border
- Eight font families, or your own TTF, OTF or WOFF file
- Every color, separately for the dark and light themes, starting from twelve palettes
- Solid, gradient or transparent background, with eight textures, four border styles, a color bar and a window bar
- A logo or image, embedded in the file

Text is converted to vector outlines, so the card looks the same everywhere and loads nothing from the network. Cards stay in your browser. "Copy link to this card" puts the settings in the link itself, without any uploaded image or font.

## Development

No build step and no dependencies to install.

```sh
python -m http.server 8000   # then open http://localhost:8000
node --test
```

`card.js` is the engine, `templates.js` the starting points and `app.js` the page. `tools/build_fonts.py` regenerates the files in `fonts/`.

The code is under the MIT license. Fonts are under the SIL Open Font License (see `fonts/OFL-*.txt`). opentype.js is under the MIT license (see `vendor/`). The interface uses IBM Plex Sans (OFL) and Phosphor icons (MIT), with licenses in `ui/`.
