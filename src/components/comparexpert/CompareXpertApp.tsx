import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, FileText, Download, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { compareXpertConfig } from "@/config/comparexpert.config";

interface ComparisonResult {
  status: string;
  comparison_id: string;
  total_time: string;
  original_file: string;
  revised_file: string;
  html_report_url: string;
  html_download_url: string;
  summary: {
    total_changes: number;
    additions: number;
    deletions: number;
    modifications: number;
  };
  metadata_comparison: {
    original: any;
    revised: any;
  };
}

export const CompareXpertApp = () => {
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [revisedFile, setRevisedFile] = useState<File | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const handleFileChange = (type: 'original' | 'revised', file: File | null) => {
    if (file && !/\.(docx?|doc)$/i.exec(file.name)) {
      toast({
        title: "Invalid File",
        description: "Please upload a .doc or .docx file",
        variant: "destructive",
      });
      return;
    }
    
    if (type === 'original') {
      setOriginalFile(file);
    } else {
      setRevisedFile(file);
    }
    setError(null);
    setResult(null);
  };

  const handleCompare = async () => {
    if (!originalFile || !revisedFile) {
      toast({
        title: "Missing Files",
        description: "Please upload both original and revised manuscripts",
        variant: "destructive",
      });
      return;
    }

    setIsComparing(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('original_file', originalFile);
      formData.append('revised_file', revisedFile);

      const apiUrl = `${compareXpertConfig.apiBaseUrl}${compareXpertConfig.endpoints.compare}`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Comparison failed');
      }

      const data: ComparisonResult = await response.json();
      setResult(data);
      
      toast({
        title: "Comparison Complete",
        description: `Found ${data.summary.total_changes} changes in ${data.total_time}`,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to compare manuscripts';
      setError(errorMessage);
      toast({
        title: "Comparison Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsComparing(false);
    }
  };

  const handleDownload = async () => {
    if (!result) return;

    try {
      const downloadUrl = `${compareXpertConfig.apiBaseUrl}${result.html_download_url}`;
      const response = await fetch(downloadUrl);
      
      if (!response.ok) {
        throw new Error('Failed to download report');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `comparison_report_${result.comparison_id}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      toast({
        title: "Download Started",
        description: "Your comparison report is being downloaded",
      });
    } catch (downloadError) {
      // Download failed, show error to user
      console.error('Download error:', downloadError);
      toast({
        title: "Download Failed",
        description: "Failed to download the comparison report",
        variant: "destructive",
      });
    }
  };

  const handleReset = () => {
    setOriginalFile(null);
    setRevisedFile(null);
    setResult(null);
    setError(null);
  };

  return (
    <div className="container mx-auto p-6 space-y-6 max-w-5xl">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold mb-2">CompareXpert</h1>
        <p className="text-muted-foreground">Compare manuscript versions and track changes</p>
      </div>

      {/* Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle>Upload Manuscripts</CardTitle>
          <CardDescription>Upload both original and revised versions to compare</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Original File Upload */}
            <div className="space-y-2">
              <label htmlFor="original-file" className="text-sm font-medium">Original Manuscript</label>
              <div className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary transition-colors">
                <input
                  type="file"
                  accept=".doc,.docx"
                  onChange={(e) => handleFileChange('original', e.target.files?.[0] || null)}
                  className="hidden"
                  id="original-file"
                  disabled={isComparing}
                />
                <label htmlFor="original-file" className="cursor-pointer block">
                  {originalFile ? (
                    <div className="space-y-2">
                      <FileText className="w-12 h-12 mx-auto text-green-600" />
                      <p className="text-sm font-medium">{originalFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(originalFile.size / 1024).toFixed(2)} KB
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Upload className="w-12 h-12 mx-auto text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">Click to upload original file</p>
                      <p className="text-xs text-muted-foreground">.doc or .docx</p>
                    </div>
                  )}
                </label>
              </div>
            </div>

            {/* Revised File Upload */}
            <div className="space-y-2">
              <label htmlFor="revised-file" className="text-sm font-medium">Revised Manuscript</label>
              <div className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary transition-colors">
                <input
                  type="file"
                  accept=".doc,.docx"
                  onChange={(e) => handleFileChange('revised', e.target.files?.[0] || null)}
                  className="hidden"
                  id="revised-file"
                  disabled={isComparing}
                />
                <label htmlFor="revised-file" className="cursor-pointer block">
                  {revisedFile ? (
                    <div className="space-y-2">
                      <FileText className="w-12 h-12 mx-auto text-blue-600" />
                      <p className="text-sm font-medium">{revisedFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(revisedFile.size / 1024).toFixed(2)} KB
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Upload className="w-12 h-12 mx-auto text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">Click to upload revised file</p>
                      <p className="text-xs text-muted-foreground">.doc or .docx</p>
                    </div>
                  )}
                </label>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 justify-center">
            <Button
              onClick={handleCompare}
              disabled={!originalFile || !revisedFile || isComparing}
              size="lg"
              className="min-w-[200px]"
            >
              {isComparing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Comparing...
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 mr-2" />
                  Compare Manuscripts
                </>
              )}
            </Button>
            
            {(originalFile || revisedFile) && !isComparing && (
              <Button onClick={handleReset} variant="outline" size="lg">
                Reset
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Results Section */}
      {result && (
        <Card className="border-green-200 bg-green-50/50">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-6 h-6 text-green-600" />
              <CardTitle>Comparison Complete</CardTitle>
            </div>
            <CardDescription>
              Processing time: {result.total_time}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Download Button */}
            <div className="flex justify-center">
              <Button onClick={handleDownload} size="lg" variant="default">
                <Download className="w-4 h-4 mr-2" />
                Download Detailed Report
              </Button>
            </div>

            {/* File Info */}
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <p className="font-medium">Original File:</p>
                <p className="text-muted-foreground">{result.original_file}</p>
              </div>
              <div className="space-y-1">
                <p className="font-medium">Revised File:</p>
                <p className="text-muted-foreground">{result.revised_file}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
