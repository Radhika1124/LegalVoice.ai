import axios from 'axios';

// Define types
interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface PatentSection {
  id: string;
  name: string;
  description: string;
  requirements?: string[];
  notes?: string[];
  examples?: string[];
  status?: 'completed' | 'in_progress' | 'pending';
}

// Define patent sections
export const PATENT_SECTIONS: PatentSection[] = [
  {
    id: 'title',
    name: 'Title',
    description: 'Brief title for the invention',
    requirements: [
      'Should be free from fancy expressions or ambiguity',
      'Should be precise and definite',
      'Should not exceed 15 words'
    ]
  },
  {
    id: 'field',
    name: 'Field of Invention',
    description: 'The technical area to which the invention belongs',
    requirements: [
      'Should explain advantages of the invention',
      'Should provide evidence to support industrial applicability'
    ]
  },
  {
    id: 'background',
    name: 'Background',
    description: 'Similar to literature survey',
    requirements: [
      'Describe existing technologies and their limitations',
      'Clearly distinguish your invention from closest prior art'
    ]
  },
  {
    id: 'objects',
    name: 'Objects of Invention',
    description: 'Technical problems and solutions',
    requirements: [
      'Clearly mention technical problems with existing technology',
      'Describe the solution provided by the invention',
      'Highlight differences between claimed invention and prior art'
    ]
  },
  {
    id: 'summary',
    name: 'Summary',
    description: 'Concise overview of the invention',
    requirements: [
      'Should provide a summary before detailed description',
      'Should highlight key aspects and benefits'
    ]
  },
  {
    id: 'drawings',
    name: 'Description of Drawings',
    description: 'Explanation of what each figure represents',
    examples: ['Figure 1 is the 3D model of the proposed invention']
  },
  {
    id: 'description',
    name: 'Detailed Description',
    description: 'Complete explanation of the invention',
    requirements: [
      'Should contain sufficient detail to give complete picture of invention',
      'Should use bullet points and be precise',
      'Should enable a person skilled in the art to replicate the invention'
    ]
  },
  {
    id: 'claims',
    name: 'Claims',
    description: 'Defines legal scope of protection sought',
    notes: [
      'Technical facts expressed in legal terms defining the scope of invention',
      'What is not claimed stands disclaimed and is open to public use',
      'Claims must be clear, concise and supported by description'
    ]
  },
  {
    id: 'abstract',
    name: 'Abstract',
    description: 'Brief summary of the invention',
    requirements: [
      'Should not exceed 150 words',
      'Should specify technical field of invention',
      'Should identify technical problem and its solution',
      'Should indicate potential end users or applications'
    ]
  }
];

// Get the Gemini API key from environment variables
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

/**
 * Call Gemini API with messages
 * 
 * Note on Gemini compatibility:
 * - Gemini 2.0 Flash model doesn't support the "system" role in messages
 * - System messages are converted to user messages with a special prefix
 * - Assistant messages are mapped to "model" role for Gemini
 * - Safety settings are applied to prevent harmful content
 * 
 * @param messages Array of chat messages with role and content
 * @param temperature Controls randomness (0.0-1.0, lower = more deterministic)
 * @returns Generated text response from Gemini
 */
export async function callGeminiApi(messages: ChatMessage[], temperature: number = 0.7): Promise<string> {
  if (!GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY is not set in environment variables');
    throw new Error('Gemini API key is not configured');
  }

  try {
    // Format messages for Gemini API
    // IMPORTANT: Gemini doesn't support the "system" role, so we need to convert system messages to user messages
    const formattedMessages = messages.map(msg => {
      if (msg.role === 'system') {
        // Convert system messages to user messages with a prefix
        // This allows us to maintain the distinction between instructions and regular user messages
        return {
          role: 'user',
          parts: [{ text: `[Instructions for AI assistant: ${msg.content}]` }]
        };
      } else {
        // Map 'assistant' role to 'model' for Gemini compatibility
        return {
          role: msg.role === 'assistant' ? 'model' : msg.role,
          parts: [{ text: msg.content }]
        };
      }
    });

    const response = await axios.post(
      `${GEMINI_API_URL}?key=${GEMINI_API_KEY}`,
      {
        contents: formattedMessages,
        generationConfig: {
          temperature: temperature,
          topP: 0.95,
          topK: 40,
          maxOutputTokens: 8192
        },
        // Safety settings to prevent harmful content
        safetySettings: [
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_HATE_SPEECH",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          }
        ]
      },
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );

    // Extract response text
    const generatedContent = response.data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!generatedContent) {
      throw new Error('No response generated from Gemini API');
    }

    return generatedContent;
  } catch (error) {
    console.error('Error calling Gemini API:', error);
    if (axios.isAxiosError(error) && error.response) {
      console.error('API response:', error.response.data);
      throw new Error(`Gemini API error: ${error.response.status} - ${JSON.stringify(error.response.data)}`);
    }
    throw error;
  }
}

