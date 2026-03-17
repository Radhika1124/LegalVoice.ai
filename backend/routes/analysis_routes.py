from fastapi import APIRouter, Depends, HTTPException, status, File, UploadFile, Form, Body
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
from datetime import datetime
import os
import uuid
import pytesseract
from PIL import Image
import io
import tempfile
from bson import ObjectId

from models import DocumentAnalysis, AnalysisQuestion
from main import get_active_user_with_db, db, genai
from models import User
from routes.credits_routes import (
    get_user_credits, log_credit_transaction, 
    check_credits_available, check_feature_access
)

router = APIRouter(prefix="/analysis", tags=["document analysis"])

# Upload and analyze document
@router.post("/upload", response_model=DocumentAnalysis)
async def upload_and_analyze_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_active_user_with_db)
):
    try:
        # Create unique filename
        file_extension = os.path.splitext(file.filename)[1]
        unique_filename = f"{uuid.uuid4()}{file_extension}"
        file_path = os.path.join("uploaded_documents", unique_filename)
        
        # Create directory if it doesn't exist
        os.makedirs("uploaded_documents", exist_ok=True)
        
        # Save the file
        with open(file_path, "wb") as buffer:
            buffer.write(await file.read())
        
        # Extract text based on file type
        extracted_text = ""
        if file_extension.lower() in ['.jpg', '.jpeg', '.png', '.bmp']:
            # Process image with pytesseract
            try:
                image = Image.open(file_path)
                extracted_text = pytesseract.image_to_string(image)
            except Exception as e:
                print(f"OCR Error: {str(e)}")
                # If OCR fails, use Gemini for image analysis
                with open(file_path, "rb") as img_file:
                    model = genai.GenerativeModel('gemini-2.0-vision')
                    response = model.generate_content(
                        ["Extract all text from this legal document and provide it in plain text format", img_file]
                    )
                    extracted_text = response.text
        elif file_extension.lower() == '.pdf':
            # For PDFs, we'll use Gemini to extract text and analyze
            with open(file_path, "rb") as pdf_file:
                model = genai.GenerativeModel('gemini-2.0-vision')
                response = model.generate_content(
                    ["Extract all text from this legal document PDF and provide it in plain text format", pdf_file]
                )
                extracted_text = response.text
        else:
            # For other text files, read directly
            with open(file_path, "r") as text_file:
                extracted_text = text_file.read()
        
        # If text extraction failed, return error
        if not extracted_text or len(extracted_text.strip()) < 10:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to extract text from the document"
            )
        
        # Generate summary and key points with Gemini
        model = genai.GenerativeModel('gemini-2.0-flash')
        prompt = f"""
        As a legal expert, analyze this document text and provide:
        1. A comprehensive summary (max 300 words)
        2. 5-7 key points in bullet points
        3. Extract any important entities (people, organizations, dates, monetary values)
        
        Document text:
        {extracted_text[:10000]}  # Limit to first 10000 chars to avoid token limits
        """
        
        response = model.generate_content(prompt)
        analysis_text = response.text
        
        # Parse the analysis to separate summary, key points, and entities
        summary = analysis_text
        key_points = []
        entities = {}
        
        # Simple parsing - in production, would use more robust parsing
        if "Key Points:" in analysis_text:
            parts = analysis_text.split("Key Points:")
            summary = parts[0].strip()
            rest = parts[1]
            
            if "Entities:" in rest:
                key_points_part, entities_part = rest.split("Entities:")
                
                # Extract key points
                key_points = [
                    point.strip().lstrip("•-*").strip()
                    for point in key_points_part.strip().split("\n")
                    if point.strip() and any(point.strip().startswith(char) for char in "•-*") or point.strip()[0].isdigit()
                ]
                
                # Parse entities
                entity_lines = entities_part.strip().split("\n")
                for line in entity_lines:
                    if ":" in line:
                        key, value = line.split(":", 1)
                        entities[key.strip()] = value.strip()
        
        # Save analysis to database
        analysis = {
            "user_id": ObjectId(current_user.id),
            "filename": file.filename,
            "original_file_path": file_path,
            "summary": summary,
            "key_points": key_points,
            "detected_entities": entities,
            "created_at": datetime.utcnow()
        }
        
        result = await db.document_analyses.insert_one(analysis)
        analysis["_id"] = result.inserted_id
        
        return analysis
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error analyzing document: {str(e)}"
        )

# Get all user's document analyses
@router.get("/my-analyses", response_model=List[DocumentAnalysis])
async def get_my_analyses(
    current_user: User = Depends(get_active_user_with_db)
):
    try:
        analyses = await db.document_analyses.find(
            {"user_id": ObjectId(current_user.id)}
        ).to_list(None)
        
        return analyses
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error retrieving analyses: {str(e)}"
        )

