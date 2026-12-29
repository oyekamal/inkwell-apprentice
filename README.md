# Inkwell Apprentice

A pen and ink drawing course in 25 lessons. Every picture is drawn live, stroke by stroke, and every lesson ends with a practice PDF to print and draw on.

**Try it: [inkwell-apprentice.vercel.app](https://inkwell-apprentice.vercel.app/)**

![The first lesson](docs/lesson.png)

## What is in it

| Part | Lessons |
|---|---|
| Pen in hand | Your pen and your page, confident lines, curves and ellipses |
| Learning to see | Big shapes, contour drawing, drawing the gaps |
| Light and tone | The value scale, where light falls |
| Five ways to shade | Hatching, cross-hatching, lines that hug the form, stippling, scribble |
| Line and texture | Line weight, wood brick and stone, fur and feathers, glass and metal |
| Space | One-point perspective, near and far, composition |
| Finished drawings | Flowers, trees and water, an old cottage, an owl, your own style |

- **Animated steps.** Play, pause and redraw each one. Arrow keys change step, R redraws, Space pauses.
- **Your turn.** Draw on screen with a mouse, finger or stylus. Tracing pads score how close you stayed; tone pads measure how dark your shading is.
- **Light lab.** Drag a lamp around 12 objects in 6 shading styles, then print the result as a practice page.
- **Practice pages.** 25 lesson PDFs (36 A4 pages) and one full workbook with a cover.

Progress stays in the browser. There are no accounts, API keys or servers.

## Run it

```bash
npm install
npm run dev       # work on it
npm run build     # static site in dist/, host it anywhere
npm test          # every step and page draws, stays on the paper, and matches its saved files
```

After changing a drawing, run `npm run steps`. After changing a practice page, run `npx vite --port 5199` and, in a second terminal, `npm run practice` (needs Python, Playwright, Pillow, Chrome and poppler-utils).

## How it works

There are no image files in the lessons. `src/form.js` models each object as a 3D shape, works out where the light falls, and turns that into pen strokes. `src/ink.js` gives strokes their wobble and swell, plays them on a canvas and writes the same strokes as vectors for the PDFs. `src/kit.js` holds the textures, plants, birds and buildings. The lessons themselves are in `src/lessons/`.

## Credits

The lesson layout is inspired by [Well-Kept Secrets](https://well-kept-secrets.vercel.app/). Fonts: Shantell Sans and Atkinson Hyperlegible Next, both under the SIL Open Font License.

## Made by

Kamal: [Portfolio](https://oykamal.netlify.app) · [GitHub](https://github.com/oyekamal) · [LinkedIn](https://www.linkedin.com/in/oykamal/) · [Instagram](https://www.instagram.com/oykamal/) · [YouTube](https://www.youtube.com/@oykamal) · [X](https://x.com/oykamal)

## Licence

Open source under the [MIT licence](LICENSE), practice pages included. Use it, change it, print it for your class. Fixes and new lessons are welcome as pull requests: a lesson is one object in `src/lessons/`, and `npm test` tells you if a drawing leaves the page.