/**
 * Analyze conversation to determine which patent section is being discussed
 */
export function analyzePatentConversation(messages: ChatMessage[]): { 
  completed: string[], 
  currentSection: string | null,
  progress: number 
} {
  // Default to no sections completed
  const result = {
    completed: [] as string[],
    currentSection: null as string | null,
    progress: 0
  };

  if (!messages || messages.length === 0) {
    return result;
  }
  
  // Only analyze the last 10 messages for performance
  const lastMessages = messages.slice(-10);
  
  // Convert messages to a single string for analysis
  const conversationText = lastMessages
    .filter(m => m.role !== 'system')
    .map(m => m.content)
    .join(' ');
  
  const loweredText = conversationText.toLowerCase();
  
  // Optimization: create a map of keywords to sections for faster lookup
  const sectionKeywords = PATENT_SECTIONS.reduce((acc, section) => {
    // Add both id and name as keywords
    acc[section.id.toLowerCase()] = section.id;
    acc[section.name.toLowerCase()] = section.id;
    return acc;
  }, {} as Record<string, string>);
  
  // Track sections mentioned in the recent conversation
  const mentionedSections = new Set<string>();
  const mentionCounts: Record<string, number> = {};
  
  // Simple analysis of the text
  for (const keyword of Object.keys(sectionKeywords)) {
    if (loweredText.includes(keyword)) {
      const sectionId = sectionKeywords[keyword];
      mentionedSections.add(sectionId);
      
      // Count mentions for completion detection
      const count = (loweredText.match(new RegExp(keyword, 'g')) || []).length;
      mentionCounts[sectionId] = (mentionCounts[sectionId] || 0) + count;
    }
  }
  
  // Check for completion markers
  PATENT_SECTIONS.forEach(section => {
    const completionMarkers = [
      `completed ${section.id}`,
      `${section.id} section is complete`,
      `finished ${section.id}`,
      `done with ${section.id}`,
      `move to next section`,
      `let's move on`
    ];
    
    const hasCompletionMarker = completionMarkers.some(marker => 
      loweredText.includes(marker.toLowerCase())
    );
    
    // Consider a section completed if:
    // 1. It's mentioned 3+ times OR
    // 2. Has an explicit completion marker OR
    // 3. Recent messages from assistant suggest completion
    if (mentionedSections.has(section.id) && (
        mentionCounts[section.id] >= 3 || 
        hasCompletionMarker ||
        lastMessages.slice(-2).some(m => 
          m.role === 'assistant' && 
          m.content.toLowerCase().includes(`next section`) &&
          mentionedSections.has(section.id)
        )
      )) {
      result.completed.push(section.id);
    }
  });
  
  // Determine current section - prefer most recently mentioned
  // This is a more reliable approach with gemini-2.0-flash
  for (let i = lastMessages.length - 1; i >= 0; i--) {
    const msg = lastMessages[i];
    if (msg.role === 'assistant') {
      const content = msg.content.toLowerCase();
      
      for (const section of PATENT_SECTIONS) {
        if (
          (content.includes(section.id.toLowerCase()) || content.includes(section.name.toLowerCase())) &&
          !result.completed.includes(section.id)
        ) {
          result.currentSection = section.id;
          break;
        }
      }
      
      if (result.currentSection) break;
    }
  }
  
  // If no section is identified as current, set it to the first non-completed section
  if (!result.currentSection) {
    for (const section of PATENT_SECTIONS) {
      if (!result.completed.includes(section.id)) {
        result.currentSection = section.id;
        break;
      }
    }
  }
  
  // Calculate progress
  result.progress = (result.completed.length / PATENT_SECTIONS.length) * 100;
  
  return result;
}

