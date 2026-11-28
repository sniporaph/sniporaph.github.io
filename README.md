# BloxAI Clips

Portfolio and services site for BloxAI Clips, an AI-powered Roblox cinematic and clipping studio. Plain HTML, CSS, and JS. No build step. GitHub Pages serves `index.html` from the root of `main`.

## Enable GitHub Pages

If the site is not on yet:

1. Open **Settings > Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/ (root)**.
4. Save.

The homepage, styles, and script are static files in the repo root. The blog is generated from `blog/posts/` with `python3 blog/build.py`. Channel Shorts live in `data/shorts.json` and refresh with `python3 scripts/refresh_shorts.py`. Logos and the banner live in `assets/`.

Book through the Whop and Discord buttons on the homepage. Checkout is on Whop.

`data/channels.json` is kept as source data and is not rendered. The Main YouTube (Collectibles) entry stays anonymous. Do not add a public name, handle, or URL for that channel.
