import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { ArrowLeft, Download, TrendingUp, Brain, Lightbulb, BarChart3, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AnalysisPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalysis();
  }, [id]);

  const fetchAnalysis = async () => {
    try {
      const response = await axios.get(`${API}/analysis/${id}`);
      setAnalysis(response.data);
    } catch (error) {
      console.error("Fetch error:", error);
      toast.error("Failed to load analysis");
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = () => {
    if (!analysis) return;
    
    const reportText = `
INTELLIGENT PREDICTIVE ANALYTICS REPORT
========================================

File: ${analysis.filename}
Date: ${new Date(analysis.timestamp).toLocaleString()}

DATA SUMMARY
------------
Columns: ${Object.keys(analysis.data_types).length}
Data Types: ${JSON.stringify(analysis.data_types, null, 2)}

Missing Values: ${Object.keys(analysis.missing_values).length > 0 ? JSON.stringify(analysis.missing_values, null, 2) : 'None'}

SUMMARY STATISTICS
------------------
${JSON.stringify(analysis.summary_stats, null, 2)}

${analysis.correlations ? `CORRELATIONS\n-------------\n${JSON.stringify(analysis.correlations, null, 2)}\n` : ''}

${analysis.ml_results ? `ML MODEL RESULTS\n----------------\nTask: ${analysis.ml_results.task}\nModel: ${analysis.ml_results.model}\n${analysis.ml_results.interpretation}\n` : ''}

KEY INSIGHTS
------------
${analysis.insights}

RECOMMENDATIONS
---------------
${analysis.recommendations.map((rec, idx) => `${idx + 1}. ${rec}`).join('\n')}

    `.trim();

    const blob = new Blob([reportText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analysis-report-${analysis.filename}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Report downloaded");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" data-testid="loading-state">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto" />
          <p className="text-lg text-slate-600">Loading analysis...</p>
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="min-h-screen flex items-center justify-center" data-testid="error-state">
        <Card className="p-8 max-w-md">
          <p className="text-center text-slate-600 mb-4">Analysis not found</p>
          <Button onClick={() => navigate('/')} className="w-full" data-testid="back-home-button">
            Go Back Home
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-12" data-testid="analysis-page">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 via-blue-500 to-green-600 text-white py-8">
        <div className="container mx-auto px-4">
          <Button
            variant="ghost"
            onClick={() => navigate('/')}
            className="text-white hover:bg-white/20 mb-4 rounded-full"
            data-testid="back-button"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold mb-2" data-testid="analysis-title">{analysis.filename}</h1>
              <div className="flex items-center gap-2 text-blue-100">
                <Calendar className="w-4 h-4" />
                <span className="text-sm">{new Date(analysis.timestamp).toLocaleString()}</span>
              </div>
            </div>
            <Button
              onClick={downloadReport}
              className="bg-white text-blue-600 hover:bg-blue-50 shadow-lg rounded-full px-6"
              data-testid="download-report-button"
            >
              <Download className="w-4 h-4 mr-2" />
              Download Report
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 mt-8">
        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200" data-testid="stat-columns">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-blue-600 font-medium">Total Columns</p>
                  <p className="text-3xl font-bold text-blue-700">{Object.keys(analysis.data_types).length}</p>
                </div>
                <BarChart3 className="w-12 h-12 text-blue-500 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200" data-testid="stat-numeric">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-600 font-medium">Numeric Columns</p>
                  <p className="text-3xl font-bold text-green-700">{Object.keys(analysis.summary_stats).length}</p>
                </div>
                <TrendingUp className="w-12 h-12 text-green-500 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200" data-testid="stat-ml">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-purple-600 font-medium">ML Model</p>
                  <p className="text-lg font-bold text-purple-700">
                    {analysis.ml_results ? analysis.ml_results.model : 'N/A'}
                  </p>
                </div>
                <Brain className="w-12 h-12 text-purple-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Tabs */}
        <Tabs defaultValue="summary" className="space-y-6" data-testid="main-tabs">
          <TabsList className="grid w-full grid-cols-4 bg-white shadow-md rounded-full p-1 border-2 border-slate-200">
            <TabsTrigger value="summary" className="rounded-full" data-testid="tab-summary">Summary</TabsTrigger>
            <TabsTrigger value="visualizations" className="rounded-full" data-testid="tab-visualizations">Visualizations</TabsTrigger>
            <TabsTrigger value="predictions" className="rounded-full" data-testid="tab-predictions">Predictions</TabsTrigger>
            <TabsTrigger value="insights" className="rounded-full" data-testid="tab-insights">Insights</TabsTrigger>
          </TabsList>

          {/* Summary Tab */}
          <TabsContent value="summary" className="space-y-6" data-testid="summary-content">
            {/* Data Types */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                  Data Types
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {Object.entries(analysis.data_types).map(([col, type]) => (
                    <div key={col} className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <p className="font-medium text-sm text-slate-800 truncate" title={col}>{col}</p>
                      <Badge variant="secondary" className="mt-1 text-xs">{type}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Summary Statistics */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-green-600" />
                  Summary Statistics
                </CardTitle>
              </CardHeader>
              <CardContent>
                {Object.keys(analysis.summary_stats).length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-100 border-b-2 border-slate-200">
                        <tr>
                          <th className="text-left p-3 font-semibold text-slate-700">Column</th>
                          <th className="text-right p-3 font-semibold text-slate-700">Mean</th>
                          <th className="text-right p-3 font-semibold text-slate-700">Median</th>
                          <th className="text-right p-3 font-semibold text-slate-700">Min</th>
                          <th className="text-right p-3 font-semibold text-slate-700">Max</th>
                          <th className="text-right p-3 font-semibold text-slate-700">Std Dev</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(analysis.summary_stats).map(([col, stats]) => (
                          <tr key={col} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-3 font-medium text-slate-700">{col}</td>
                            <td className="p-3 text-right text-slate-600">{stats.mean ?? 'N/A'}</td>
                            <td className="p-3 text-right text-slate-600">{stats.median ?? 'N/A'}</td>
                            <td className="p-3 text-right text-slate-600">{stats.min ?? 'N/A'}</td>
                            <td className="p-3 text-right text-slate-600">{stats.max ?? 'N/A'}</td>
                            <td className="p-3 text-right text-slate-600">{stats.std ?? 'N/A'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-slate-500 text-center py-4">No numeric columns found</p>
                )}
              </CardContent>
            </Card>

            {/* Missing Values */}
            {Object.keys(analysis.missing_values).length > 0 && (
              <Card className="border-orange-200 bg-orange-50/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-orange-700">
                    Missing Values Detected
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    {Object.entries(analysis.missing_values).map(([col, count]) => (
                      <div key={col} className="p-3 bg-white rounded-lg border border-orange-200">
                        <p className="font-medium text-sm text-slate-800 truncate" title={col}>{col}</p>
                        <p className="text-orange-600 font-semibold mt-1">{count} missing</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Correlations */}
            {analysis.correlations && Object.keys(analysis.correlations).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-purple-600" />
                    Strong Correlations (|r| &gt; 0.5)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {Object.entries(analysis.correlations).map(([col, corrs]) => (
                      Object.keys(corrs).length > 0 && (
                        <div key={col} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                          <p className="font-semibold text-slate-800 mb-2">{col}</p>
                          <div className="flex flex-wrap gap-2">
                            {Object.entries(corrs).map(([otherCol, value]) => (
                              <Badge
                                key={otherCol}
                                className={value > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}
                              >
                                {otherCol}: {value}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Visualizations Tab */}
          <TabsContent value="visualizations" className="space-y-6" data-testid="visualizations-content">
            {analysis.visualizations && analysis.visualizations.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {analysis.visualizations.map((viz, idx) => (
                  <Card key={idx} className="overflow-hidden">
                    <CardHeader>
                      <CardTitle className="text-lg">{viz.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <img
                        src={viz.image}
                        alt={viz.title}
                        className="w-full rounded-lg border border-slate-200"
                        data-testid={`visualization-${idx}`}
                      />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <p className="text-slate-500">No visualizations available</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Predictions Tab */}
          <TabsContent value="predictions" className="space-y-6" data-testid="predictions-content">
            {analysis.ml_results ? (
              <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-purple-700">
                    <Brain className="w-6 h-6" />
                    Machine Learning Results
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-white rounded-lg border border-purple-200">
                      <p className="text-sm text-slate-600 mb-1">Task Type</p>
                      <p className="text-xl font-bold text-purple-700 capitalize">{analysis.ml_results.task}</p>
                    </div>
                    <div className="p-4 bg-white rounded-lg border border-purple-200">
                      <p className="text-sm text-slate-600 mb-1">Model</p>
                      <p className="text-xl font-bold text-purple-700">{analysis.ml_results.model}</p>
                    </div>
                  </div>

                  {analysis.ml_results.target && (
                    <div className="p-4 bg-white rounded-lg border border-purple-200">
                      <p className="text-sm text-slate-600 mb-1">Target Variable</p>
                      <p className="text-lg font-semibold text-slate-800">{analysis.ml_results.target}</p>
                    </div>
                  )}

                  {(analysis.ml_results.accuracy || analysis.ml_results.r2_score || analysis.ml_results.silhouette_score) && (
                    <div className="p-4 bg-white rounded-lg border border-purple-200">
                      <p className="text-sm text-slate-600 mb-2">Performance Metric</p>
                      <div className="flex items-baseline gap-2">
                        <p className="text-3xl font-bold text-purple-700">
                          {analysis.ml_results.accuracy
                            ? (analysis.ml_results.accuracy * 100).toFixed(1) + '%'
                            : analysis.ml_results.r2_score
                            ? (analysis.ml_results.r2_score * 100).toFixed(1) + '%'
                            : analysis.ml_results.silhouette_score.toFixed(3)}
                        </p>
                        <p className="text-sm text-slate-600">
                          {analysis.ml_results.accuracy
                            ? 'Accuracy'
                            : analysis.ml_results.r2_score
                            ? 'R² Score'
                            : 'Silhouette Score'}
                        </p>
                      </div>
                    </div>
                  )}

                  {analysis.ml_results.top_features && (
                    <div className="p-4 bg-white rounded-lg border border-purple-200">
                      <p className="text-sm text-slate-600 mb-2">Top Features</p>
                      <div className="space-y-1">
                        {analysis.ml_results.top_features.map((feature, idx) => (
                          <Badge key={idx} variant="outline" className="mr-2">
                            {feature}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  <Separator />

                  <div className="p-4 bg-purple-100 rounded-lg">
                    <p className="text-sm font-medium text-purple-700 mb-1">Interpretation</p>
                    <p className="text-slate-700">{analysis.ml_results.interpretation}</p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Brain className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500">No ML predictions available</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Insights Tab */}
          <TabsContent value="insights" className="space-y-6" data-testid="insights-content">
            <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-amber-700">
                  <Lightbulb className="w-6 h-6" />
                  AI-Generated Insights
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-slate-700 leading-relaxed text-base">{analysis.insights}</p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-green-700">
                  Actionable Recommendations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysis.recommendations.map((rec, idx) => (
                    <div
                      key={idx}
                      className="flex gap-3 p-4 bg-white rounded-lg border border-green-200 hover:shadow-md transition-all"
                      data-testid={`recommendation-${idx}`}
                    >
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-semibold">
                        {idx + 1}
                      </div>
                      <p className="text-slate-700 flex-1">{rec}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AnalysisPage;