/**
 * Get the next patent section to work on
 */
export function getNextPatentSection(completed: string[]): string | null {
  for (const section of PATENT_SECTIONS) {
    if (!completed.includes(section.id)) {
      return section.id;
    }
  }
  return null;
}

/**
 * Get section by ID
 */
export function getSectionById(sectionId: string): PatentSection | undefined {
  return PATENT_SECTIONS.find(s => s.id === sectionId);
}

/**
 * Generate a prompt for the current patent section
 */
export function generateSectionPrompt(section: PatentSection, conversationContext: string): string {
  // Prepare base prompt based on section
  let prompt = `Now, let's work on the ${section.name} section of your patent application. `;
  
  prompt += `${section.description}. `;
  
  // Add requirements
  if (section.requirements && section.requirements.length > 0) {
    prompt += "Remember these requirements: ";
    section.requirements.forEach((req, i) => {
      prompt += `${i+1}) ${req}. `;
    });
  }
  
  // Add notes
  if (section.notes && section.notes.length > 0) {
    prompt += "Important notes: ";
    section.notes.forEach((note, i) => {
      prompt += `${i+1}) ${note}. `;
    });
  }
  
  // Add examples if available
  if (section.examples && section.examples.length > 0) {
    prompt += "Here's an example: " + section.examples[0];
  }
  
  // Add a question to prompt the user
  prompt += `\n\nWhat details would you like to include in the ${section.name} section of your patent?`;
  
  return prompt;
}

/**
 * Generate a patent-specific response for a section based on conversation history
 * - Tailors the prompt to the specific patent section (title, background, etc.)
 * - Provides section-specific guidance to the AI
 * - Uses Gemini Flash model with optimized parameters
 * - Includes comprehensive error handling with fallbacks
 */
export async function generatePatentResponse(
  messages: ChatMessage[], 
  currentSection: string,
  completedSections: string[] = [],
  finalizedSections: string[] = []
): Promise<string> {
  const section = getSectionById(currentSection);
  
  if (!section) {
    return "I'm not sure which section we're working on. Let's start with the Title section. What's the title of your invention?";
  }
  
  // Extract summaries of finalized sections to provide context
  const finalizedSectionSummaries = extractFinalizedSectionSummaries(messages, finalizedSections);
  
  // Get the last few relevant messages to provide as context
  // Include more messages for better context
  const relevantMessages = messages
    .filter(m => m.role !== 'system')
    .slice(-5); // Increased from 3 to 5 for better context
  
  // Build context about completed and finalized sections
  let completedSectionsContext = '';
  
  // Only add this context if there are completed/finalized sections relevant to this one
  const relatedSections = getRelatedSections(currentSection);
  const relevantFinalized = finalizedSections.filter(id => 
    relatedSections.includes(id)
  );
  
  if (relevantFinalized.length > 0) {
    completedSectionsContext = `\nRelevant finalized sections: ${
      relevantFinalized.map(id => {
        const s = getSectionById(id);
        return s ? s.name : id;
      }).join(', ')
    }.`;
    
    // Add summaries of finalized sections that are relevant to this section
    const relevantSummaries = relevantFinalized.map(id => finalizedSectionSummaries[id]).filter(Boolean);
    if (relevantSummaries.length > 0) {
      completedSectionsContext += `\n\nSummaries of relevant finalized sections:\n${relevantSummaries.join('\n')}`;
    }
  }
  
  // Find the position of the current section in the overall patent flow
  const patentFlow = ['title', 'field', 'background', 'objects', 'summary', 'drawings', 'description', 'claims', 'abstract'];
  const currentSectionIndex = patentFlow.indexOf(currentSection);
  const previousSections = patentFlow.slice(0, currentSectionIndex);
  
  // Provide context about overall patent flow
  let patentFlowContext = '';
  if (currentSectionIndex > 0) {
    patentFlowContext = `\nThis is section ${currentSectionIndex + 1} of ${patentFlow.length} in the patent application.`;
    if (finalizedSections.some(id => previousSections.includes(id))) {
      patentFlowContext += ` You have already finalized some previous sections, so make sure this section builds on that work.`;
    }
  }
  
  // Create instructions for the AI as a user message instead of system message
  // This works better with gemini-2.0-flash which doesn't support system messages
  const instructionMessage: ChatMessage = {
    role: 'user',
    content: `[Instructions for AI assistant: You are a patent drafting assistant helping write a ${section.name} section.
    
    Section info:
    - Description: ${section.description}
    ${section.requirements ? `- Requirements: ${section.requirements.join('; ')}` : ''}
    ${section.notes ? `- Notes: ${section.notes.join('; ')}` : ''}
    ${completedSectionsContext}
    ${patentFlowContext}
    
    Guide the user through this section, ask for specific details, and suggest improvements.
    Remember the user may want to iterate on this section multiple times before finalizing it.
    Maintain continuity with previously finalized sections.
    When sufficient information is collected, suggest the section is ready to finalize, but let the user decide when to finalize it.
    The user will explicitly type "finalize [section name] section" when they want to lock it in.]
    
    Now, please respond to my latest message about the ${section.name} section of my patent application.`
  };
  
  // Add our instruction message at the beginning, then user messages
  const promptMessages = [instructionMessage, ...relevantMessages];
  
  // Add our instruction message and call the API
  try {
    // Lower temperature for more factual responses with gemini-2.0-flash
    const response = await callGeminiApi(promptMessages, 0.5);
    return response;
  } catch (error) {
    console.error('Error generating patent response:', error);
    return `I apologize for the technical difficulty in helping you with the ${section.name} section. Please describe what you'd like to include in this section, and I'll guide you through the requirements.`;
  }
}

