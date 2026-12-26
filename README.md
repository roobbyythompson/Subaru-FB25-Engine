# FB25 Engine Viewer

Interactive teaching model of the 2.5-liter FB25 in a 2017 Subaru Legacy 2.5i. The engine shown is the North American PZEV port-injected version, with the AEM cold-air intake from this car as a selectable intake.

Published viewer: https://roobbyythompson.github.io/Subaru-FB25-Engine/

The installed AEM 21-856C intake is modeled from the kit: a red Dryflow filter in the stock air-box space under the formed heat shield, and a gunmetal mandrel-bent tube that rises through the shield, runs above the engine, and seats in the hump coupler on the throttle body.

This is a dimensioned teaching model built from published service dimensions (bore, stroke, layout, and valvetrain arrangement). The castings, fasteners, pulleys, and intake runners are drawn as manufactured parts. It is not Subaru factory CAD and it is not a substitute for the Subaru service manual.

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

`.github/workflows/pages.yml` builds `main` and deploys the result to GitHub Pages.

## What you can inspect

- Assembled, exploded, x-ray, and cutaway views
- Running crank, pistons, rods, cams, and valves
- Cylinder firing order 1-3-2-4
- Stock air box or AEM 21-856C intake
- Specs, service data, and a part inspector
