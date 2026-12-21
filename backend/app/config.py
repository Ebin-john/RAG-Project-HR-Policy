import os
from dotenv import load_dotenv

# backend/ directory (one level up from app/)
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Load environment variables from backend/.env
load_dotenv(os.path.join(BASE_DIR, ".env"))

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
if GOOGLE_API_KEY:
    os.environ["GOOGLE_API_KEY"] = GOOGLE_API_KEY

# Paths
PDF_FILE = os.path.join(BASE_DIR, "Inox_Consultancy_HR_Policy_Draft.pdf")
FAISS_FOLDER = os.path.join(BASE_DIR, "faiss_store")
PDF_HASH_FILE = os.path.join(FAISS_FOLDER, "source_pdf.sha256")

# Models and RAG parameters
EMBED_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
LLM_MODEL = "gemini-3.5-flash-lite"
CHUNK_SIZE = 800
CHUNK_OVERLAP = 100
RETRIEVER_K = 3

# Frontend origin allowed by CORS
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
