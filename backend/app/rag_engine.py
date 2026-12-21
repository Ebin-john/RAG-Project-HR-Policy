import hashlib
import json
import os

from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_classic.chains import create_retrieval_chain
from langchain_classic.chains.combine_documents import create_stuff_documents_chain
from langchain_core.prompts import ChatPromptTemplate

from . import config

# Built once by init_engine()
_qa_chain = None

PROMPT_TEMPLATE = """
You are a helpful assistant.
Use the following context to answer the user's question.
If the context does not contain enough information, answer the question using your general knowledge.

Context:
{context}

Question: {input}
Answer in a friendly, conversational way.
"""


def file_hash(path):
    """SHA-256 fingerprint of a file's exact bytes, read in 8KB chunks."""
    sha256 = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            sha256.update(chunk)
    return sha256.hexdigest()


def _build_or_load_vectorstore(embeddings):
    """Reuse the cached FAISS index when the PDF is unchanged, else rebuild it."""
    current_hash = file_hash(config.PDF_FILE)
    stored_hash = None
    if os.path.exists(config.PDF_HASH_FILE):
        with open(config.PDF_HASH_FILE, "r") as f:
            stored_hash = json.load(f).get("sha256")

    if os.path.exists(config.FAISS_FOLDER) and stored_hash == current_hash:
        vectorstore = FAISS.load_local(
            config.FAISS_FOLDER, embeddings, allow_dangerous_deserialization=True
        )
        print(f"Loaded existing FAISS index from '{config.FAISS_FOLDER}'")
    else:
        loader = PyPDFLoader(config.PDF_FILE)
        docs = loader.load()
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=config.CHUNK_SIZE, chunk_overlap=config.CHUNK_OVERLAP
        )
        chunks = splitter.split_documents(docs)

        vectorstore = FAISS.from_documents(chunks, embeddings)
        os.makedirs(config.FAISS_FOLDER, exist_ok=True)
        vectorstore.save_local(config.FAISS_FOLDER)
        with open(config.PDF_HASH_FILE, "w") as f:
            json.dump({"sha256": current_hash}, f)
        print(f"PDF changed or no index found - rebuilt and saved FAISS index to '{config.FAISS_FOLDER}'")

    return vectorstore


def init_engine():
    """Build or load the FAISS index and assemble the RAG chain. Call once at startup."""
    global _qa_chain
    embeddings = HuggingFaceEmbeddings(model_name=config.EMBED_MODEL)
    vectorstore = _build_or_load_vectorstore(embeddings)
    retriever = vectorstore.as_retriever(search_kwargs={"k": config.RETRIEVER_K})

    llm = ChatGoogleGenerativeAI(model=config.LLM_MODEL, temperature=0)
    prompt = ChatPromptTemplate.from_template(PROMPT_TEMPLATE)

    document_chain = create_stuff_documents_chain(llm, prompt)
    _qa_chain = create_retrieval_chain(retriever, document_chain)
    return _qa_chain


def _format_sources(context_docs):
    """Turn retrieved Document objects into {page, snippet} dicts for the UI."""
    sources = []
    for doc in context_docs or []:
        page = doc.metadata.get("page")
        if page is not None:
            page = page + 1  # PyPDFLoader pages are 0-indexed
        snippet = " ".join(doc.page_content.split())
        if len(snippet) > 300:
            snippet = snippet[:300] + "..."
        sources.append({"page": page, "snippet": snippet})
    return sources


def answer(question):
    """Non-streaming answer: returns {answer, sources}."""
    if _qa_chain is None:
        raise RuntimeError("Engine not initialized. Call init_engine() first.")
    response = _qa_chain.invoke({"input": question})
    return {
        "answer": response["answer"],
        "sources": _format_sources(response.get("context")),
    }


def stream_answer(question):
    """Streaming generator: yields token events, then a sources event, then done."""
    if _qa_chain is None:
        raise RuntimeError("Engine not initialized. Call init_engine() first.")
    sources = []
    for chunk in _qa_chain.stream({"input": question}):
        if chunk.get("context"):
            sources = _format_sources(chunk["context"])
        if chunk.get("answer"):
            yield {"type": "token", "value": chunk["answer"]}
    yield {"type": "sources", "value": sources}
    yield {"type": "done"}
