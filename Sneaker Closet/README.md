# Sneaker Closet

A six-shoe photographic collection built with React, TypeScript and Vite. All product images and the Manrope font load locally.

## Run

Use Node.js 22.12+ or 24 with npm. The project was tested with Node 24.

```sh
npm ci
npm run dev
```

Open the address Vite prints, normally http://localhost:5173/. On Windows, use `npm.cmd` if PowerShell blocks the npm script. Run `npm run build` and `npm run preview` to check a production build.

## Personal portfolio

Edit `src/profile.ts` to change the name, introduction, story, contact message and section titles. Set `email` to a plain address and `linkedin` to a full profile URL.

To update the résumé, replace `resume/resume.pdf` with the new file under the same name and run `npm run resume`. This draws every page for the bulletin board and the reader. The PDF itself is not published, though everything on it can be read on the site.

Projects are listed in `src/projects.ts`. Each takes an `id`, a `name`, an `icon`, a short `description`, your `contribution` and a list of `previews`, with optional `tools`. Previews are 16:10 pictures from `public/projects/`, with paths that start with a slash. For a recorded walkthrough, add a `video` such as `/projects/walkthrough.mp4` to a preview; its picture is shown until the visitor presses play. The first project opens by default. From the second one on, a sidebar with thumbnails appears in the showcase, and each project gets its own desktop icon. Projects have no links, so the private Lead Finder app stays private.

The monitor is the Projects page. Selecting it moves the camera until the screen fills the view, and the desktop in `src/Desktop.tsx` runs on the screen itself, with the project showcase open. The showcase can be dragged, resized, minimized, maximized and closed, and icons can be dragged about. The taskbar button and the desktop icons bring it back. `/#projects/<id>` opens a project directly. Escape returns to the room. On small screens the showcase always fills the space, and portrait screens open the desktop without the desk. `npm run wallpaper` renders the wallpaper again.

### Creative Websites

The second icon on the desktop opens a gallery of websites, and each card opens its site in a new tab. The websites are listed in `src/websites.ts`. To add one, copy an entry and give it an `id`, a `name`, a `description`, a `category` and a `status` (`live`, `in-development` or `coming-soon`). A 16:10 `thumbnail` goes in `public/projects/`. Add `liveUrl` once the site is deployed. Until then its card has no link. `localUrl` stands in for a missing `liveUrl` under `npm run dev` only. `/#projects/websites` opens the gallery, so no project can have the id `websites`.

The pins below the résumé come from `src/credentials.ts`. Each takes an `id`, a `name`, an `issuer`, a one-sentence `summary` and a `symbol`, with an optional `completed` date as `YYYY-MM-DD` or `YYYY-MM`. Colors and the original logo, from `public/logos/`, belong to the issuer. The symbols and the line work behind each badge are drawn in `src/Badge.tsx`. `/#resume/<id>` opens a credential directly.

On desktop, objects in the room open the sections. Each jersey frame opens My Jersey Collection within About, the monitor opens the desktop with the projects, the bulletin board opens Résumé, the phone opens Contact and the Alps print opens Nature & Travel, a close view of the landscape with a travel journal. The wordmark and the header links work too. About zooms into the monitor and turns to the profile panel, which always stands on the right of the desktop. The showcase keeps to its left, except on small screens. The Learning & Building entries are the `learning` list. Its words are `fullName`, `studies`, `about` and `learning` in `src/profile.ts`. Each section has a direct link: `/#about`, `/#my-story`, `/#projects`, `/#resume`, `/#contact` and `/#nature`. Press Escape or select Back to room to return. Portrait screens omit the desk.

The room uses the existing perspective camera in `src/studio.ts`. The monitor is styled in `src/studio.css`. The walnut, the alcove and the jersey sheet are kept in `assets/textures/`, and `npm run textures` compresses them into `public/studio/`.

The basket of balls, the Alps print and the UCLA rug are images in `public/studio/` made by `tools/room.mjs`. Run `npm run room` with Chrome installed to rebuild them. Selecting the rug brings out a plush bear with a cheer, drawn by `tools/bear.mjs` (`npm run bear`). The rug lies on the 3D floor plane in `src/studio.css`, so its artwork is flat and the camera supplies the perspective.

