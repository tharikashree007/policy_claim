# PolicyLens AI — Frontend

A production-quality React + TypeScript frontend for the PolicyLens AI backend.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** (build tool)
- **Tailwind CSS** + **shadcn/ui** design system
- **React Router v7** (routing)
- **TanStack Query v5** (server state)
- **Axios** (API client)
- **Framer Motion** (animations)
- **Recharts** (data visualizations)
- **react-dropzone** (file uploads)
- **react-markdown** (markdown rendering)

## Getting Started

### Prerequisites
- Node.js 18+
- Backend running at `http://localhost:8000`

### Installation

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

### Environment Variables

Create `.env` (already provided):
```
VITE_API_BASE_URL=http://localhost:8000
```

## Pages

| Route | Description |
|-------|-------------|
| `/` | Landing page |
| `/login` | Sign in |
| `/register` | Create account |
| `/dashboard` | Main dashboard with charts |
| `/chat` | AI chat assistant |
| `/upload` | Policy PDF upload |
| `/policies` | Policy details |
| `/claims` | Claims tracker |
| `/claim-guidance` | Step-by-step claim guide |
| `/rejection-analyzer` | AI rejection letter analysis |
| `/legal` | Court notice analyzer |
| `/reminders` | Deadline reminders |
| `/settings` | User settings |

## Project Structure

```
src/
  components/
    ui/          # shadcn-compatible base components
    shared/      # Reusable: Toast, Spinner, Skeleton, etc.
  contexts/      # React contexts: Auth, Theme, Chat
  hooks/         # useToast, useLocalStorage
  layouts/       # AppLayout, Sidebar, Topbar
  pages/         # All page components
  routes/        # ProtectedRoute, PublicRoute
  services/      # API service layer
  types/         # TypeScript types
  utils/         # cn(), format helpers
```

## API Integration

All backend endpoints are mapped in `src/services/`:
- `auth.ts` — register, login, logout, me
- `chat.ts` — sendMessage, newSession, getSession, deleteSession
- `policy.ts` — uploadPDF, getConfig, getHealth

## Build

```bash
npm run build
```

Output in `dist/`.
