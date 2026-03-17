from fastapi import FastAPI, Depends, HTTPException, status, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import os
from dotenv import load_dotenv
import motor.motor_asyncio
import google.generativeai as genai
import firebase_admin
from firebase_admin import credentials, auth

# Import auth utilities
from auth_utils import (
    Token, User, get_password_hash, verify_password, 
    authenticate_user, create_access_token, 
    get_current_user, get_current_active_user,
    ACCESS_TOKEN_EXPIRE_MINUTES
)

# Import database utilities
from db_utils import get_mongodb_client, get_db, safe_db_operation

# Load environment variables
load_dotenv()

# Initialize FastAPI app
app = FastAPI(title="LegalVoice.ai API", 
             description="Backend API for the LegalVoice.ai platform",
             version="1.0.0")

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # Frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Firebase Admin (for authentication)
try:
    # Use Firebase project configuration directly instead of a service account file
    firebase_config = {
        "apiKey": os.getenv("NEXT_PUBLIC_FIREBASE_API_KEY", "AIzaSyDdP0cn4k_YwyPld4A16KTe-elCDYb2YXs"),
        "authDomain": os.getenv("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "legalvoice-ai.firebaseapp.com"),
        "projectId": os.getenv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "legalvoice-ai"),
        "storageBucket": os.getenv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "legalvoice-ai.firebasestorage.app"),
        "messagingSenderId": os.getenv("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID", "215915598409"),
        "appId": os.getenv("NEXT_PUBLIC_FIREBASE_APP_ID", "1:215915598409:web:101e05a9f9ea6e4d426598"),
        "measurementId": os.getenv("NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID", "G-J6Q2SZVYCY")
    }
    
    # Initialize without a credentials file
    firebase_admin.initialize_app()
except Exception as e:
    print(f"Firebase initialization error: {e}")

# Setup Gemini API
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=GEMINI_API_KEY)

# MongoDB Connection - Use our improved connection utilities
async def get_database():
    try:
        return await get_db()
    except Exception as e:
        print(f"Failed to connect to MongoDB: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database connection error"
        )

# Legacy client and db references for backwards compatibility
# Will be initialized on first access
_client = None
db = None

@app.on_event("startup")
async def startup_db_client():
    global _client, db
    try:
        _client = await get_mongodb_client()
        db = _client.legalvoice
        print("Connected to MongoDB on startup")
    except Exception as e:
        print(f"Warning: Failed to initialize MongoDB on startup: {e}")
        print("Will retry on first request")

@app.on_event("shutdown")
async def shutdown_db_client():
    global _client
    if _client:
        _client.close()
        print("MongoDB connection closed")

# Authentication endpoints
@app.post("/token", response_model=Token)
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends()):
    user = await authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

# Dependency for getting the current active user with DB access
async def get_user_with_db(token: str = Depends(OAuth2PasswordBearer(tokenUrl="token"))):
    # Ensure db is initialized
    global db
    if db is None:
        try:
            _client = await get_mongodb_client()
            db = _client.legalvoice
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Database connection error: {str(e)}"
            )
            
    return await get_current_user(db, token)

async def get_active_user_with_db(current_user: User = Depends(get_user_with_db)):
    return await get_current_active_user(db, current_user)

# Basic endpoint
@app.get("/")
async def root():
    return {"message": "Welcome to the LegalVoice.ai API"}

# User endpoints
@app.get("/users/me", response_model=User)
async def read_users_me(current_user: User = Depends(get_active_user_with_db)):
    return current_user

@app.post("/users/register")
async def register_user(username: str, email: str, password: str, full_name: str):
    # Check if user already exists
    existing_user = await db.users.find_one({"username": username})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )
    
    # Create new user
    hashed_password = get_password_hash(password)
    user_data = {
        "username": username,
        "email": email,
        "full_name": full_name,
        "hashed_password": hashed_password,
        "disabled": False,
        "role": "user",
        "created_at": datetime.utcnow()
    }
    
    result = await db.users.insert_one(user_data)
    
    return {"id": str(result.inserted_id), "username": username}

# Firebase Authentication
@app.post("/firebase/verify-token")
async def verify_firebase_token(token: str):
    try:
        decoded_token = auth.verify_id_token(token)
        uid = decoded_token['uid']
        
        # Check if user exists in our database
        user = await db.users.find_one({"firebase_uid": uid})
        
        if not user:
            # Create user if not exists
            user_record = auth.get_user(uid)
            user_data = {
                "firebase_uid": uid,
                "email": user_record.email,
                "username": user_record.email.split('@')[0],  # Basic username
                "full_name": user_record.display_name or "",
                "disabled": False,
                "created_at": datetime.utcnow()
            }
            await db.users.insert_one(user_data)
        
        # Create access token for our system
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user["username"] if user else user_data["username"]}, 
            expires_delta=access_token_expires
        )
        
        return {"access_token": access_token, "token_type": "bearer"}
    
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid authentication token: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )

# Register routes - do this after all the dependencies are defined
from routes.init_routes import init_routes
init_routes(app)

# Gemini API endpoint for document analysis
@app.post("/api/analyze-document")
async def analyze_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_active_user)
):
    try:
        # Save the uploaded file temporarily
        file_location = f"temp_{file.filename}"
        with open(file_location, "wb") as file_object:
            file_object.write(file.file.read())
        
        # Process the document with Gemini API
        with open(file_location, "rb") as img:
            model = genai.GenerativeModel('gemini-2.0-vision')
            response = model.generate_content(
                ["Analyze this legal document and provide a comprehensive summary", img]
            )
        
        # Clean up the temporary file
        os.remove(file_location)
        
        # Save analysis to database
        analysis = {
            "user_id": current_user.id,
            "filename": file.filename,
            "summary": response.text,
            "timestamp": datetime.utcnow()
        }
        
        await db.document_analyses.insert_one(analysis)
        
        return {
            "summary": response.text,
            "analysis_id": str(analysis["_id"])
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing document: {str(e)}"
        )

# Endpoint for asking questions about a document
@app.post("/api/ask-document-question")
async def ask_document_question(
    analysis_id: str,
    question: str,
    current_user: User = Depends(get_current_active_user)
):
    try:
        # Retrieve the document analysis
        analysis = await db.document_analyses.find_one({"_id": analysis_id})
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Analysis not found"
            )
            
        # Check if the analysis belongs to the current user
        if analysis["user_id"] != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this analysis"
            )
            
        # Generate answer with Gemini
        model = genai.GenerativeModel('gemini-2.0-flash')
        prompt = f"""
        Document summary: {analysis['summary']}
        
        Question: {question}
        
        Provide a detailed answer based on the document content.
        """
        
        response = model.generate_content(prompt)
        
        # Save the interaction
        interaction = {
            "analysis_id": analysis_id,
            "user_id": current_user.id,
            "question": question,
            "answer": response.text,
            "timestamp": datetime.utcnow()
        }
        
        await db.document_questions.insert_one(interaction)
        
        return {
            "answer": response.text
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing question: {str(e)}"
        )

# Main entry point
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True) 