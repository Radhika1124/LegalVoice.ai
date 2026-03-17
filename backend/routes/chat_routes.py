from fastapi import APIRouter, Depends, HTTPException, status, Body, UploadFile, File
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime
import os
import google.generativeai as genai
from google.generativeai import types
from bson import ObjectId
from models import User
from main import db, get_active_user_with_db
import io

router = APIRouter(
    prefix="/api/chat",
    tags=["chat"],
    responses={404: {"description": "Not found"}},
)

# Initialize Gemini client
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

class ChatMessage(BaseModel):
    content: str
    sender: str  # 'user' or 'bot'
    language: str = "English"

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    language: str = "English"
    session_id: Optional[str] = None

# Map of languages to their codes for potential translation API
LANGUAGE_CODES = {
    "English": "en",
    "Hindi": "hi",
    "Tamil": "ta",
    "Bengali": "bn",
    "Marathi": "mr",
    "Telugu": "te",
    "Kannada": "kn",
    "Gujarati": "gu"
}

# Helper function to construct document type prompts
def get_document_type_prompt(messages: List[ChatMessage], language: str):
    # Extract all user messages
    user_messages = [msg.content for msg in messages if msg.sender == "user"]
    
    conversation = "\n".join(user_messages)
    
    prompt = f"""
    As a legal assistant, analyze the following conversation and determine what legal document the user needs.
    
    User conversation:
    {conversation}
    
    Based only on the information provided, identify which of the following document types would be most appropriate:
    1. Traffic Challan
    2. General Affidavit
    3. Power of Attorney
    4. Rent Agreement
    5. Income Declaration
    6. Will
    7. Vehicle Registration
    8. Property Sale Agreement
    9. Tax Exemption
    10. Employment Contract
    
    If none of these match or there's not enough information, indicate "Insufficient Information".
    
    Return the document type only (e.g. "Rent Agreement") without any explanations or additional text.
    """
    
    return prompt

# Document explanation prompts in different languages
def get_document_explanation(doc_type: str, language: str) -> str:
    base_explanations = {
        "Traffic Challan": "This document helps you pay traffic violation fines. You'll need to provide details about the violation, vehicle information, and payment method.",
        "General Affidavit": "An affidavit is a sworn statement that can be used for various legal purposes. You'll need to provide personal details and the specific declaration you're making.",
        "Power of Attorney": "This document authorizes someone to act on your behalf for specified matters. You'll need details of both parties and the specific powers being granted.",
        "Rent Agreement": "A contract between landlord and tenant that establishes rental terms. You'll need property details, tenant/landlord information, rent amount, and duration.",
        "Income Declaration": "This document formally states your income for official purposes. You'll need your personal details and accurate income information.",
        "Will": "A legal document that expresses how you want your assets distributed after death. You'll need your personal details, beneficiary information, and asset details.",
        "Vehicle Registration": "This document registers your vehicle with transportation authorities. You'll need vehicle details, proof of ownership, and personal information.",
        "Property Sale Agreement": "A contract for selling real estate. You'll need property details, buyer/seller information, and sale terms.",
        "Tax Exemption": "This document requests exemption from certain taxes. You'll need personal details and basis for exemption.",
        "Employment Contract": "A formal agreement between employer and employee. You'll need details of both parties, job responsibilities, compensation, and duration."
    }
    
    # For a real implementation, these would be properly translated
    # This is a simplified demo with translations for Hindi only
    if language == "Hindi":
        hindi_explanations = {
            "Traffic Challan": "यह दस्तावेज़ आपको यातायात उल्लंघन जुर्माना का भुगतान करने में मदद करता है। आपको उल्लंघन के बारे में विवरण, वाहन की जानकारी और भुगतान विधि प्रदान करने की आवश्यकता होगी।",
            "General Affidavit": "एक हलफनामा एक शपथ बयान है जिसका उपयोग विभिन्न कानूनी उद्देश्यों के लिए किया जा सकता है। आपको व्यक्तिगत विवरण और विशिष्ट घोषणा प्रदान करने की आवश्यकता होगी।",
            "Power of Attorney": "यह दस्तावेज़ किसी को आपकी ओर से निर्दिष्ट मामलों के लिए कार्य करने के लिए अधिकृत करता है। आपको दोनों पक्षों के विवरण और दी जा रही विशिष्ट शक्तियों की आवश्यकता होगी।",
            "Rent Agreement": "मकान मालिक और किरायेदार के बीच एक अनुबंध जो किराये की शर्तें स्थापित करता है। आपको संपत्ति विवरण, किरायेदार/मकान मालिक की जानकारी, किराये की राशि और अवधि की आवश्यकता होगी।",
            "Income Declaration": "यह दस्तावेज़ आधिकारिक उद्देश्यों के लिए आपकी आय को औपचारिक रूप से बताता है। आपको अपने व्यक्तिगत विवरण और सटीक आय जानकारी की आवश्यकता होगी।",
            "Will": "एक कानूनी दस्तावेज़ जो व्यक्त करता है कि आप अपनी संपत्ति को मृत्यु के बाद कैसे वितरित करना चाहते हैं। आपको अपने व्यक्तिगत विवरण, लाभार्थी की जानकारी और संपत्ति के विवरण की आवश्यकता होगी।",
        }
        return hindi_explanations.get(doc_type, base_explanations.get(doc_type, ""))
    
    return base_explanations.get(doc_type, "")

