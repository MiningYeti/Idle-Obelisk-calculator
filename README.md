# Idle Obelisk Miner: gems per hour

A static calculator for Idle Obelisk Miner players. Paste the game's ExportStats JSON and it estimates gem-equivalents per hour and per day from freebies, Stonks, skill shards, gifts, Founder drops, gem bombs, item chests, lootbugs, Frogger, and drone fuel.

Live site: [https://miningyeti.github.io/Idle-Obelisk-calculator/](https://miningyeti.github.io/Idle-Obelisk-calculator/)

The math is ported from [ObeliskFarm](https://arisboeuf.github.io/ObeliskFarm/) and the Idle Obelisk Miner wiki. Default inputs are generic site defaults, not a specific player's save. Use **Load example (MiningYeti's save)** if you want a filled-in sample.

## How to export stats from the game

1. Open Idle Obelisk Miner.
2. Open the **Stats** menu.
3. Use **Export Stats to JSON** (or the `EXPORTSTATS` code).
4. Copy the exported text.

Then on the calculator:

1. Paste the text into the import box, or upload the `.json` / `.txt` file.
2. Click **Import pasted JSON**.
3. Review any stats listed as missing from the export (skill shard chance, Founder/VIP, bomb recharge cards, gem bomb chance, and a few play-choice toggles are not in ExportStats).
4. Adjust the remaining fields. Totals update immediately.

The page also accepts CSV-quoted wrapped JSON and JSON stored as a string. Importing only overwrites stats that are present in the export and keeps your manual inputs.

All inputs, including manual ones, are saved in this browser's `localStorage` and restored on the next visit. You can also copy the **settings code** and paste it back later to restore every field.

## Local development

```bash
npm install
npm test
npm run dev
```

```bash
npm run build
npm run preview
```

## GitHub Pages

Pushes to `main` build the site and deploy it with the GitHub Actions workflow in `.github/workflows/pages.yml`. In the repository settings, Pages should use **GitHub Actions** as the source.

If the repository is private, GitHub Free only publishes Pages from public repositories. Make the repo public, or use a plan that supports Pages on private repos, then set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.
