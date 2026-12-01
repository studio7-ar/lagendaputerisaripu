# Lagenda Puteri Saripu — Cloudflare Pages + R2 setup

- **Cloudflare Pages** hosts HTML/CSS/JS, MindAR marker file, and website images.
- **Cloudflare R2** stores the GLB models and serves them through public HTTPS URLs.

## Pages deployment
1. Upload this project to a GitHub repository with `index.html` at the repository root.
2. Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git.
3. Connect the repository.
4. Framework preset: None. Build command: blank. Output directory: `/` (root option in the UI).
5. Deploy, then verify the homepage, `ar.html`, and `viewer.html` open.

## R2 model storage
1. Cloudflare Dashboard → R2 Object Storage → create bucket (e.g. `puteri-saripu-models`).
2. Upload your GLB, e.g. `scene1-garden.glb`.
3. Enable public browser access through an R2 public URL or custom domain. Do not put account credentials/tokens in website files.
4. If using a custom domain, configure bucket CORS to allow your exact Pages origin. Example:

```json
[
  {
    "AllowedOrigins": ["https://YOUR-PAGES-SITE.pages.dev"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag", "Content-Length", "Accept-Ranges"],
    "MaxAgeSeconds": 3600
  }
]
```
Add your custom website origin too if applicable.
5. Copy the public HTTPS GLB URL (not a dashboard link).
6. Replace the URL placeholder in `js/viewer.js` under `SCENE_MODELS[1]`.
7. Replace the URL placeholder in `js/ar.js` under `MODEL_URL`.
8. Push changes to GitHub so Pages redeploys.

## Placeholder
`https://PUT-YOUR-R2-MODEL-URL-HERE/scene1-garden.glb` is intentionally fake. Replace it with your real R2 public URL.


## Checklist
Use `CLOUDFLARE_TEST_CHECKLIST.md`, marking each item PASS, FAIL, or NOT TESTED.

