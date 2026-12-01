# Tabula

Logic puzzles proven unique by a solver, and traditional board games against the computer. A phone-first PWA.

- Plan: see the project plan doc. Live app: GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push to `main`.

## Develop

```sh
npm install
npm run dev        # local dev server
npm test           # rules, solver, generator and pack checks
npm run build      # type-check and build to dist/
```

## How puzzles are made

Each puzzle type lives in `src/engine/<type>/` with a rules model, a human-style solver (a ladder of named techniques, cheapest first), an exhaustive solution counter, and a generator. A puzzle ships only if the counter proves exactly one solution and the human-style solver can finish it; the hardest technique it needed sets the grade.

Packs are generated offline and committed, so puzzle numbers are the same for everyone:

```sh
npm run generate:tents   # appends missing chapters; never renumbers published puzzles
npm run icons            # re-renders PWA icons from the logo
```
