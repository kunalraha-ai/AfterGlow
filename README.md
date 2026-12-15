# Afterglow

A single-page music release for **Afterglow** by **Mira Vale**, a fictional release on Phase Records. The page includes a waveform player for the original 2:53 instrumental, a full-screen sunset visualizer, credits, and downloads.

[Live release page](https://afterglow-mira-vale.heroicberet16.chatgpt.site/)

## Run locally

Open `site/index.html` in a modern browser. For an HTTP preview, run this from the repository root and open [localhost:8000](http://localhost:8000/).

```sh
python3 -m http.server 8000 --directory site
```

The site is plain HTML, CSS, and JavaScript. The track, artwork, and fonts are included.

## Adapt it for your release

1. Update the release details and platform links in `site/index.html`. Update the sharing text, fallback duration, and Media Session metadata in `site/player.js`.
2. Replace the MP3, cover art, and backdrop under `site/assets`. The JPG is used for cover downloads and sharing. The WebP images are used on the page.
3. Run `python3 studio/measure.py` with NumPy and FFmpeg installed to rebuild the waveform and visualizer data.
4. Deploy the contents of `site` to a static host. Update the social preview URL to match your domain.

## Production notes

The included track was synthesized for this release. The original AI-generated cover and backdrop, along with their prompts, are in `studio`. The vinyl is built in CSS and SVG, and the visualizer uses WebGL with a Canvas fallback. Font licenses are included in `site/assets`.

Design references include [Project Turntable](https://onepagelove.com/project-turntable), [Joost Damhuis](https://onepagelove.com/joost-damhuis), and the [Merge Records redesign](https://www.newfangled.com/design-process-for-the-new-merge-records-site/). The three platform marks come from [Simple Icons 14.15.0](https://github.com/simple-icons/simple-icons/tree/14.15.0/icons).
