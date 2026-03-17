import apiClient, { ApiError } from '../apiClient';
import { ApiResponse } from '../types/apiTypes';
import { handleApiError } from '../utils/errorHandler';

export interface DocumentAnalysis {
  _id: string;
  user_id: string;
  filename: string;
  document_type?: string;
  summary: string;
  key_points: string[];
  detected_entities?: Record<string, string>;
  created_at: string;
}

export interface AnalysisQuestion {
  _id: string;
  analysis_id: string;
  user_id: string;
  question: string;
  answer: string;
  created_at: string;
}

export interface AnalysisProgress {
  status: 'uploading' | 'processing' | 'complete' | 'error';
  progress: number;
  message: string;
}

// Create a global cache for document analyses
const analysisCache = new Map<string, DocumentAnalysis>();

class AnalysisService {
  private uploadProgress = new Map<string, AnalysisProgress>();
  
  /**
   * Register a progress callback for a specific upload
   */
  registerProgressCallback(
    uploadId: string, 
    callback: (progress: AnalysisProgress) => void
  ): () => void {
    // Create an interval to simulate progress updates
    const intervalId = setInterval(() => {
      const progress = this.uploadProgress.get(uploadId);
      if (progress) {
        callback(progress);
        
        // If complete or error, clear the interval
        if (progress.status === 'complete' || progress.status === 'error') {
          clearInterval(intervalId);
          this.uploadProgress.delete(uploadId);
        }
      }
    }, 100);
    
    // Return cleanup function
    return () => {
      clearInterval(intervalId);
      this.uploadProgress.delete(uploadId);
    };
  }
  
  /**
   * Update progress for a specific upload
   */
  private updateProgress(
    uploadId: string, 
    status: AnalysisProgress['status'], 
    progress: number, 
    message: string
  ): void {
    this.uploadProgress.set(uploadId, { status, progress, message });
  }
  
  /**
   * Upload and analyze a document
   */
  async uploadAndAnalyzeDocument(
    file: File,
    onProgress?: (progress: AnalysisProgress) => void
  ): Promise<ApiResponse<DocumentAnalysis>> {
    const uploadId = `upload_${Date.now()}`;
    
    try {
      // Set initial progress
      this.updateProgress(uploadId, 'uploading', 0, 'Starting upload...');
      
      // Register callback if provided
      let cleanupCallback: (() => void) | null = null;
      if (onProgress) {
        cleanupCallback = this.registerProgressCallback(uploadId, onProgress);
      }
      
      // Track upload progress
      const updateUploadProgress = (percentage: number) => {
        // Upload is 50% of the total process
        const totalProgress = Math.min(percentage / 2, 50);
        this.updateProgress(
          uploadId, 
          'uploading', 
          totalProgress, 
          `Uploading document... ${Math.round(percentage)}%`
        );
      };
      
      // Upload the file
      const response = await apiClient.uploadFile<ApiResponse<DocumentAnalysis>>(
        '/analysis/upload',
        file,
        updateUploadProgress
      );
      
      // After successful upload, update to processing state
      this.updateProgress(uploadId, 'processing', 50, 'Processing document...');
      
      // Simulate analysis progress (in real app, this would poll an endpoint)
      let progress = 50;
      const analysisInterval = setInterval(() => {
        progress += Math.random() * 5;
        if (progress >= 95) {
          clearInterval(analysisInterval);
          progress = 95;
        }
        
        this.updateProgress(
          uploadId, 
          'processing', 
          progress, 
          `Analyzing document... ${Math.round(progress - 50) * 2}%`
        );
      }, 300);
      
      // In a real app, we would poll for status here
      // For demo, just wait 2-3 seconds to simulate processing
      await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 1000));
      
      clearInterval(analysisInterval);
      
      // Mark as complete
      this.updateProgress(uploadId, 'complete', 100, 'Analysis complete');
      
      // Clean up callback if needed
      if (cleanupCallback) {
        cleanupCallback();
      }
      
      // Cache the result if successful
      if (response.status === 'success' && response.data) {
        analysisCache.set(response.data._id, response.data);
      }
      
      return response;
    } catch (error) {
      // Update progress to error state
      this.updateProgress(
        uploadId, 
        'error', 
        0, 
        error instanceof ApiError 
          ? error.message 
          : 'An error occurred during document upload'
      );
      
      // Log but don't handle here, let caller handle
      console.error('Document upload error:', error);
      throw error;
    }
  }

  /**
   * Get all user's document analyses
   */
  async getMyAnalyses(): Promise<ApiResponse<DocumentAnalysis[]>> {
    try {
      const response = await apiClient.get<ApiResponse<DocumentAnalysis[]>>('/analysis/my-analyses');
      
      // Cache each analysis
      if (response.status === 'success' && response.data) {
        response.data.forEach(analysis => {
          analysisCache.set(analysis._id, analysis);
        });
      }
      
      return response;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get a specific analysis by ID
   */
  async getAnalysis(id: string): Promise<ApiResponse<DocumentAnalysis>> {
    try {
      // Check cache first
      const cachedAnalysis = analysisCache.get(id);
      if (cachedAnalysis) {
        return {
          status: 'success',
          data: cachedAnalysis,
          message: 'Analysis retrieved from cache'
        };
      }
      
      // Fetch from API if not in cache
      const response = await apiClient.get<ApiResponse<DocumentAnalysis>>(`/analysis/${id}`);
      
      // Update cache if successful
      if (response.status === 'success' && response.data) {
        analysisCache.set(id, response.data);
      }
      
      return response;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Ask a question about a document analysis
   */
  async askQuestion(
    analysisId: string,
    question: string
  ): Promise<ApiResponse<AnalysisQuestion>> {
    try {
      return await apiClient.post<ApiResponse<AnalysisQuestion>>(`/analysis/${analysisId}/ask`, {
        question,
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get all questions for a document analysis
   */
  async getAnalysisQuestions(analysisId: string): Promise<ApiResponse<AnalysisQuestion[]>> {
    try {
      return await apiClient.get<ApiResponse<AnalysisQuestion[]>>(`/analysis/${analysisId}/questions`);
    } catch (error) {
      throw error;
    }
  }

  /**
   * Delete a document analysis
   */
  async deleteAnalysis(id: string): Promise<ApiResponse<{ message: string }>> {
    try {
      const response = await apiClient.delete<ApiResponse<{ message: string }>>(`/analysis/${id}`);
      
      // Remove from cache if deleted successfully
      if (response.status === 'success') {
        analysisCache.delete(id);
      }
      
      return response;
    } catch (error) {
      throw error;
    }
  }
  
  /**
   * Clear the analysis cache
   */
  clearCache(): void {
    analysisCache.clear();
  }
}

const analysisService = new AnalysisService();
export default analysisService; 