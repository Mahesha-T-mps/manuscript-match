import React, { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, FileText, Download, Loader2, CheckCircle, AlertCircle, X, Image as ImageIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Label } from '@/components/ui/label';

interface MSXpertFileUploadProps {
  onLogout?: () => void;
}

interface EvaluationResult {
  status: string;
  message: string;
  report: {
    generation_time?: string;
    time_taken?: string;
    [key: string]: any;
  };
  report_path: string;
  download_links: {
    json: string;
    html: string;
  };
}

type UploadStatus = 'idle' | 'uploading' | 'processing' | 'completed' | 'error';

export const MSXpertFileUpload: React.FC<MSXpertFileUploadProps> = ({ onLogout }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedSupplementaryFile, setSelectedSupplementaryFile] = useState<File | null>(null);
  const [useSupplementaryFile, setUseSupplementaryFile] = useState<boolean>(false);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>('idle');
  const [evaluationResult, setEvaluationResult] = useState<EvaluationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string>('');
  const { toast } = useToast();

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = [
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
        'application/msword' // .doc
      ];
      
      if (!allowedTypes.includes(file.type) && !file.name.toLowerCase().endsWith('.doc') && !file.name.toLowerCase().endsWith('.docx')) {
        toast({
          title: 'Invalid File Type',
          description: 'Please select a Word document (.doc or .docx)',
          variant: 'destructive',
        });
        return;
      }

      setSelectedFile(file);
      setError(null);
      setEvaluationResult(null);
      setUploadStatus('idle');
      setUploadProgress('');
    }
  }, [toast]);

  const handleSupplementaryFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = [
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
        'application/msword' // .doc
      ];
      
      if (!allowedTypes.includes(file.type) && !file.name.toLowerCase().endsWith('.doc') && !file.name.toLowerCase().endsWith('.docx')) {
        toast({
          title: 'Invalid File Type',
          description: 'Please select a Word document (.doc or .docx)',
          variant: 'destructive',
        });
        return;
      }

      setSelectedSupplementaryFile(file);
    }
  }, [toast]);

  const handleImageSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      const imageFiles = Array.from(files);
      
      // Validate image types
      const allowedImageTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/bmp']);
      const invalidFiles = imageFiles.filter(file => !allowedImageTypes.has(file.type));
      
      if (invalidFiles.length > 0) {
        toast({
          title: 'Invalid File Type',
          description: 'Please select only image files (JPEG, PNG, GIF, BMP)',
          variant: 'destructive',
        });
        return;
      }

      setSelectedImages(prevImages => [...prevImages, ...imageFiles]);
    }
  }, [toast]);

  const handleRemoveImage = useCallback((index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
  }, []);

  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) {
      // Create a proper ChangeEvent-like object
      const fileInput = document.getElementById('file-input') as HTMLInputElement;
      if (fileInput) {
        // Create a new FileList-like object
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        fileInput.files = dataTransfer.files;
        
        // Create a proper change event
        const changeEvent = new Event('change', { bubbles: true });
        Object.defineProperty(changeEvent, 'target', {
          writable: false,
          value: fileInput
        });
        
        handleFileSelect(changeEvent as unknown as React.ChangeEvent<HTMLInputElement>);
      }
    }
  }, [handleFileSelect]);

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploadStatus('uploading');
    setError(null);
    setUploadProgress('Preparing document...');

    try {
      const formData = new FormData();
      formData.append('document', selectedFile);
      formData.append('use_api_spell_check', 'false');
      
      // Append supplementary file if selected
      formData.append('use_supplement_file', useSupplementaryFile.toString());
      if (useSupplementaryFile && selectedSupplementaryFile) {
        formData.append('uploaded_supplementary_file', selectedSupplementaryFile);
      }
      
      // Append images if any
      if (selectedImages.length > 0) {
        selectedImages.forEach((image) => {
          formData.append('images', image);
        });
      }

      // Increase timeout to 15 minutes for large documents
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 900000); // 15 minute timeout

      setUploadProgress('Uploading document...');

      const response = await fetch('http://192.168.2.187:8001/evaluate_msxpert', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
        headers: {
          // Don't set Content-Type, let browser set it with boundary for FormData
        }
      });

      setUploadProgress('Processing document...');

      if (!response.ok) {
        clearTimeout(timeoutId);
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        
        try {
          const errorData = await response.json();
          errorMessage = errorData.detail || errorMessage;
        } catch {
          // If response is not JSON, use the status text
        }
        
        throw new Error(errorMessage);
      }

      setUploadProgress('Finalizing results...');
      const result: EvaluationResult = await response.json();
      
      // Clear timeout after successfully receiving the response
      clearTimeout(timeoutId);
      
      setEvaluationResult(result);
      setUploadStatus('completed');
      
      toast({
        title: 'Evaluation Complete',
        description: 'Document has been successfully evaluated.',
      });

    } catch (err) {
      let errorMessage = 'Failed to evaluate document';
      
      if (err instanceof Error) {
        if (err.name === 'AbortError') {
          errorMessage = 'Request timed out after 15 minutes. The document may be too large or complex.';
        } else if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
          errorMessage = 'Cannot connect to the evaluation service. Please ensure the API server is running on port 8001.';
        } else {
          errorMessage = err.message;
        }
      }
      
      setError(errorMessage);
      setUploadStatus('error');
      
      toast({
        title: 'Evaluation Failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setUploadProgress('');
    }
  };

  const handleDownloadReport = async (format: 'json' | 'html') => {
    if (!evaluationResult?.download_links) return;

    try {
      const downloadUrl = format === 'json' 
        ? evaluationResult.download_links.json 
        : evaluationResult.download_links.html;
      
      const fullUrl = `http://192.168.2.187:8001${downloadUrl}`;
      
      const response = await fetch(fullUrl);
      
      if (!response.ok) {
        throw new Error(`Failed to download ${format.toUpperCase()} report`);
      }
      
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `msxpert_report_${selectedFile?.name?.replace(/\.[^/.]+$/, '')}_${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      toast({
        title: 'Report Downloaded',
        description: `${format.toUpperCase()} report has been downloaded successfully.`,
      });
    } catch (err) {
      toast({
        title: 'Download Failed',
        description: err instanceof Error ? err.message : 'Failed to download report',
        variant: 'destructive',
      });
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setSelectedSupplementaryFile(null);
    setUseSupplementaryFile(false);
    setSelectedImages([]);
    setEvaluationResult(null);
    setError(null);
    setUploadStatus('idle');
    setUploadProgress('');
  };

  const isUploading = uploadStatus === 'uploading' || uploadStatus === 'processing';

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-academic-light pt-16">
      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Upload Section */}
          {uploadStatus !== 'completed' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Upload className="w-5 h-5" />
                  <span>Upload Document</span>
                </CardTitle>
                <CardDescription>
                  Upload a Word document (.doc or .docx) for evaluation
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* File Drop Zone */}
                <button
                  type="button"
                  className={`w-full border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                    isUploading 
                      ? 'border-blue-300 bg-blue-50 cursor-not-allowed' 
                      : 'border-gray-300 hover:border-gray-400 cursor-pointer'
                  }`}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onClick={() => !isUploading && document.getElementById('file-input')?.click()}
                  disabled={isUploading}
                  aria-label="Click to select file or drag and drop file here"
                >
                  <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-lg font-medium text-gray-900 mb-2">
                    {selectedFile ? selectedFile.name : 'Drop your document here'}
                  </p>
                  <p className="text-sm text-gray-500">
                    {selectedFile 
                      ? `File size: ${(selectedFile.size / 1024 / 1024).toFixed(2)} MB`
                      : 'or click to browse files'
                    }
                  </p>
                  <input
                    id="file-input"
                    type="file"
                    accept=".doc,.docx"
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={isUploading}
                  />
                </button>

                {/* Supplementary File Section */}
                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="use-supplementary"
                      checked={useSupplementaryFile}
                      onChange={(e) => setUseSupplementaryFile(e.target.checked)}
                      disabled={isUploading}
                      className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                    />
                    <Label htmlFor="use-supplementary" className="text-sm font-medium cursor-pointer">
                      Include Supplementary File
                    </Label>
                  </div>

                  {useSupplementaryFile && (
                    <div className="mt-3 space-y-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => document.getElementById('supplementary-input')?.click()}
                        disabled={isUploading}
                        className="w-full"
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        {selectedSupplementaryFile ? 'Change Supplementary File' : 'Select Supplementary File'}
                      </Button>
                      <input
                        id="supplementary-input"
                        type="file"
                        accept=".doc,.docx"
                        onChange={handleSupplementaryFileSelect}
                        className="hidden"
                        disabled={isUploading}
                      />
                      
                      {selectedSupplementaryFile && (
                        <div className="bg-white rounded px-3 py-2 text-sm">
                          <p className="text-gray-700 font-medium truncate">{selectedSupplementaryFile.name}</p>
                          <p className="text-gray-500 text-xs mt-1">
                            {(selectedSupplementaryFile.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                        </div>
                      )}
                      
                      {!selectedSupplementaryFile && (
                        <p className="text-xs text-gray-500 px-1">
                          No supplementary file selected
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Image Upload Section */}
                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">
                      Images for Spell Checking (Optional)
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById('image-input')?.click()}
                      disabled={isUploading}
                    >
                      <ImageIcon className="w-4 h-4 mr-2" />
                      Add Images
                    </Button>
                    <input
                      id="image-input"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageSelect}
                      className="hidden"
                      disabled={isUploading}
                    />
                  </div>
                  
                  {selectedImages.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs text-gray-600">
                        {selectedImages.length} image(s) selected
                      </p>
                      <div className="space-y-1 max-h-32 overflow-y-auto">
                        {selectedImages.map((image, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between bg-white rounded px-3 py-2 text-sm"
                          >
                            <span className="truncate flex-1 text-gray-700">
                              {image.name} ({(image.size / 1024).toFixed(1)} KB)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(index)}
                              disabled={isUploading}
                              className="ml-2 text-gray-400 hover:text-red-500 transition-colors"
                              aria-label={`Remove ${image.name}`}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {selectedImages.length === 0 && (
                    <p className="text-xs text-gray-500">
                      No images selected. You can add images to enhance spell checking accuracy.
                    </p>
                  )}
                </div>

                {/* Progress Display */}
                {isUploading && uploadProgress && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center space-x-3">
                    <Loader2 className="w-5 h-5 text-blue-500 animate-spin flex-shrink-0" />
                    <div>
                      <h4 className="text-sm font-medium text-blue-800">Processing Document</h4>
                      <p className="text-sm text-blue-700 mt-1">{uploadProgress}</p>
                      <p className="text-xs text-blue-600 mt-1">This may take several minutes depending on document complexity...</p>
                    </div>
                  </div>
                )}

                {/* Error Display */}
                {error && uploadStatus === 'error' && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
                    <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-medium text-red-800">Evaluation Failed</h4>
                      <p className="text-sm text-red-700 mt-1">{error}</p>
                      <p className="text-xs text-red-600 mt-2">
                        Please check that the API server is running on port 8001 and try again.
                      </p>
                    </div>
                  </div>
                )}

                {/* Upload Button */}
                <div className="flex justify-center">
                  <Button
                    onClick={handleUpload}
                    disabled={!selectedFile || isUploading}
                    size="lg"
                    className="min-w-[200px]"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {uploadProgress || 'Evaluating...'}
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Evaluate Document
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Results Section */}
          {uploadStatus === 'completed' && evaluationResult && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span>Evaluation Complete</span>
                </CardTitle>
                <CardDescription>
                  Document evaluation has been completed successfully
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Success Message */}
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="text-sm text-green-800">
                    {evaluationResult.message}
                  </p>
                </div>

                {/* File Info */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-medium text-gray-900 mb-2">Evaluated File</h4>
                  <p className="text-sm text-gray-600">{selectedFile?.name}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Status: {evaluationResult.status}
                  </p>
                  {evaluationResult.report?.generation_time && (
                    <p className="text-xs text-gray-500">
                      Generated on: {evaluationResult.report.generation_time}
                    </p>
                  )}
                  {evaluationResult.report?.time_taken && (
                    <p className="text-xs text-gray-500">
                      Processing time: {evaluationResult.report.time_taken}
                    </p>
                  )}
                  <p className="text-xs text-gray-500">
                    Report path: {evaluationResult.report_path}
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-center space-x-4">
                  <Button
                    onClick={() => handleDownloadReport('html')}
                    size="lg"
                    className="min-w-[180px]"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download HTML Report
                  </Button>
                  
                  <Button
                    onClick={handleReset}
                    variant="outline"
                    size="lg"
                  >
                    Evaluate Another Document
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
};