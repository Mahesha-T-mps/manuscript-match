/**
 * CompareXpert Configuration
 * API endpoints and settings for manuscript comparison
 */

export const compareXpertConfig = {
  // API Base URL - update this based on your environment
  apiBaseUrl: import.meta.env.VITE_COMPAREXPERT_API_URL || 'http://192.168.3.135:8002',
  
  // API Endpoints
  endpoints: {
    compare: '/api/compare',
    downloadReport: (comparisonId: string) => `/api/reports/${comparisonId}/download`,
    getReport: (comparisonId: string) => `/api/reports/${comparisonId}/html`,
  },
  
  // File Upload Settings
  upload: {
    maxFileSize: 50 * 1024 * 1024, // 50MB
    acceptedFormats: ['.doc', '.docx'],
    acceptedMimeTypes: [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ],
  },
  
  // UI Settings
  ui: {
    showMetadataComparison: true,
    showProcessingTime: true,
    autoDownloadAfterComparison: false,
  }
};

export type CompareXpertConfig = typeof compareXpertConfig;
