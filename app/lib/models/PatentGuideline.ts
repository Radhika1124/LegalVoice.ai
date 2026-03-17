/**
 * Interface for patent guidelines
 */

export interface PatentGuideline {
  _id?: string;
  section: string;  // e.g., 'title', 'background', 'claims'
  order: number;    // For ordering guidelines within a section
  title: string;    // Title of the guideline
  content: string;  // The guideline text
  examples?: string[]; // Optional examples
  tips?: string[];  // Optional tips
}

// Export a dummy collection of guidelines for testing
export const dummyGuidelines: PatentGuideline[] = [
  // Title section
  {
    section: 'title',
    order: 1,
    title: 'Be Concise and Descriptive',
    content: 'The title should be brief but technically accurate and descriptive.',
    examples: ['Method and Apparatus for Image Processing', 'System for Renewable Energy Generation']
  },
  {
    section: 'title',
    order: 2,
    title: 'Avoid Marketing Terms',
    content: 'Avoid using "new" or "improved" in the title.',
    tips: ['Use technical terms that are recognized in the field']
  },
  
  // Background section
  {
    section: 'background',
    order: 1,
    title: 'Prior Art Description',
    content: 'Describe the state of the prior art and the problem being solved.',
    examples: ['Existing solar panel systems suffer from efficiency loss in low-light conditions.']
  },
  {
    section: 'background',
    order: 2,
    title: 'Objective Tone',
    content: 'Avoid disparaging references to others\' inventions.',
    tips: ['Focus on technical limitations rather than criticizing']
  },
  
  // Summary section
  {
    section: 'summary',
    order: 1,
    title: 'Invention Overview',
    content: 'Summarize the invention and its advantages.',
    examples: ['The present invention provides a solution by implementing adaptive power management.']
  },
  
  // Description section
  {
    section: 'description',
    order: 1,
    title: 'Detailed Implementation',
    content: 'Provide a detailed description of how to make and use the invention.',
    tips: ['Include enough detail that someone skilled in the field could reproduce it']
  },
  
  // Claims section
  {
    section: 'claims',
    order: 1,
    title: 'Essential Elements',
    content: 'Claims should define the invention in terms of its essential elements.',
    tips: ['Start with the broadest claim, then add dependent claims with more specific limitations']
  },
  
  // Abstract section
  {
    section: 'abstract',
    order: 1,
    title: 'Concise Summary',
    content: 'The abstract should be a concise summary of the invention (150 words or less).',
    tips: ['Focus on the novel aspects of the invention']
  }
]; 