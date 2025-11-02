import { useState, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Upload, FileSpreadsheet, TrendingUp, Brain, Sparkles, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const HomePage = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.csv')) {
        toast.error("Please select a CSV file");
        return;
      }
      setFile(selectedFile);
      toast.success(`File "${selectedFile.name}" selected`);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      if (!droppedFile.name.endsWith('.csv')) {
        toast.error("Please drop a CSV file");
        return;
      }
      setFile(droppedFile);
      toast.success(`File "${droppedFile.name}" selected`);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error("Please select a file first");
      return;
    }

    setUploading(true);
    setProgress(10);

    try {
      const formData = new FormData();
      formData.append('file', file);

      setProgress(30);
      
      const response = await axios.post(`${API}/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          const uploadProgress = Math.round((progressEvent.loaded * 50) / progressEvent.total);
          setProgress(30 + uploadProgress);
        }
      });

      setProgress(100);
      toast.success("Analysis complete!");
      
      setTimeout(() => {
        navigate(`/analysis/${response.data.id}`);
      }, 500);
    } catch (error) {
      console.error("Upload error:", error);
      toast.error(error.response?.data?.detail || "Upload failed. Please try again.");
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen" data-testid="home-page">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 via-transparent to-green-50/50" />
        
        <div className="container mx-auto px-4 py-16 relative">
          <div className="max-w-4xl mx-auto text-center mb-12 fade-in">
            <div className="inline-flex items-center gap-2 bg-white/80 backdrop-blur-sm px-4 py-2 rounded-full mb-6 border border-blue-200 shadow-sm">
              <Sparkles className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-medium text-blue-600">AI-Powered Analytics</span>
            </div>
            
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 via-blue-500 to-green-600" data-testid="main-heading">
              Intelligent Predictive Analytics
            </h1>
            
            <p className="text-lg sm:text-xl text-slate-600 mb-8 max-w-2xl mx-auto">
              Upload your CSV data and let AI uncover hidden insights, generate predictions, and provide actionable recommendations
            </p>
          </div>

          {/* Upload Section */}
          <Card className="max-w-2xl mx-auto p-8 bg-white/80 backdrop-blur-sm border-2 border-blue-100 shadow-xl" data-testid="upload-card">
            <div
              className={`border-3 border-dashed rounded-2xl p-12 text-center transition-all ${
                file ? 'border-green-400 bg-green-50/50' : 'border-blue-300 bg-blue-50/30 hover:border-blue-400 hover:bg-blue-50/50'
              }`}
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              data-testid="drop-zone"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
                data-testid="file-input"
              />
              
              {!file ? (
                <div className="space-y-4">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg">
                    <Upload className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-slate-800 mb-2">Upload Your CSV File</h3>
                    <p className="text-slate-600 mb-4">Drag and drop or click to browse</p>
                  </div>
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white px-8 py-3 text-base font-medium rounded-full shadow-lg"
                    data-testid="select-file-button"
                  >
                    Select File
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-green-500 to-green-600 text-white shadow-lg">
                    <FileSpreadsheet className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-slate-800 mb-1">{file.name}</h3>
                    <p className="text-sm text-slate-600">{(file.size / 1024).toFixed(2)} KB</p>
                  </div>
                  <div className="flex gap-3 justify-center">
                    <Button
                      onClick={() => {
                        setFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      variant="outline"
                      className="border-2 border-slate-300 hover:border-slate-400 rounded-full px-6"
                      data-testid="change-file-button"
                    >
                      Change File
                    </Button>
                    <Button
                      onClick={handleUpload}
                      disabled={uploading}
                      className="bg-gradient-to-r from-green-600 to-green-500 hover:from-green-700 hover:to-green-600 text-white px-8 rounded-full font-medium shadow-lg"
                      data-testid="analyze-button"
                    >
                      {uploading ? (
                        <span className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Analyzing...
                        </span>
                      ) : (
                        <span className="flex items-center gap-2">
                          Analyze Data
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {uploading && (
              <div className="mt-6 space-y-2" data-testid="progress-section">
                <Progress value={progress} className="h-2" />
                <p className="text-sm text-center text-slate-600">
                  {progress < 40 ? 'Uploading file...' :
                   progress < 60 ? 'Analyzing data...' :
                   progress < 80 ? 'Training models...' :
                   'Generating insights...'}
                </p>
              </div>
            )}
          </Card>

          {/* Features */}
          <div className="max-w-5xl mx-auto mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="p-6 bg-white/60 backdrop-blur-sm border-blue-100 shadow-md hover:shadow-lg transition-all" data-testid="feature-eda">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center mb-4 shadow-md">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-slate-800">Exploratory Analysis</h3>
              <p className="text-sm text-slate-600">
                Automatic detection of patterns, correlations, and outliers in your data
              </p>
            </Card>

            <Card className="p-6 bg-white/60 backdrop-blur-sm border-green-100 shadow-md hover:shadow-lg transition-all" data-testid="feature-ml">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center mb-4 shadow-md">
                <Brain className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-slate-800">ML Predictions</h3>
              <p className="text-sm text-slate-600">
                Smart model selection and training for classification, regression, or clustering
              </p>
            </Card>

            <Card className="p-6 bg-white/60 backdrop-blur-sm border-purple-100 shadow-md hover:shadow-lg transition-all" data-testid="feature-insights">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center mb-4 shadow-md">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-slate-800">AI Insights</h3>
              <p className="text-sm text-slate-600">
                Natural language explanations and actionable recommendations powered by GPT-5
              </p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;