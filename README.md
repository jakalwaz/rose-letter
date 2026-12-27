# Rose Letter

![Rose Letter](preview.jpg)

A sealed letter. Break the seal, read it, tap it, and it falls apart and gathers into a rose. The petals are printed with your own words, and you can go close enough to read them.

Drag to turn it, scroll or pinch to go closer. Up close, swipe or use the arrow keys for the next petal. **Write yours** is where the words go, and **Copy link** makes a link that carries them. **Sound** is off until you press it.

## Run it

    npx serve site

Opening `index.html` straight from a folder will not work. To send the link to someone, `site/` has to be on a web host with https.

## Send it without a web host

**Save video** records an upright clip on your own device: the letter, the bloom, then a slow close look at every petal that carries your lines. It takes as long as the clip lasts and the page has to stay in front. A few lines take about 25 seconds, nine about 40, and 40 long ones over two minutes. You get an mp4 where the browser can make one, otherwise a webm, which some phones will not play. To record your own words, press **See it as they will** first.

## Good to know

- The words travel inside the link, after the `#`, so they are not sent to a server. Anyone with the link can read them.
- Five petals have lines big enough to read, and your lines are shared out between them. Around 5 to 15 lines looks best. All 40 fit, but small.
- With only a few lines of your own, "I love you" in 22 languages fills the gaps. Yours are the bright ones.
- The page makes no outside requests.

## How it is made

There is no 3D model or picture of a rose. `rose.js` works out every petal, leaf and thorn from curves, `print.js` lays the words out to fit each petal, `shaders.js` lights it, `camera.js` decides where you stand, and `film.js` records the video.

## Tests

    node --test

Inspired by reels from [kinet.dev](https://www.instagram.com/reel/DhS8OxzKSLE/) and [asksadman](https://www.instagram.com/reel/DhC0HfgBemG/). Fonts are Reenie Beanie and Overlock (SIL Open Font License, `site/fonts/LICENSES.txt`).
