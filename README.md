# ReelMatch

**Find your next movie night match.**

ReelMatch is a real-time movie discovery and group voting application. Create a room, invite friends, vote on movies, and find a movie everyone wants to watch.

## Live Demo

[Launch ReelMatch](https://reelmatch-9vgo.onrender.com)

## Features

- **Movie Discovery** — Browse popular movies using the TMDB API.
- **Search & Genre Filters** — Find movies by title or genre.
- **Movie Rooms** — Create or join a room using a unique code.
- **QR Invitations** — Invite friends by scanning a QR code.
- **Real-Time Voting** — Like or pass movies with live updates through Socket.IO.
- **Group Matching** — Voting ends when everyone likes the same movie.
- **Movie Preferences** — Filter room suggestions by mood and original language.
- **Streaming Availability** — Check where to stream, rent, or purchase a matched movie.
- **Country Detection** — Automatically suggest a country for streaming availability.
- **Movie Details** — View synopsis, genres, runtime, and trailer links.
- **Watchlist** — Save movies locally for later.
- **Reconnect Support** — Restore room sessions and votes after a temporary disconnection.
- **Play Again** — Start another voting round in the same room.

## Screenshots

### Home Page
![ReelMatch Home Page](docs/screenshots/01-home.png)

### Movie Discovery
![Movie Discovery](docs/screenshots/02-discovery.png)

### Create a Room
![Room Preferences](docs/screenshots/03-create-room.png)

### Room Lobby
![Room Lobby](docs/screenshots/04-lobby.png)

### Live Voting
![Movie Voting](docs/screenshots/05-voting.png)

### Match Results
![Match Results and Streaming](docs/screenshots/06-match-results.png)

### Movie Details
![Movie Details](docs/screenshots/07-movie-details.png)

### Watchlist
![Movie Watchlist](docs/screenshots/08-watchlist.png)

## Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend interface |
| JavaScript & JSX | Application logic and components |
| Vite | Development server and production builds |
| CSS | Responsive styling |
| Node.js | Backend runtime |
| Express.js | HTTP server and API routes |
| Socket.IO | Real-time room communication |
| TMDB API | Movie information and streaming availability |
| QRCode React | Room invitation QR codes |
| localStorage | Device-local watchlist |
| sessionStorage | Room session restoration |
| IPWhois | Approximate country detection |
| Render | Hosting and deployment |
| ESLint | Code linting |
| Git & GitHub | Version control |

## How It Works

1. Create a movie room and enter your name.
2. Share the room code or QR invitation with friends.
3. Friends join the lobby.
4. The host starts voting.
5. Everyone likes or passes movies.
6. When everyone likes the same movie, the results page opens.
7. Check streaming availability or start another round.

If everyone finishes voting without a match, the host can start a new round.

## Project Structure

```text
movie-night-matcher/
├── public/
├── shared/
│   └── room-options.json
├── server/
│   ├── index.js
│   ├── package.json
│   └── test/
├── src/
│   ├── components/
│   │   ├── MovieDetails.jsx
│   │   ├── RoomLobby.jsx
│   │   ├── RoomManager.jsx
│   │   ├── RoomVoting.jsx
│   │   ├── RoomResults.jsx
│   │   ├── RoomInvite.jsx
│   │   ├── MatchStreaming.jsx
│   │   └── WatchlistPage.jsx
│   ├── services/
│   │   ├── tmdb.js
│   │   ├── socket.js
│   │   ├── country.js
│   │   ├── roomSession.js
│   │   └── watchlist.js
│   ├── App.jsx
│   ├── App.css
│   ├── index.css
│   └── main.jsx
├── docs/
│   └── screenshots/
├── package.json
├── vite.config.js
└── README.md
```

## Run Locally

### Prerequisites

- Node.js 22
- npm
- A TMDB API Read Access Token

### 1. Clone the repository

```bash
git clone https://github.com/shreeya-sri/movie-night-matcher.git
cd movie-night-matcher
```

### 2. Install dependencies

```bash
npm ci
npm ci --prefix server
```

### 3. Start the backend

In PowerShell, set your TMDB token for the current terminal:

```powershell
$env:TMDB_TOKEN="YOUR_TMDB_READ_ACCESS_TOKEN"
node server/index.js
```

The backend runs on port 3001 by default.

### 4. Start the frontend

Open a second terminal in the project folder.

```bash
npm run dev
```

Open the URL shown in the terminal, usually:

http://localhost:5173

## Testing

Run automated room-flow tests:

```bash
npm test
```

Run ESLint:

```bash
npm run lint
```

Build the production frontend:

```bash
npm run build
```

## Deployment

ReelMatch is hosted on Render as a Node.js web service.

### Build Command

```bash
npm ci && npm ci --prefix server && npm run build
```

### Start Command

```bash
node server/index.js
```

### Environment Variables

| Variable | Purpose |
|---|---|
| `TMDB_TOKEN` | TMDB API Read Access Token |
| `NODE_VERSION` | Node.js version |

An optional `ROOM_DATABASE_URL` can be configured for PostgreSQL persistence.

Without a persistent database or disk, active rooms may reset when the hosting service restarts.

## Future Improvements

- Account-based watchlists across devices
- More personalized movie recommendations
- Additional movie discovery filters

## Credits

- [TMDB](https://www.themoviedb.org/) — Movie data and images
- [JustWatch](https://www.justwatch.com/) — Streaming availability data
- [React](https://react.dev/)
- [Socket.IO](https://socket.io/)
- [Render](https://render.com/)

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Author

**Shreeya Srinivasan**

[GitHub](https://github.com/shreeya-sri)
