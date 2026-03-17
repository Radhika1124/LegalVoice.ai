from fastapi import APIRouter, Depends, HTTPException, status, Body, File, UploadFile
from typing import List, Optional, Dict, Any
from datetime import datetime
import fitz  # PyMuPDF
import re
import json
from bson import ObjectId
import io
import os
from tempfile import NamedTemporaryFile
import pytesseract
from PIL import Image
import cv2
import numpy as np
import pdf2image
from models import User, FormUpload
from main import get_active_user_with_db, db, genai

from routes.credits_routes import (
    get_user_credits, log_credit_transaction, 
    check_credits_available, check_feature_access
)

router = APIRouter(prefix="/forms", tags=["forms"])

# Credit cost for form processing
FORM_UPLOAD_CREDIT_COST = 3
FORM_FILL_CREDIT_COST = 2

async def extract_text_from_upload(file_content: bytes, file_extension: str) -> str:
    """Extract text from uploaded file using OCR for images and PDF conversion"""
    try:
        if file_extension.lower() in ['.jpg', '.jpeg', '.png', '.tiff', '.tif']:
            # Image OCR
            with Image.open(io.BytesIO(file_content)) as img:
                text = pytesseract.image_to_string(img)
                return text
        elif file_extension.lower() == '.pdf':
            # Convert PDF to images, then OCR
            with NamedTemporaryFile(delete=False, suffix='.pdf') as temp_file:
                temp_file.write(file_content)
                temp_file_path = temp_file.name
            
            try:
                # Convert PDF to images
                images = pdf2image.convert_from_path(temp_file_path)
                
                # OCR each page
                full_text = []
                for img in images:
                    page_text = pytesseract.image_to_string(img)
                    full_text.append(page_text)
                
                return "\n\n".join(full_text)
            finally:
                # Clean up the temporary file
                if os.path.exists(temp_file_path):
                    os.unlink(temp_file_path)
        else:
            raise ValueError(f"Unsupported file type: {file_extension}")
    except Exception as e:
        print(f"Error extracting text: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error extracting text from document: {str(e)}"
        )

async def extract_form_fields(form_text: str, form_type: Optional[str] = None) -> Dict[str, Any]:
    """Use Gemini API to extract form fields from OCR text"""
    try:
        model = genai.GenerativeModel('gemini-2.0-flash')
        
        prompt = f"""
        Analyze the following text extracted from a form document using OCR:
        
        {form_text}
        
        Please identify all form fields and their corresponding values or placeholders.
        Format your response as a JSON object where the keys are the field names and the values are
        the current values or placeholders in the form.
        
        For example:
        {{
            "full_name": "",
            "date_of_birth": "DD/MM/YYYY",
            "address": ""
        }}
        
        Focus on identifying all input fields, checkboxes, radio buttons, and dropdown options.
        Include any pre-filled values if present.
        """
        
        if form_type:
            prompt += f"\n\nThis form is likely a {form_type} form."
        
        response = model.generate_content(prompt)
        response_text = response.text
        
        # Extract JSON from response
        try:
            # Try to find JSON content between backticks if present
            if "```json" in response_text and "```" in response_text.split("```json", 1)[1]:
                json_content = response_text.split("```json", 1)[1].split("```", 1)[0]
            elif "```" in response_text:
                json_content = response_text.split("```", 1)[1].split("```", 1)[0]
            else:
                json_content = response_text
                
            # Parse JSON
            extracted_fields = json.loads(json_content.strip())
            return extracted_fields
        except json.JSONDecodeError:
            # If JSON parsing fails, return the raw response
            return {"raw_response": response_text}
            
    except Exception as e:
        print(f"Error extracting form fields: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error analyzing form: {str(e)}"
        )

