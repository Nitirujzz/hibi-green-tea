# Wish Wall demo artifact

Builds one self-contained HTML page with the real `/draw` and `/wall` pages (Tamada brand),
side by side, and an in-page stand-in for the API (`src/mock.ts`), so the whole flow can be
tried without a server: draw, send, the drawing floats onto the wall, burst it from the phone.

```
npm i --no-save esbuild@0.24.0
DRAW_URL="https://claude.ai/artifact/X15mYexbZQwhR6hc7SwdTZ#phone" node tools/wall-demo/build.mjs
```

Output: `tools/wall-demo/out/<brand>/index.html`. Set `BRAND=kogc` for the church demo ("Christmas Meadow of Blessings ทดลอง"); the default is Tamada ("Tamada Wish Wall ทดลอง").
Data lives only in the page and is gone on reload. Selfies go up by themselves here; on the
real site staff approve them first.
