# Dark Time

A 3D game about the working life of an astronomer.

**[Play it in the browser](https://htbnoob.github.io/AstronomerSimulator/)**

![A telescope in its dome at night, with the live light curve of a variable star](docs/screenshot.jpg)

You start as a junior group leader with six years to earn tenure. Pick a place on a globe with real light pollution, buy a telescope, a mount and a camera, and plan your nights around the weather and the Moon. Watch the brightness curve fill, reduce the data, argue with referees, write grant applications and compete for time on the big telescopes.

- 444 known transiting planets, the naked-eye stars and those a little fainter, galaxies, clusters and asteroids from real catalogues, at their real positions for the date and place
- Planet candidates, variable stars, supernovae, clusters and minor planets that nobody has seen before, new in every campaign
- A sky map to point a telescope anywhere, before or during the night. Stars in your frames that vary, unknown transiting planets and supernovae in nearby galaxies are waiting there, on no list
- 17 kinds of observation, from transits and asteroid rotation to black-hole masses, rotation curves, atmospheres and deep fields, each with its own analysis
- Telescopes from an 80 mm refractor to a 1 m reflector, smart telescopes, CMOS and CCD cameras, filters, spectrographs, domes and a second station
- Time on 1 m to 39 m telescopes on the ground and on three space telescopes modelled on Hubble, Webb and Roman
- A darkroom for the pretty pictures
- Five grand questions that win the game: a living world, the ninth planet, the expansion of the universe, the first stars, and an asteroid on its way

## How real is it?

Count rates follow from aperture, transmission, quantum efficiency, filter, seeing, air mass, extinction, scintillation, moonlight, sky brightness, dark current and read noise. Weather is random with the climate of the site: clouds, rain, gusts, dew, dust and solar storms. The analysis works on simulated measurements, so the fits can fail, and wrong conclusions can be published and retracted.

It is still a game. Instruments are generic, spectra and templates are simplified, images of galaxies and nebulae are generated, and committees decide faster than in life. The answers to the five questions are invented. Do not use it to plan real observations.

The campaign is kept in your browser. The menu can also save it to a file and load it again.

## Changing the game

The page plays `index.html`, one file that contains everything. It is generated, so change the files in `source/` and build it again. This needs [Node.js](https://nodejs.org).

```
npm install
npm run dev      # try your changes at http://localhost:8000
npm run build    # write index.html
npm test         # check the simulation
```

| Folder | Content |
| --- | --- |
| `source/js/core` | Time, coordinates, Sun, Moon and orbits, statistics |
| `source/js/sim` | Sites, weather, equipment, optics, catalogues, detector frames, fits |
| `source/js/game` | Rules: scheduling, data reduction, papers, referees, grants, staff, goals |
| `source/js/three` | 3D sky, observatory, telescopes, large facilities, globe |
| `source/js/ui` | Panels and analysis benches |
| `source/data` | Catalogues and maps, made by `tools/build-data.py` |

## License

The code is MIT, see [LICENSE](LICENSE). The game includes [three.js](https://threejs.org) (MIT) and the Archivo and STIX Two typefaces (SIL Open Font License). The star and deep-sky catalogues are under CC BY-SA 4.0. Sources and terms of all data are in [`licenses/DATA.md`](licenses/DATA.md).
