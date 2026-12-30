# Phonetic

Practice the NATO alphabet: tap the letter, see the word. React + Vite + TypeScript, no backend. Everything is saved in the browser and it works offline. Update this file when something here changes.

- Live: https://phonetic.jort.dev (nginx, `/srv/phonetic`) and https://jort-dev.github.io/phonetic/ (branch `gh-pages`, pushed by `publish`. Not a workflow: the GitHub login on the server may not push those)
- Preview: `npm run dev`. Build: `npm run build` (also checks the types)
- Go live after every change: `publish phonetic "commit message"`. It builds, commits, puts it on both addresses and pushes
- `README.md` stays this short

## Layout (`src/`)
- `session.ts`: the round (deck, position, next letter). `settings.ts`: settings and learned letters in `localStorage`. The keys start with `aerophonetic_`, the app's old name: don't rename them, people would lose their progress
- `App.tsx`: the screens and swiping up to open the index. `Sheet.tsx`: the panel, switch and tick
- `style.css`: the look of the jort.dev home page: white, green `#388e3c`, Merriweather, the banner. No external fonts or scripts

## Decisions
- All paths are relative (`base: './'`), so one build works on both addresses
- Ticking "Learned" with "Skip learned" on doesn't restart the round. The letter just doesn't come back
