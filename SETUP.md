# Setup & Self-Hosting Guide

## Local Development

```bash
npm install
npm run dev
```

To manually sync Ephinea's official drop charts locally:

```bash
npm run sync-drops
```

To build the static production bundle:

```bash
npm run build
```

---

## GitHub Pages & GitHub Actions Setup

### 1. Upload or Push Files to GitHub
If uploading via the GitHub web UI (**Add file → Upload files**):
- Upload `index.html`, `package.json`, `package-lock.json`, `vite.config.js`, `README.md`, `SETUP.md`, `scripts/`, and `src/`.
- **Do not** upload `node_modules/` or `dist/`.
- Add `.github/workflows/deploy.yml` and `.github/workflows/sync-drops.yml` using **Add file → Create new file** (since web drag-and-drop skips hidden `.github` folders).

### 2. Enable GitHub Pages
1. Go to **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.

### 3. Enable Write Permissions for Drop-Chart Sync
1. Go to **Settings → Actions → General**.
2. Under **Workflow permissions**, select **Read and write permissions** and click **Save**.

### 4. Run the Initial Sync & Deploy
1. Open the **Actions** tab → **Sync Ephinea Drop Charts** → **Run workflow**.
2. Once it finishes, **Deploy to GitHub Pages** will publish the site to `https://<your-username>.github.io/<repo-name>/`.