/**
 * Extract summaries of finalized sections from the conversation history
 * to provide context for subsequent sections
 */
function extractFinalizedSectionSummaries(
  messages: ChatMessage[], 
  finalizedSections: string[]
): Record<string, string> {
  const summaries: Record<string, string> = {};
  
  if (finalizedSections.length === 0) {
    return summaries;
  }
  
  // For each finalized section, extract content from messages
  finalizedSections.forEach(sectionId => {
    const section = getSectionById(sectionId);
    if (!section) return;
    
    // Find finalization message for this section
    const finalizationIndex = messages.findIndex(msg => 
      msg.role === 'user' && 
      msg.content.toLowerCase().includes('finalize') && 
      (
        msg.content.toLowerCase().includes(sectionId) ||
        msg.content.toLowerCase().includes(section.name.toLowerCase())
      )
    );
    
    if (finalizationIndex > 0) {
      // Get the assistant message right before the finalization
      const assistantMessageIndex = finalizationIndex - 1;
      if (assistantMessageIndex >= 0 && messages[assistantMessageIndex].role === 'assistant') {
        const content = messages[assistantMessageIndex].content;
        
        // Create a brief summary (first 100-150 chars)
        const summary = content
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/^I'll help you create .*/g, '')
          .replace(/^Let's continue .*/g, '')
          .replace(/^Now, let's work on .*/g, '')
          .replace(/^Let me guide you .*/g, '')
          .trim()
          .split('.')[0] + '.'; // First sentence
        
        summaries[sectionId] = `${section.name}: ${summary}`;
      }
    }
  });
  
  return summaries;
}

/**
 * Get a list of section IDs that are related to the current section
 * This helps provide relevant context from other sections
 */
function getRelatedSections(sectionId: string): string[] {
  // Define related sections based on common dependencies
  const relatedSectionsMap: Record<string, string[]> = {
    'title': [],
    'field': ['title'],
    'background': ['field'],
    'objects': ['background', 'field'],
    'summary': ['title', 'objects', 'background'],
    'drawings': ['summary'],
    'description': ['drawings', 'summary', 'objects'],
    'claims': ['summary', 'description', 'objects'],
    'abstract': ['title', 'summary', 'claims']
  };
  
  return relatedSectionsMap[sectionId] || [];
} 