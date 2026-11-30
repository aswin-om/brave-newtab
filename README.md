# Work New Tab

The Brave new-tab extension shows a plain-text Tiptap editor with links (saved in localStorage).

## Extension setup

Open `brave://extensions`, enable **Developer mode**, and choose **Load unpacked** to select this directory. If the extension is already installed, reload it and open a new tab.

## Standalone prediction server

To run the standalone API, install Node.js 24 or newer and add an [OpenRouter API key](https://openrouter.ai/keys) as `OPENROUTER_API_KEY` in `~/.config/brave-newtab.env`.

```sh
node --env-file="$HOME/.config/brave-newtab.env" server.mjs
```

`POST /predict` at `127.0.0.1:8787` accepts up to 40 entries in a `pages` array. Each entry has `title`, `hostname`, and `open` fields. Entries with `open: false` also have `hoursAgo` and `visits` fields. The API passes these fields to [`openrouter/free`](https://openrouter.ai/openrouter/free) and returns up to four cards with candidate indexes and reasons.

Run `node --test` to exercise the API with a mocked OpenRouter response.

## Editor

Run `npm i && npm run build` after editing `editor.js` to regenerate `editor.bundle.js`.