@router.post("/message", response_model=Dict)
async def send_message(
    chat_data: ChatRequest = Body(...),
    current_user: Optional[User] = Depends(get_active_user_with_db)
):
    try:
        # Create conversation history for Gemini
        history = []
        for msg in chat_data.messages:
            role = "user" if msg.sender == "user" else "model"
            history.append({"role": role, "parts": [{"text": msg.content}]})

        # Get the model
        model = genai.GenerativeModel("gemini-2.0-flash")
        
        # Get the last user message
        last_message = next((msg.content for msg in reversed(chat_data.messages) if msg.sender == "user"), None)
        if not last_message:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No user message found in the request"
            )

        # Send message and get response
        response = model.generate_content(last_message, generation_config={"temperature": 0.7})

        # Save the interaction
        chat_record = {
            "user_id": ObjectId(current_user.id),
            "session_id": str(ObjectId()),  # Generate a unique session ID
            "messages": [
                {
                    "content": msg.content,
                    "sender": msg.sender,
                    "timestamp": datetime.utcnow()
                } for msg in chat_data.messages
            ] + [{
                "content": response.text,
                "sender": "bot",
                "timestamp": datetime.utcnow()
            }],
            "language": chat_data.language
        }
        
        await db.chat_interactions.insert_one(chat_record)

        return {
            "success": True,
            "reply": response.text,
            "session_id": chat_record["session_id"],
            "language": chat_data.language
        }

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing chat message: {str(e)}"
        )

@router.post("/analyze-document", response_model=Dict)
async def analyze_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_active_user_with_db)
):
    try:
        # Read file content
        file_content = await file.read()
        
        # Save file temporarily
        temp_path = f"temp_{file.filename}"
        with open(temp_path, "wb") as f:
            f.write(file_content)
        
        try:
            # Use gemini model with image input
            model = genai.GenerativeModel('gemini-2.0-vision')
            
            # Open the image and use it in the prompt
            with open(temp_path, "rb") as img_file:
                response = model.generate_content([
                    "Analyze this legal document and provide a summary:",
                    {"mime_type": file.content_type, "data": img_file.read()}
                ])
                
            # Save the analysis
            analysis_record = {
                "user_id": ObjectId(current_user.id),
                "file_name": file.filename,
                "file_type": file.content_type,
                "analysis": response.text,
                "timestamp": datetime.utcnow()
            }
            
            await db.document_analyses.insert_one(analysis_record)
            
            return {
                "success": True,
                "analysis": response.text,
                "file_name": file.filename
            }
        finally:
            # Clean up temp file
            if os.path.exists(temp_path):
                os.remove(temp_path)
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error analyzing document: {str(e)}"
        )

@router.post("/suggest-document", response_model=Dict)
async def suggest_document(
    chat_data: ChatRequest = Body(...),
    current_user: Optional[User] = None
):
    try:
        # Construct prompt for document suggestion
        prompt = get_document_type_prompt(chat_data.messages, chat_data.language)
        
        # Get document suggestion from Gemini
        model = genai.GenerativeModel("gemini-2.0-flash")
        response = model.generate_content(prompt)
        suggested_doc = response.text.strip()
        
        # Check if we have a clear document type
        if "Insufficient Information" in suggested_doc:
            return {
                "document_type": None,
                "confidence": 0,
                "explanation": "I need more information to suggest a specific document type. Could you provide more details about your situation?",
                "language": chat_data.language
            }
        
        # Get explanation for the document type
        explanation = get_document_explanation(suggested_doc, chat_data.language)
        
        # Save the interaction if user is logged in
        if current_user:
            chat_record = {
                "user_id": ObjectId(current_user.id),
                "conversation": "\n".join([f"{msg.sender}: {msg.content}" for msg in chat_data.messages]),
                "suggested_document": suggested_doc,
                "language": chat_data.language,
                "timestamp": datetime.utcnow()
            }
            
            await db.chat_interactions.insert_one(chat_record)
        
        return {
            "document_type": suggested_doc,
            "confidence": 0.85,
            "explanation": explanation,
            "language": chat_data.language,
            "next_step": f"/documents/create?type={suggested_doc.lower().replace(' ', '-')}"
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error suggesting document: {str(e)}"
        )

@router.post("/translate", response_model=Dict)
async def translate_text(
    text_data: Dict = Body(...),
):
    try:
        text = text_data.get("text", "")
        target_language = text_data.get("target_language", "Hindi")
        
        if not text:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No text provided for translation"
            )
        
        # Get language code
        language_code = LANGUAGE_CODES.get(target_language, "hi")
        
        # Use Gemini for translation
        prompt = f"""
        Translate the following text from English to {target_language}:
        
        "{text}"
        
        Provide only the translated text, with no additional information or explanations.
        """
        
        model = genai.GenerativeModel("gemini-2.0-flash")
        response = model.generate_content(prompt)
        translated_text = response.text.strip()
        
        return {
            "original_text": text,
            "translated_text": translated_text,
            "language": target_language
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error translating text: {str(e)}"
        ) 