# Ephinea PSO:BB Curated Hunt Guide

A fast, dark-mode **Phantasy Star Online: Blue Burst (Ephinea)** drop & hunt guide. Filter curated popular items by **Section ID**, **Difficulty**, **Episode**, **Class**, **Tier**, and **Best Farming Quests**.

---

## Features

- **Hunt Guide (By ID & Difficulty):** Pick any of the 10 Section IDs and Difficulty (`Normal`, `Hard`, `Very Hard`, `Ultimate`) to see curated high-value/meta drops.
- **Farm by Quest:** Pick a popular farming quest (`TTF`, `EN4`, `LHS`, `PW4`, `MA4C`, `WoL4`, etc.) to see every curated item worth hunting in that run.
- **All-ID Item Lookup:** Compare every Section ID and Difficulty that drops an item side by side.
- **Automated Drop Sync:** `scripts/sync-drops.mjs` pulls Ephinea's official drop charts (`ephinea.pioneer2.net/drop-charts/`) into `src/data/drops.json` via GitHub Actions.

---

## Local Development

```bash
npm install
npm run dev
```

To manually run the drop-chart sync locally:

```bash
npm run sync-drops
```

To build for production:

```bash
npm run build
```

---

## GitHub Pages & GitHub Actions Setup Guide

Follow these steps to host the site for free on GitHub Pages with automatic weekly drop-chart syncing:

### 1. Create a GitHub Repository & Push
1. Create a new repository on GitHub (e.g., `ephinea-hunt-guide`).
2. In your local project folder, initialize git and push to `main`:
   ```bash
   git init
   git add .
   git commit -m "Initial Ephinea Hunt Guide"
   git branch -M main
   git remote add origin https://github.com/<YOUR-USERNAME>/ephinea-hunt-guide.git
   git push -u origin main
   ```

### 2. Enable GitHub Pages (via GitHub Actions)
1. Open your repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions** (not "Deploy from a branch").
3. Pushing to `main` will automatically trigger **Deploy to GitHub Pages** (`.github/workflows/deploy.yml`).
4. Once it finishes, your live URL will appear under **Settings → Pages** (e.g., `https://<YOUR-USERNAME>.github.io/ephinea-hunt-guide/`).

### 3. Enable Write Permissions for the Drop Sync Action
So `sync-drops.yml` can commit updated `src/data/drops.json` back to your repo:
1. Go to **Settings → Actions → General**.
2. Scroll to **Workflow permissions**.
3. Select **Read and write permissions** and click **Save**.

### 4. Run Your First Drop-Chart Sync
1. Go to the **Actions** tab in your GitHub repository.
2. Click **Sync Ephinea Drop Charts** in the left sidebar.
3. Click **Run workflow → Run workflow**.
   - It will fetch Ephinea's drop charts, update `src/data/drops.json`, and push a commit to `main` (which then triggers a fresh Pages deploy).
   - After that, it runs automatically every Sunday at `04:00 UTC`.

---

## Customizing the Curated List

Edit [`src/data/curated.json`](src/data/curated.json) to add items, adjust tiers (`S`, `A`, `B`, `Budget`), or add quest farming notes. Any item in `curated.json` automatically merges with synced rates from `src/data/drops.json` when present.
