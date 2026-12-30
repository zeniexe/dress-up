# Dress up

Put real clothes on a 3D mannequin, him, her or both, and turn them around. The clothes are pieces from my own brand, [ZAN](https://zanclothing.com).

![Two mannequins turning and changing clothes](pictures/dress-up.gif)

## Run it

```
npm start
```

Open http://localhost:8080. You need [Node](https://nodejs.org), and there is nothing to install.

- Press a piece to put it on, press it again to take it off. Each mannequin keeps its own outfit.
- Drag to turn, scroll to get closer.
- **Put your own picture on a shirt** prints any image on the chest. It never leaves the page.

## How it works

There is one 3D garment for each type of clothing, shaped once for him and once for her. A piece is only two flat pictures, a front and a back. They are cut out, wrapped onto the garment, and lit so the real folds in the photo still show. That means a new design needs no 3D work at all.

## Add your own clothes

1. Make a front and back picture, 1024 by 1024, with the garment lined up to the matching shape in `masks`.
2. Add a line to `clothes.json`:

```json
{ "name": "My tee", "kind": "tee", "front": "clothes/my-front.webp", "back": "clothes/my-back.webp" }
```

Kinds: `tee`, `tank`, `long`, `hoodie`, `zip`, `comp`, `shorts`, `sweats`.

The code is in `src/mannequin.js` and uses [three.js](https://threejs.org) (MIT, license in `vendor`). The clothing designs belong to ZAN.

## Who made this

Zander Covell. I build software by directing AI: I decide what it should do, how it should feel and what it must never do, use every build myself, and send it back until it is right. Claude writes the code and runs most of the tests. This piece comes out of Omen, the system that runs my PC. More at [firstroundleads.com](https://firstroundleads.com).

The code is here to read and run. If you want to use it in something of yours, ask me.
