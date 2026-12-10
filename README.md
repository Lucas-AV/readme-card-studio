<a href="https://lucas-av.github.io/readme-card-studio/"><picture><source media="(prefers-color-scheme: light)" srcset="assets/card-light.svg"><img src="assets/card.svg" width="100%" alt="Readme Card Studio: Build a project card in your browser, with a dark and a light version, and paste it into your GitHub README."></picture></a>

# Readme Card Studio

A generator for GitHub READMEs made of cards. Write your text, adjust the look and download the files.

There are three kinds of card: a **project**, a **timeline** of your experience and your tech **stack**. They share fonts, colors and frame, so a README built from them looks like one piece. You can also build the **full README**: banner, link buttons, numbers, about, projects, timeline, stack, free Markdown and contact.

## Using a card

1. Build the card on the [page](https://lucas-av.github.io/readme-card-studio/).
2. Download both SVGs and put them in your repository (`assets/` by default).
3. Paste the README code. GitHub picks the dark or light file to match the reader's theme.

For places that do not accept SVG, download the PNG instead.

Click any text in the preview to jump to its field. Ctrl+Z undoes any change.

## Making a full README

1. Pick "Full README" at the top of the page, fill in the sections, and hide or reorder them. The timeline and stack are the same ones you edit as single cards.
2. Export and download the package. It has `README.md` and every picture, dark and light.
3. Extract it at the root of your repository and commit. An existing `README.md` is replaced. For a profile page, use a public repository named after your username.

## With an AI agent

The [Readme Card Studio skill](https://github.com/Lucas-AV/readme-card-studio-skill) lets Claude and other agents build the same cards and READMEs. Each result comes with a link that opens it here, and a link made here can go back to the agent.

## What you can change

- Sixteen templates to start from, without touching your text
- Text: category, title, description, highlight, tech and button
- Timeline: up to 20 entries, with six marker styles, optional boxes and dates on the right or below
- Stack: up to 20 categories, with tech as plain text, or as outlined, tinted or solid tags
- Full README: up to 24 projects, one to three per row, with the rest folded away
- Size, padding, alignment, corners and border
- Eight font families, or your own TTF, OTF or WOFF file
- Every color, separately for the dark and light themes, starting from twelve palettes
- Solid, gradient or transparent background, with eight textures, four border styles, a color bar and a window bar
- Thirteen pictures from space for the corner of a card, such as a ringed planet, an eclipse or a comet. They move when the card is animated
- Optional animation for the text and the card, with one made for each template. It plays once unless you ask it to repeat, and readers who prefer less motion see a still card
- A logo or image, embedded in the file

Text is converted to vector outlines, so the card looks the same everywhere and loads nothing from the network. Cards stay in your browser. "Copy link to this card" puts the settings in the link itself, without any uploaded image or font.

## Development

No build step and no dependencies to install.

```sh
python -m http.server 8000   # then open http://localhost:8000
node --test
```

`card.js` is the engine, `motion.js` has the animations, `space.js` has the pictures from space, `readme.js` puts cards together into a README, `templates.js` has the starting points and `app.js` is the page. `tools/build_fonts.py` regenerates the files in `fonts/`.

The code is under the MIT license. Fonts are under the SIL Open Font License (see `fonts/OFL-*.txt`). opentype.js is under the MIT license (see `vendor/`), with one local fix marked in the file. The interface uses IBM Plex Sans (OFL) and Phosphor icons (MIT), with licenses in `ui/`.
