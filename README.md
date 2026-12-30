# Mini Muster

Make low-poly people for 3D printing. Pick a body, dress it up, put something in its hands, strike a pose and export an STL.

**[Try it in your browser](https://marbaez1714.github.io/mini-disco/)**, or download `dist/mini-muster.html` and open it. It is a single file and works offline.

## What you can do

- **Pick a body:** male, female or heavyweight, with sliders for the proportions.
- **Dress it:** everyday clothes, hair and helmets, or a full costume such as a clown, a shark, a zombie or a garden gnome.
- **Add props:** mugs, tools, weapons and more, each with four ways to hold it.
- **Pose it:** start from a ready-made pose, then drag the dots or click a body part to turn it. The ? button explains how.
- **Get surprised:** Shuffle makes a random figure, and Vary gives you another version of the pose you have.

When you like it, press Export. A standing male is 32 mm tall; set any other size in your slicer, and add a base or supports there too. Colors and looks are only for the screen.

## Keeping your figures

Save keeps a figure in your browser, under My figures. Clearing the browser's data deletes them, and other devices don't see them, so use **Save to file** for a backup and **Open file** to bring them back.

## Changing the app

You need [Node.js](https://nodejs.org).

```
npm install
npm start       # builds the app and serves it at http://localhost:4173
npm test        # a quick check, about a minute
npm run build   # rebuilds dist/mini-muster.html
```

Some of the tests need Chrome or Edge and are skipped without one.

- [DEVELOPMENT.md](DEVELOPMENT.md) explains how everything works, how to add clothes, props and costumes, and which test to run after a change.
- [AGENTS.md](AGENTS.md) shows how to drive the app with JSON, for tests and coding agents.

Every push to `main` goes online by itself once the tests pass.

## License

Free for noncommercial use. Please don't sell it, or anything made with it.

- **Code:** [PolyForm Noncommercial 1.0.0](LICENSE.md).
- **Figures:** [CC BY-NC-SA 4.0](LICENSE-FIGURES.txt). Print, share and remix them with credit to Mini Muster, under the same license. This covers the bodies, clothes, costumes, hair, props and poses (also where they are written as code), pictures of them, and every STL you export.
- **Changed versions of the app** hold both, each part under its own license.
- **Other people's work inside** keeps its own licenses: see [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

Ideas and bug reports are welcome as issues. Pull requests are not accepted for now, so that all of it stays under one owner.

Required Notice: Copyright 2026 Mario Baez