The Alps print uses `assets/references/swiss-alps-winter.png`, a photograph supplied by the owner. Its source and permission for public redistribution have not been verified. Only the top and bottom are trimmed to fit the frame.

### Travel journal

Edit `src/destinations.ts` to change the name on the cover, the title, the frontispiece and the destinations. Each destination gets a line in the index and a page with its `place`, a short `detail`, an engraving (`plate`), a smaller `vignette` for the index and an optional `stamp`. The first two face each other. Every two more add a page to turn. `npm run engravings` draws the plates in `public/atlas/`; their land and viewpoints are set in `tools/engravings.mjs`.

The LED remote saves ambient settings locally and leaves the gallery and product lighting independent.

## Browse

The man cave opens with an entrance of about two seconds after the photos decode in a visible tab. It fades from black while the lights come up, the phone buzzes twice on its stand and lights the desk, and a message appears above it. The message never blocks the room. It leaves after ten seconds, waiting while someone points at it, or with its close button, Escape or a visit to a section. It plays once per browser session, and direct links to a section go straight there. Skip intro, Escape or a click on an empty part of the room completes the entrance. Reduced motion shows the lit room and the message at once. The words are `welcome` in `src/profile.ts` and the bubble is `src/Welcome.tsx`. Small screens, which have no phone to point at, show it on its own.

Select the sneaker cabinet, or an empty part of it, during or after the reveal. The camera approaches over 1.75 seconds. Back to Man Cave or Escape from the closet reverses the move. The camera is in `src/studio.ts` and the lighting and room styling are in `src/studio.css`.

### Jersey collection

The jerseys come from the `collection` list in `src/profile.ts`. Each one has a name, number, team, two `accents` for the lettering beside it and a `light` for the glow around its frame. Set `edition` to tell apart two jerseys of one player. Those with `onWall: true` also hang in the room. The others appear only in the gallery, to the left of the ones on the wall. `note` is the sentence under the player's name.

A jersey uses either `photo`, a transparent cutout of its flat back at 643 × 887 or a multiple, or `sheet`, its place on `public/studio/jerseys.webp`.

`npm run jerseys` makes the flat backs of the Williamson, James, DeRozan and both Curry jerseys from the supplied photos in `assets/references/`. Those photos show the backs at an angle, so the script straightens the lettering and lays it, with colors and trim matched to the photo, on the cut and fabric of the flat cream jersey in `jerseys.webp`. That jersey is no longer shown, but the script still needs it. The source of the photos and permission for public redistribution have not been verified.

On desktop, select a sneaker in the room or cabinet to inspect it directly. Choose Browse collection in the cabinet for the carousel. Drag a sneaker to another position to rearrange the cabinet. The carousel keeps the order in `src/collection.ts`. Each jersey frame opens the gallery at that jersey. Use the arrows, thumbnails, arrow keys, a drag or a swipe to move along the wall, or click a neighboring frame. Each jersey has a direct link such as `/#about/curry`. Click, tap or use Tab and Enter to select it. On the browsing shelf, drag, swipe, click a neighboring shoe, select a dot or use the arrow keys. Choose Inspect sneaker to open the exhibition. Swipe, drag, use the arrow keys or use the previous and next buttons to switch exhibits. Back to Closet or Escape returns the current shoe to its shelf position.

Desktop inspection uses the walnut alcove in `public/studio/exhibition.webp`. The shared-element animation uses each shoe’s shelf photograph throughout inspection. Set the optional inspection pitch in degrees in `src/collection.ts`.

The empty cabinet is rendered by `tools/cabinet.mjs`, which follows light through the compartments. Run `npm run cabinet` with Chrome installed to rebuild it. It makes three shapes for different screens, each with an idle picture, a lit picture and a mask of the accent light. `src/closet.css` fades between them for the shoe in hand. Set the accent color of a shoe with `accent` in `src/collection.ts`.

The cabinet and its lighting live in `src/Closet.tsx` and `src/closet.css`. The camera uses the Web Animations API in `src/camera.ts` to match the two measured photo positions. `src/carousel.ts` handles pointer velocity, spring motion, keyboard navigation and parallax. All six original photographic profiles are loaded locally.

## Configure the six displays

