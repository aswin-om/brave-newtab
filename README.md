# Work New Tab

The Brave new-tab extension shows an hour and minute dial and your tasks from `tasks.csv`. Hosted at https://brave-newtab.vercel.app.

`GET /api/tasks` returns the CSV; `PUT /api/tasks` (with `Authorization: Bearer $TASKS_SECRET`) replaces it by committing to this repo. The Vercel project needs `GITHUB_TOKEN` (Contents read/write on this repo) and `TASKS_SECRET`. Claude's `/remindme` skill uses this API.

## Extension setup

Open `brave://extensions`, enable **Developer mode**, and choose **Load unpacked** to select this directory. If the extension is already installed, reload it and open a new tab.

## Standalone prediction server

To run the standalone API, install Node.js 24 or newer and add an [OpenRouter API key](https://openrouter.ai/keys) as `OPENROUTER_API_KEY` in `~/.config/brave-newtab.env`.

```sh
node --env-file="$HOME/.config/brave-newtab.env" server.mjs
```

`POST /predict` at `127.0.0.1:8787` accepts up to 40 entries in a `pages` array. Each entry has `title`, `hostname`, and `open` fields. Entries with `open: false` also have `hoursAgo` and `visits` fields. The API passes these fields to [`openrouter/free`](https://openrouter.ai/openrouter/free) and returns up to four cards with candidate indexes and reasons.

Run `node --test` to exercise the API with a mocked OpenRouter response.
