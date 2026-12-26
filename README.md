# Universe Observer

A solar system you can fly through in the browser, and keep going, all the way to the edge of the observable universe. Works with a finger on a phone or tablet, or with a mouse and keyboard.

## What's in it

- **The solar system:** the Sun, eight planets, Pluto, Ceres, 20 moons and 26 comets and asteroids, in their real places for any date from 1800 to 2100.
- **Close-ups:** 28 places to fly down to, and five spots on Mars where you can stand beside a rover and look around.
- **Apophis:** the 2029 flyby with the Ramses and OSIRIS-APEX spacecraft, and a gravitational keyhole you can aim for.
- **Photo hunt:** 30 real photos in six hunts. Look at one, fly to where it was taken, and find out what it shows.
- **Slingshot:** five missions where you bend a probe's path around real planets.
- **The galaxy and beyond:** a trip from Voyager 1 past Andromeda, through a map of real galaxies, to the oldest light there is.
- **Black holes:** one to fly around and fall into, drawn with light bent the way Einstein's equations say, and real photos.
- **Dance:** two planets drawing their pattern as time speeds up.

Tap **i** in the page to read what is real, what is estimated and what is made up.

## Run it yourself

There is nothing to build or install. The page needs a small web server, because browsers won't load it straight from a folder:

```
python3 -m http.server
```

Then open http://localhost:8000. It needs a browser with WebGL 2, which means nearly any from the last few years. The download is about 180 MB, but the page only loads the pictures it needs as you go.

## Credits

The maps, photos and data come from NASA, ESA, JAXA, ESO, USGS, DESI and others. Each photo names its source in the page, and [CREDITS.md](CREDITS.md) lists them all with links and terms.
