# PolicyLens AI — FastAPI Backend

Production-ready REST API wrapping the existing PolicyLens AI multi-agent system.

---

## Project Layout

```
Policy_Claim/
├── policy-lens-ai/          ← existing AI system (untouched)
│   ├── agents/
│   ├── main.py              ← build_system() lives here
│   └── ...
└── backend/                 ← this directory
    ├── app/
    │   ├── api/
    │   │   ├── auth.py
    │   │   ├── chat.py
    │   │   ├── config_endpoint.py
    │   │   ├── health.py
    │   │   ├── sessions.py
    │   │   └── upload.py
    │   ├── core/
    │   │   ├── config.py        ← all settings
    │   │   ├── dependencies.py  ← FastAPI DI
    │   │   ├── security.py      ← JWT + bcrypt
    │   │   └── startup.py       ← calls build_system() once
    │   ├── middleware/
    │   ├── models/              ← SQLAlchemy ORM (SQLite)
    │   ├── schemas/             ← Pydantic request / response models
    │   └── main.py              ← FastAPI app + routers
    ├── uploads/                 ← uploaded PDFs land here
    ├── .env.example
    ├── requirements.txt
    ├── Dockerfile
    └── README.md
```

---

## Quick Start (local)

### 1 — Prerequisites

```bash
Python 3.11+
```

### 2 — Create virtualenv and install dependencies

```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

### 3 — Configure environment

```bash
cp .env.example .env
# Edit .env — set GROQ_API_KEY and SECRET_KEY at minimum
```

### 4 — Run the server

```bash
# From the backend/ directory
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Server starts at **http://localhost:8000**  
Swagger UI at **http://localhost:8000/docs**  
ReDoc at **http://localhost:8000/redoc**

---

## Docker

```bash
# From the Policy_Claim/ root (where docker-compose.yml lives)
cp policy-lens-ai/.env backend/.env   # or create backend/.env manually

docker compose up --build
```

API available at **http://localhost:8000**

---

## API Reference

### Authentication

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/register` | No | Create account, returns JWT |
| POST | `/auth/login` | No | Login, returns JWT |
| POST | `/auth/logout` | Bearer | Client-side token discard |
| GET | `/auth/me` | Bearer | Current user profile |

### Policy & Chat

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | No | Liveness probe |
| POST | `/api/upload` | Bearer | Upload + ingest PDF |
| POST | `/api/chat` | Bearer | Ask a question |
| GET | `/api/config` | Bearer | Current AI config |

### Sessions

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/new-session` | Bearer | Create chat session |
| GET | `/api/session/{id}` | Bearer | Get message history |
| DELETE | `/api/session/{id}` | Bearer | Delete session |

---

## Example Workflow

```bash
# 1. Register
curl -X POST http://localhost:8000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"secret123","full_name":"Jane"}'

# 2. Login → copy the access_token
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"secret123"}'

export TOKEN="<access_token from above>"

# 3. Upload PDF
curl -X POST http://localhost:8000/api/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/policy.pdf"

# 4. New session
curl -X POST http://localhost:8000/api/new-session \
  -H "Authorization: Bearer $TOKEN"

export SESSION="<session_id from above>"

# 5. Chat
curl -X POST http://localhost:8000/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"query\":\"Is flood damage covered?\",\"session_id\":\"$SESSION\"}"

# 6. History
curl http://localhost:8000/api/session/$SESSION \
  -H "Authorization: Bearer $TOKEN"
```

---

## Architecture Decisions

- **build_system() is called once** during FastAPI lifespan startup and stored as a singleton. No per-request recreation.
- **Zero AI logic** in the backend. All intelligence is in `policy-lens-ai/`.
- **SQLite** for user accounts and chat history — swappable to PostgreSQL by changing `DATABASE_URL`.
- **JWT** (HS256) with bcrypt password hashing.
- **Dependency injection** throughout — every route receives its dependencies via `Depends()`.
