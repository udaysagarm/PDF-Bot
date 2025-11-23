from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import os
import shutil
from dotenv import load_dotenv
from langchain_community.document_loaders import PyPDFLoader
from langchain_google_genai import GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_chroma import Chroma
from langchain.chains import create_retrieval_chain
from langchain.chains.combine_documents import create_stuff_documents_chain
from langchain_core.prompts import ChatPromptTemplate

load_dotenv(override=True)

api_key = os.environ.get("GOOGLE_API_KEY")
if api_key:
    print(f"Loaded API Key: {api_key[:5]}...{api_key[-5:]}")
else:
    print("API Key not found in environment")

from starlette.middleware.sessions import SessionMiddleware
from starlette.requests import Request
from starlette.responses import RedirectResponse
from authlib.integrations.starlette_client import OAuth
from pydantic import BaseModel

# ... (imports)

load_dotenv(override=True)

# Configuration
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET")
ADMIN_EMAIL = "udaysagarrm@gmail.com" # Hardcoded for now as requested
SECRET_KEY = os.environ.get("SECRET_KEY", "super-secret-key") # Should be in .env

app = FastAPI()

# Session Middleware (Required for OAuth)
app.add_middleware(SessionMiddleware, secret_key=SECRET_KEY)

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"], # Restrict to frontend for security
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# OAuth Setup
oauth = OAuth()
oauth.register(
    name='google',
    client_id=GOOGLE_CLIENT_ID,
    client_secret=GOOGLE_CLIENT_SECRET,
    server_metadata_url='https://accounts.google.com/.well-known/openid-configuration',
    client_kwargs={'scope': 'openid email profile'}
)

# Global variables
vector_store = None
retrieval_chain = None
# Default system instruction
system_instruction = "Answer the following question based only on the provided context."

class PromptUpdate(BaseModel):
    instruction: str

@app.get("/")
async def root(request: Request):
    user = request.session.get('user')
    return {"message": "PDF Chatbot Backend is running", "user": user}

@app.get("/login")
async def login(request: Request):
    redirect_uri = request.url_for('auth')
    return await oauth.google.authorize_redirect(request, redirect_uri)

@app.get("/auth")
async def auth(request: Request):
    try:
        token = await oauth.google.authorize_access_token(request)
        user = token.get('userinfo')
        if user:
            request.session['user'] = user
        return RedirectResponse(url='http://localhost:5173')
    except Exception as e:
        return {"error": str(e)}

@app.get("/logout")
async def logout(request: Request):
    request.session.pop('user', None)
    return RedirectResponse(url='http://localhost:5173')

@app.get("/user")
async def get_user(request: Request):
    return request.session.get('user')

@app.get("/admin/prompt")
async def get_prompt(request: Request):
    user = request.session.get('user')
    if not user or user.get('email') != ADMIN_EMAIL:
        raise HTTPException(status_code=403, detail="Unauthorized")
    return {"instruction": system_instruction}

@app.post("/admin/prompt")
async def update_prompt(update: PromptUpdate, request: Request):
    global system_instruction, retrieval_chain
    user = request.session.get('user')
    if not user or user.get('email') != ADMIN_EMAIL:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    system_instruction = update.instruction
    
    # Re-initialize chain if it exists to apply new prompt
    # Note: This is a simplification. Ideally we'd rebuild the chain dynamically per request or globally.
    # For now, we'll just update the global variable and let the next upload/chat use it if we rebuild.
    # But wait, chat uses `retrieval_chain` which is built once per upload.
    # We need to rebuild the chain for the *current* session if possible, or just for new uploads.
    # Since `retrieval_chain` is global (simple version), we can try to rebuild it if vector_store exists.
    
    if vector_store:
        print("Rebuilding chain with new instruction...")
        api_key = os.environ.get("GOOGLE_API_KEY")
        llm = ChatGoogleGenerativeAI(model="gemini-2.0-flash", temperature=0, google_api_key=api_key)
        
        prompt_template = f"""{system_instruction}

<context>
{{context}}
</context>

Question: {{input}}"""
        
        prompt = ChatPromptTemplate.from_template(prompt_template)
        document_chain = create_stuff_documents_chain(llm, prompt)
        retriever = vector_store.as_retriever()
        retrieval_chain = create_retrieval_chain(retriever, document_chain)

    return {"status": "updated", "instruction": system_instruction}

# ... (upload and chat endpoints need to use system_instruction)

import uuid

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    global vector_store, retrieval_chain
    print(f"Received file upload: {file.filename}")
    
    if not os.environ.get("GOOGLE_API_KEY"):
        print("Error: GOOGLE_API_KEY not found")
        raise HTTPException(status_code=500, detail="GOOGLE_API_KEY not found in environment variables")

    temp_file_path = f"temp_{file.filename}"
    
    try:
        # Save uploaded file temporarily
        with open(temp_file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        print("File saved temporarily")

        # Load and parse PDF
        loader = PyPDFLoader(temp_file_path)
        docs = loader.load()
        print(f"PDF loaded, pages: {len(docs)}")

        # Split text
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
        splits = text_splitter.split_documents(docs)
        print(f"Text split into {len(splits)} chunks")

        # Create embeddings and vector store
        print("Creating embeddings...")
        api_key = os.environ.get("GOOGLE_API_KEY")
        embeddings = GoogleGenerativeAIEmbeddings(model="models/text-embedding-004", google_api_key=api_key)
        
        # Use a unique collection name to avoid mixing with previous uploads
        collection_name = f"pdf_chat_{uuid.uuid4()}"
        print(f"Creating new vector store collection: {collection_name}")
        
        # Reset vector_store to ensure no leakage
        vector_store = Chroma.from_documents(
            documents=splits, 
            embedding=embeddings,
            collection_name=collection_name
        )
        print("Vector store created")

        # Create retrieval chain
        print("Creating retrieval chain...")
        llm = ChatGoogleGenerativeAI(model="gemini-2.0-flash", temperature=0, google_api_key=api_key)
        
        prompt_template = f"""{system_instruction}

<context>
{{context}}
</context>

Question: {{input}}"""

        prompt = ChatPromptTemplate.from_template(prompt_template)

        document_chain = create_stuff_documents_chain(llm, prompt)
        retriever = vector_store.as_retriever()
        retrieval_chain = create_retrieval_chain(retriever, document_chain)
        print("Retrieval chain ready")

        return {"filename": file.filename, "status": "processed", "chunks": len(splits)}

    except Exception as e:
        print(f"Error during upload: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        # Cleanup
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)
            print("Temporary file removed")

@app.post("/chat")
async def chat(query: str):
    global retrieval_chain
    print(f"Received chat query: {query}")
    if not retrieval_chain:
        print("Error: Retrieval chain not initialized")
        raise HTTPException(status_code=400, detail="No PDF uploaded or processed yet.")
    
    try:
        print("Invoking retrieval chain...")
        response = retrieval_chain.invoke({"input": query})
        print("Response received from chain")
        return {"response": response["answer"]}
    except Exception as e:
        print(f"Error during chat: {e}")
        return {"error": str(e)}