1. Keep the original under `assets/references/`. Export a tightly cropped transparent photo into `public/photos/`. Use a unique filename. Leave out studio floor shadows so the scene can draw its own.
2. Edit a record in `src/collection.ts` in the desired order. The three shelves read left to right and top to bottom. The current cabinet has six positions. Include `name`, `colorway`, `photo` (a public path such as `/photos/luka.webp`) and `swatches` (an array of CSS colors). Use `shadowOffset` to shift the contact shadow horizontally as a percentage of the photo width. Positive values move it right.
3. Check the preview, focus view and both adjacent displays. The counter, dots, cycling and aspect ratio are calculated automatically. Update the expected collection order in `tools/verify.mjs` when changing the lineup.

## Photograph sources

All six supplied candidates and the alternate downloads are preserved under `assets/references/`. The filename-to-URL map is `assets/references/collection.json`. Every displayed shoe points right, so the Freak, Royal and Mocha use their right-facing `-inspect` photos.

| Display | Colorway | Source used | Transparent crop |
| --- | --- | --- | --- |
| Jordan Luka 1 | Racer Blue / Ghost Green / Racer Pink | [Single profile](https://d2cva83hdk3bwc.cloudfront.net/DN1772-436-jordan-luka-1-racer-blue-1.jpg) | 1189 × 606 |
| Nike Zoom Freak 4 TB | Game Royal | [Right-facing profile](https://image.goat.com/transform/v1/attachments/product_template_additional_pictures/images/086/390/146/original/1092450_01.jpg.jpeg?action=crop&width=1600) | 1532 × 861 |
| Air Jordan 1 High | Bred / Banned | [Higher-resolution profile](https://fortyfour-sneaker.com/cdn/shop/files/nike_air_jordan_1_retro_high_bred_banned_2016.png?v=1745709375) | 1522 × 959 |
| Air Jordan 1 High | Royal | [Right-facing profile](https://image.goat.com/transform/v1/attachments/product_template_additional_pictures/images/078/136/481/original/121225_01.jpg.jpeg?action=crop&width=1600) | 1561 × 922 |
| Air Jordan 1 KO High | Black / Field Purple | [Nike inner profile](https://static.nike.com/a/images/w_2000%2Cq_auto%2Cf_auto/5abec173-3e30-41ba-afef-197302ba09c2/ajko-1-field-purple-do5047-005-release-date.jpg) | 1634 × 951 |
| Air Jordan 1 Low | Purple Mocha | [Right-facing profile](https://www.sneakerfiles.com/wp-content/uploads/2022/10/air-jordan-1-low-palomino-wild-berry-553558-215-release-date-2.jpeg) | 1002 × 455 |

The first two supplied photos show pairs. The supplied Bred is 750 pixels wide. The alternate photos match the requested colorways visually. The alternate Bred has different lace styling. Exact release years and permission for public redistribution have not been verified.

The KO uses the right-facing inner side from `assets/references/ko-right.png`. The original `ko.jpg` is preserved. Run `node tools/collection-photos.mjs ko` to regenerate only this shoe.

Run `npm run photos` with Chrome installed to rebuild these six local WebPs. `tools/collection-photos.mjs` contains source-specific sole outlines and background masks. Change those only when changing the source files used by that script. New pre-cut photos can be used directly.

## Verification

Run `npm test` with Chrome installed. Set `BROWSER_CHANNEL=msedge` for installed Edge. Playwright starts a separate test server and saves screenshots in `.review/collection/`. The suite checks the room objects, contact actions, closet reveal, selection from every shelf, keyboard focus restoration, photo decoding, dragging, keyboard, rapid navigation, direct selection, focus and return, responsive layouts, reduced motion, emulated touch, console errors and HTTP failures. Motion checks need a computer that is not busy or low on battery.

Run one section with `npm test -- motion`. The sections are `about`, `entrance`, `journal`, `gallery`, `monitor`, `showcase`, `websites`, `sites`, `badges`, `desktop`, `phone`, `flick`, `motion`, `objects`, `navigation` and `shelves`. Set `VERIFY_URL` to use a server that is already running.

## Previous experiments

The previous Rare Air gallery source snapshot lives in `experiments/rare-air/`. Its original images, local WebPs and `tools/photos.mjs` are preserved. Use `npm run photos:rare-air` to re-export that set. The earlier model work remains in `experiments/procedural/`. Neither experiment is imported by the active app.