# Get specific analysis
@router.get("/{analysis_id}", response_model=DocumentAnalysis)
async def get_analysis(
    analysis_id: str,
    current_user: User = Depends(get_active_user_with_db)
):
    try:
        analysis = await db.document_analyses.find_one({
            "_id": ObjectId(analysis_id),
            "user_id": ObjectId(current_user.id)
        })
        
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Analysis with ID {analysis_id} not found or not authorized to access"
            )
            
        return analysis
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )

# Ask question about a document
@router.post("/{analysis_id}/ask", response_model=AnalysisQuestion)
async def ask_question(
    analysis_id: str,
    question_data: dict = Body(...),
    current_user: User = Depends(get_active_user_with_db)
):
    try:
        # Verify analysis exists and belongs to user
        analysis = await db.document_analyses.find_one({
            "_id": ObjectId(analysis_id),
            "user_id": ObjectId(current_user.id)
        })
        
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Analysis with ID {analysis_id} not found or not authorized to access"
            )
        
        # Extract question
        question = question_data.get("question", "")
        if not question:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Question is required"
            )
        
        # Get document text
        file_path = analysis.get("original_file_path")
        extracted_text = ""
        
        if os.path.exists(file_path):
            file_extension = os.path.splitext(file_path)[1]
            
            if file_extension.lower() in ['.jpg', '.jpeg', '.png', '.bmp']:
                # Process image with pytesseract
                try:
                    image = Image.open(file_path)
                    extracted_text = pytesseract.image_to_string(image)
                except Exception as e:
                    extracted_text = "Could not extract text from image."
            else:
                # For text files, read directly
                try:
                    with open(file_path, "r") as text_file:
                        extracted_text = text_file.read()
                except UnicodeDecodeError:
                    # If not a text file, use summary instead
                    extracted_text = analysis.get("summary", "")
        else:
            # If file no longer exists, use the summary
            extracted_text = analysis.get("summary", "")
        
        # Generate answer with Gemini
        model = genai.GenerativeModel('gemini-2.0-flash')
        prompt = f"""
        As a legal expert, answer this question about a legal document:
        
        Document summary: {analysis.get('summary', '')}
        
        Document key points:
        {" ".join(analysis.get('key_points', []))}
        
        Additional document text (if available):
        {extracted_text[:5000]}  # Limit to first 5000 chars
        
        Question: {question}
        
        Provide a clear, accurate, and helpful answer based on the document content.
        """
        
        response = model.generate_content(prompt)
        answer = response.text
        
        # Save question and answer
        question_record = {
            "analysis_id": ObjectId(analysis_id),
            "user_id": ObjectId(current_user.id),
            "question": question,
            "answer": answer,
            "created_at": datetime.utcnow()
        }
        
        result = await db.analysis_questions.insert_one(question_record)
        question_record["_id"] = result.inserted_id
        
        return question_record
    
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing question: {str(e)}"
        )

# Get all questions for an analysis
@router.get("/{analysis_id}/questions", response_model=List[AnalysisQuestion])
async def get_analysis_questions(
    analysis_id: str,
    current_user: User = Depends(get_active_user_with_db)
):
    try:
        # Verify analysis exists and belongs to user
        analysis = await db.document_analyses.find_one({
            "_id": ObjectId(analysis_id),
            "user_id": ObjectId(current_user.id)
        })
        
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Analysis with ID {analysis_id} not found or not authorized to access"
            )
        
        # Get questions
        questions = await db.analysis_questions.find({
            "analysis_id": ObjectId(analysis_id)
        }).to_list(None)
        
        return questions
    
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )

# Delete analysis
@router.delete("/{analysis_id}", response_model=Dict)
async def delete_analysis(
    analysis_id: str,
    current_user: User = Depends(get_active_user_with_db)
):
    try:
        # Verify analysis exists and belongs to user
        analysis = await db.document_analyses.find_one({
            "_id": ObjectId(analysis_id),
            "user_id": ObjectId(current_user.id)
        })
        
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Analysis with ID {analysis_id} not found or not authorized to delete"
            )
        
        # Delete file if it exists
        file_path = analysis.get("original_file_path")
        if os.path.exists(file_path):
            os.remove(file_path)
        
        # Delete analysis and related questions
        await db.document_analyses.delete_one({"_id": ObjectId(analysis_id)})
        await db.analysis_questions.delete_many({"analysis_id": ObjectId(analysis_id)})
        
        return {"message": f"Analysis {analysis_id} and related questions successfully deleted"}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error deleting analysis: {str(e)}"
        ) 