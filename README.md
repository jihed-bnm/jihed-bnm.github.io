# Jihed Ben Messaoud

My portfolio: https://jihed-bnm.github.io

![The name Jihed standing in a blue sky, reflected in still water](share.jpg)

One long scroll through the things I've built. Each project opens as its own 3D world.

| Project | What you see |
|---|---|
| [Hand Seals](https://github.com/jihed-bnm/hand-seals) | Blue and red energy spheres collide and turn purple |
| [Veil](https://github.com/jihed-bnm/Veil) | Silk slides over an email and hides the personal data |
| AXIS | Loose business papers line up on three axes and answer questions |
| Bank churn | A hall of customers, and the ones about to leave |
| Satellite change detection, crop monitoring | From orbit down to a new city and to fields north of Tunis |
| Depth estimation | A flat photo opens into a 3D room |
| Sentiment analysis | Three people, three reviews |

## Run it

There is nothing to build. Serve the folder and open it:

```bash
python -m http.server 8000
```

Then go to http://localhost:8000. Opening `index.html` by double-clicking won't work, because browsers block 3D files loaded that way.

Add `#fps` to the address to see the drawing speed.

## Files

- `index.html`: the text, the sky and the scroll timing. The `plan` list sets how long each world lasts.
- `worlds.js`: the 3D worlds and the transitions between them
- `unpack.js`: loads the 3D files in the background
- `a/`: images, fonts and 3D models

## Credits

- Satellite pictures: [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016, 2017 and 2024). 2016 is CC BY 4.0, 2024 is CC BY-NC-SA 4.0, so those pictures are for non-commercial use only.
- Globe picture and Landsat 8 model: NASA
- People: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT
- Photo with measured depth: Middlebury Stereo 2014
- 3D library: [three.js](https://threejs.org), MIT