@router.post("/upload", response_model=Dict)
async def upload_form(
    file: UploadFile = File(...),
    form_type: Optional[str] = Body(None),
    current_user: User = Depends(get_active_user_with_db)
):
    """Upload a form for processing and field extraction"""
    # Check feature access
    form_uploads_allowed = await check_feature_access(current_user.id, "form_uploads")
    if not form_uploads_allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your subscription does not include form uploads. Please upgrade to access this feature."
        )
    
    # Check if user has enough credits
    has_credits = await check_credits_available(current_user.id, FORM_UPLOAD_CREDIT_COST)
    if not has_credits:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="You don't have enough credits for form processing. Please upgrade your subscription or add more credits."
        )
    
    try:
        # Get file content
        file_content = await file.read()
        _, file_extension = os.path.splitext(file.filename)
        
        # Extract text from file using OCR
        form_text = await extract_text_from_upload(file_content, file_extension)
        
        if not form_text.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Could not extract any text from the document. Please ensure the document is clear and try again."
            )
        
        # Extract form fields using Gemini
        extracted_fields = await extract_form_fields(form_text, form_type)
        
        # Save form upload record
        form_upload = {
            "user_id": ObjectId(current_user.id),
            "filename": file.filename,
            "form_type": form_type,
            "extracted_text": form_text,
            "extracted_fields": extracted_fields,
            "status": "processed",
            "credit_cost": FORM_UPLOAD_CREDIT_COST,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }
        
        result = await db.form_uploads.insert_one(form_upload)
        form_id = str(result.inserted_id)
        
        # Log credit transaction
        await log_credit_transaction(
            user_id=current_user.id,
            amount=-FORM_UPLOAD_CREDIT_COST,
            transaction_type="form_upload",
            description=f"Processed form upload: {file.filename}"
        )
        
        # Return processed form data
        return {
            "form_id": form_id,
            "filename": file.filename,
            "extracted_fields": extracted_fields,
            "credits_used": FORM_UPLOAD_CREDIT_COST
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing form: {str(e)}"
        )

@router.get("/my-forms", response_model=List[FormUpload])
async def get_user_forms(current_user: User = Depends(get_active_user_with_db)):
    """Get all form uploads for the current user"""
    try:
        forms = await db.form_uploads.find({
            "user_id": ObjectId(current_user.id)
        }).sort("created_at", -1).to_list(None)
        
        return forms
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error fetching forms: {str(e)}"
        )

@router.get("/{form_id}", response_model=FormUpload)
async def get_form(
    form_id: str,
    current_user: User = Depends(get_active_user_with_db)
):
    """Get details of a specific form upload"""
    try:
        form = await db.form_uploads.find_one({
            "_id": ObjectId(form_id),
            "user_id": ObjectId(current_user.id)
        })
        
        if not form:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form not found or you don't have access to it"
            )
            
        return form
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error fetching form: {str(e)}"
        )

@router.post("/{form_id}/fill", response_model=Dict)
async def fill_form(
    form_id: str,
    data: Dict = None,
    current_user: User = Depends(get_active_user_with_db)
):
    """Fill a form with provided data using AI assistance"""
    # Check feature access
    form_uploads_allowed = await check_feature_access(current_user.id, "form_uploads")
    if not form_uploads_allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your subscription does not include form filling. Please upgrade to access this feature."
        )
    
    # Check if user has enough credits
    has_credits = await check_credits_available(current_user.id, FORM_FILL_CREDIT_COST)
    if not has_credits:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="You don't have enough credits for form filling. Please upgrade your subscription or add more credits."
        )
    
    try:
        # Get form information
        form = await db.form_uploads.find_one({
            "_id": ObjectId(form_id),
            "user_id": ObjectId(current_user.id)
        })
        
        if not form:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form not found or you don't have access to it"
            )
        
        # In a real implementation, this would use the data to create a filled PDF
        # For this example, we'll just log the transaction and return success
        
        # Log credit transaction
        await log_credit_transaction(
            user_id=current_user.id,
            amount=-FORM_FILL_CREDIT_COST,
            transaction_type="form_fill",
            description=f"Filled form: {form.get('filename', 'Unknown form')}"
        )
        
        # Update form status
        await db.form_uploads.update_one(
            {"_id": ObjectId(form_id)},
            {
                "$set": {
                    "status": "filled",
                    "filled_data": data,
                    "updated_at": datetime.utcnow()
                }
            }
        )
        
        return {
            "form_id": form_id,
            "status": "filled",
            "message": "Form filled successfully",
            "credits_used": FORM_FILL_CREDIT_COST
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error filling form: {str(e)}"
        ) 