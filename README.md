# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Room rounds and storage

Players enter a name when creating or joining a room. The lobby shows connected
players and the host starts voting. A unanimous Like ends the round immediately.
If everyone votes on every movie without a match, the room shows a no-match
result. The host can start another round in the same room. Movie details are
available from discovery, voting and match results.

A player can refresh the same browser tab or reconnect within two minutes to
restore their room and votes. Explicitly leaving removes the player immediately.
After the reconnect window, disconnected players are removed and the host role
passes to the next remaining player if needed. Rooms expire after 24 hours of
inactivity.

### Room persistence

By default the server saves room state to `server/data/rooms.json`. Set
`ROOM_DATA_FILE` to use a different file. This works across local server
restarts when the filesystem is retained.

For Render, set `ROOM_DATABASE_URL` to a PostgreSQL connection string in the
service's environment variables. The server creates the
`reelmatch_room_state` table on startup. Use the connection string and TLS
settings supplied by your database provider. Keep the connection string out of
Git. The current room service supports one server instance.

Render's free web services have an ephemeral filesystem. Without a database,
room files can be lost on restart, redeploy or spin-down. Render persistent
disks require a paid service. See https://render.com/docs/free.

### Tests

Run `npm test` after installing both dependency sets with `npm ci` and
`npm ci --prefix server`. The room-flow test uses a local temporary file and
mock movie data, so it does not require a TMDB token or database.
