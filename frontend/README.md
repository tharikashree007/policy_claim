# PolicyLens AI — Frontend

React + Vite + Tailwind CSS frontend for the PolicyLens AI backend.

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

App runs at **http://localhost:5173**  
The Vite dev server proxies all `/api`, `/auth`, and `/health` calls to `http://localhost:8000` automatically — no CORS issues.

## Features

| Page | Route | Description |
|------|-------|-------------|
| Login | `/login` | JWT authentication |
| Register | `/register` | Create new account |
| Chat | `/chat` | Multi-session AI chat with source chunk viewer |
| Upload | `/upload` | Drag-and-drop PDF upload + ingestion |
| Config | `/config` | Read-only AI model configuration + health status |

## Project Structure

```
src/
├── api/
│   ├── client.js        ← Axios instance with JWT interceptors
│   ├── auth.js          ← Auth API calls
│   └── chat.js          ← Chat, session, upload, config calls
├── components/
│   ├── Alert.jsx        ← Success/error banner
│   ├── ChunkAccordion.jsx ← Collapsible policy source chunks
│   ├── ChatMessage.jsx  ← Chat bubble with Markdown rendering
│   ├── Navbar.jsx       ← Top navigation
│   ├── ProtectedRoute.jsx ← Auth guard
│   ├── SessionSidebar.jsx ← Session list + new/delete
│   └── Spinner.jsx      ← Loading spinner
├── context/
│   └── AuthContext.jsx  ← JWT auth state (persisted to localStorage)
├── pages/
│   ├── LoginPage.jsx
│   ├── RegisterPage.jsx
│   ├── ChatPage.jsx     ← Main chat interface
│   ├── UploadPage.jsx   ← PDF upload
│   └── ConfigPage.jsx   ← AI config + health
├── App.jsx              ← Router + auth wrapper
├── main.jsx
└── index.css            ← Tailwind base
```

## Production Build

```bash
npm run build
# Outputs to frontend/dist/
```

To serve the built frontend from FastAPI, copy `dist/` to the backend's static files directory.
