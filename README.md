# FB25 Engine Viewer

Interactive teaching model of the 2.5-liter FB25 in a 2017 Subaru Legacy 2.5i. The engine shown is the North American PZEV port-injected version, with the AEM cold-air intake from this car as a selectable intake.

The viewer is published with GitHub Pages at https://roobbyythompson.github.io/Subaru-FB25-Engine/ once Pages is enabled for this repository and set to deploy from GitHub Actions.

This is a scaled geometric model built from published service dimensions (bore, stroke, layout, and valvetrain arrangement). It is not factory CAD and it is not a substitute for the Subaru service manual.

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

`.github/workflows/pages.yml` builds `main` and deploys the result to GitHub Pages. In the repository settings, Pages must use GitHub Actions as the source.

## What you can inspect

- Assembled, exploded, x-ray, and cutaway views
- Running crank, pistons, rods, cams, and valves
- Cylinder firing order 1-3-2-4
- Stock air box or AEM 21-856C intake
- Specs, service data, and a part inspector
