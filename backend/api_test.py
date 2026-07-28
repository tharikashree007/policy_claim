import os
import sys
import requests
import uuid

# Focus on port 8001 as it has your active reload server running
BACKEND_URL = "http://127.0.0.1:8001"

def run_test():
    print("=" * 60)
    print("           PolicyLens API Endpoint Verification")
    print("=" * 60)

    # 1. Health check
    print("\n[1/8] Checking GET /health ...")
    try:
        r = requests.get(f"{BACKEND_URL}/health")
        r.raise_for_status()
        data = r.json()
        assert data["status"] == "healthy", f"Expected status 'healthy', got '{data['status']}'"
        assert data["orchestrator_ready"] is True, "AI orchestrator should be ready"
        print(f"  [PASS] /health is healthy and ready. Response: {data}")
    except Exception as e:
        print(f"  [FAIL] Health check failed: {e}")
        return False

    # Generate unique email to prevent SQLite unique constraints collision
    email = f"tester_{uuid.uuid4().hex[:6]}@example.com"
    password = "SecurePassword123!"
    full_name = "API Test Suite"

    # 2. Register
    print("\n[2/8] Registering temporary test user ...")
    try:
        r = requests.post(f"{BACKEND_URL}/auth/register", json={
            "email": email,
            "password": password,
            "full_name": full_name
        })
        r.raise_for_status()
        data = r.json()
        assert "access_token" in data, "No JWT token in register response"
        token = data["access_token"]
        user_id = data["user_id"]
        print(f"  [PASS] User registered successfully. Email: {email}, ID: {user_id}")
    except Exception as e:
        print(f"  [FAIL] Registration failed: {e}")
        return False

    # Set up authorization header for all subsequent API endpoints
    headers = {"Authorization": f"Bearer {token}"}

    # 3. Login
    print("\n[3/8] Authenticating credentials via POST /auth/login ...")
    try:
        r = requests.post(f"{BACKEND_URL}/auth/login", json={
            "email": email,
            "password": password
        })
        r.raise_for_status()
        login_token = r.json()["access_token"]
        print("  [PASS] Login successful, token received.")
    except Exception as e:
        print(f"  [FAIL] Login failed: {e}")
        return False

    # 4. Profile
    print("\n[4/8] Fetching user profile via GET /auth/me ...")
    try:
        r = requests.get(f"{BACKEND_URL}/auth/me", headers=headers)
        r.raise_for_status()
        profile = r.json()
        print(f"  [PASS] Profile check success. User: '{profile['full_name']}'")
    except Exception as e:
        print(f"  [FAIL] Profile check failed: {e}")
        return False

    # 5. Config
    print("\n[5/8] Fetching system config via GET /api/config ...")
    try:
        r = requests.get(f"{BACKEND_URL}/api/config", headers=headers)
        r.raise_for_status()
        cfg = r.json()
        print(f"  [PASS] Config details retrieved: model={cfg.get('model')}, embedding_model={cfg.get('embedding_model')}")
    except Exception as e:
        print(f"  [FAIL] Fetching config failed: {e}")
        return False

    # 6. Session setup
    print("\n[6/8] Starting a new chat session ...")
    try:
        r = requests.post(f"{BACKEND_URL}/api/new-session", headers=headers)
        r.raise_for_status()
        session_id = r.json()["session_id"]
        print(f"  [PASS] New session ID created: {session_id}")

        # Check empty history
        r = requests.get(f"{BACKEND_URL}/api/session/{session_id}", headers=headers)
        r.raise_for_status()
        hist = r.json()
        assert len(hist["messages"]) == 0, "New session history must be empty"
        print("  [PASS] Confirmed clean/empty conversation history.")
    except Exception as e:
        print(f"  [FAIL] Session setup failed: {e}")
        return False

    # 7. Upload PDF policy
    print("\n[7/8] Ingesting policy document via POST /api/upload ...")
    # Resolve the standard PDF included in the workspace
    pdf_path = os.path.abspath("../policy-lens-ai/car_policy.pdf")
    if not os.path.exists(pdf_path):
        pdf_path = os.path.abspath("car_policy.pdf")

    if not os.path.exists(pdf_path):
        # Let's check parent folder recursively if needed
        workspace_pdf = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "policy-lens-ai", "car_policy.pdf")
        if os.path.exists(workspace_pdf):
            pdf_path = workspace_pdf

    if not os.path.exists(pdf_path):
        print(f"  [FAIL] Could not locate 'car_policy.pdf' for testing. Checked paths: {pdf_path}")
        return False

    try:
        print(f"  Uploading: {pdf_path}")
        with open(pdf_path, "rb") as f:
            files = {"file": (os.path.basename(pdf_path), f, "application/pdf")}
            r = requests.post(f"{BACKEND_URL}/api/upload", headers=headers, files=files)
        r.raise_for_status()
        upload_resp = r.json()
        print(f"  [PASS] Ingestion complete. Stored {upload_resp.get('chunks_stored')} chunks to ChromaDB.")
    except Exception as e:
        print(f"  [FAIL] PDF Ingestion failed: {e}")
        return False

    # 8. Querying agent + history check + delete
    print("\n[8/8] Testing chat query, history persistence, and deletion ...")
    try:
        query = "What does third party liability mean?"
        print(f"  Query: '{query}'")
        r = requests.post(f"{BACKEND_URL}/api/chat", headers=headers, json={
            "query": query,
            "session_id": session_id
        })
        r.raise_for_status()
        chat_resp = r.json()
        print(f"  [PASS] Chat responded successfully.")
        print(f"         AI Response Snippet: '{chat_resp['response'][:120]}...'")
        print(f"         Retrieved policy chunks count: {len(chat_resp['retrieved_chunks'])}")
        
        # Verify history contains 2 messages: user query + agent response
        r = requests.get(f"{BACKEND_URL}/api/session/{session_id}", headers=headers)
        r.raise_for_status()
        hist_resp = r.json()
        assert len(hist_resp["messages"]) == 2, "History must hold exactly 2 messages"
        print("  [PASS] Conversation history validated.")

        # Cleanup: Delete session
        r = requests.delete(f"{BACKEND_URL}/api/session/{session_id}", headers=headers)
        r.raise_for_status()
        print("  [PASS] Session deleted successfully.")

    except Exception as e:
        print(f"  [FAIL] Interaction verification failed: {e}")
        return False

    print("\n" + "=" * 60)
    print("         All endpoints tested successfully!")
    print("=" * 60)
    return True

if __name__ == "__main__":
    success = run_test()
    sys.exit(0 if success else 1)
