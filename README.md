# BloxAI Clips

Portfolio and services site for BloxAI Clips, an AI-powered Roblox cinematic and clipping studio. Plain HTML, CSS, and JS. No build step. GitHub Pages serves `index.html` from the root of `main`.

## Enable GitHub Pages

If the site is not on yet:

1. Open **Settings > Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/ (root)**.
4. Save.

The homepage, styles, and script are static files in the repo root. The blog is generated from `blog/posts/` with `python3 blog/build.py`. Channel Shorts live in `data/shorts.json` and refresh with `python3 scripts/refresh_shorts.py`. Logos and the banner live in `assets/`.

`scripts/refresh_shorts.py` reads view counts from each channel's public RSS feed (`media:statistics`). Older Shorts that the feed no longer lists are counted from the public Short page. The homepage shows only Shorts with 1,000 or more views, highest first inside each labeled row. Superbullet AI and RoAutomation AI lead the page. Streamers, Podcasts, Movies & Gaming, Business, and Grail Quest PH follow. There is no Roblox row. MasterClipper and RobloxMemers keep only Shorts tagged for those brands, so a refresh cannot rebuild one. A row with no qualifying Shorts is left off the page. A Short is tagged `superbullet`, `roautomation`, or `both` when its title or description mentions that brand. The daily Refresh Shorts action reruns the script and commits `data/shorts.json`. Titles that state a money figure are left out. View counts are never filled in by hand.

Book through the Whop and Discord buttons on the homepage. Checkout is on Whop.

`data/channels.json` is kept as source data and is not rendered. The Main YouTube (Collectibles) entry stays anonymous. Do not add a public name, handle, or URL for that channel.
