from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Any, Optional
import uuid
from datetime import datetime, timezone
import pandas as pd
import numpy as np
import io
import base64
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.cluster import KMeans
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.metrics import r2_score, accuracy_score, silhouette_score
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import seaborn as sns
from openai import AsyncOpenAI
import warnings
warnings.filterwarnings('ignore')

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# OpenAI client
openai_client = AsyncOpenAI(api_key=os.environ['OPENAI_API_KEY'])

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class Analysis(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    filename: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    summary_stats: Dict[str, Any]
    correlations: Optional[Dict[str, Any]] = None
    missing_values: Dict[str, Any]
    data_types: Dict[str, str]
    visualizations: List[Dict[str, str]]
    ml_results: Optional[Dict[str, Any]] = None
    insights: str
    recommendations: List[str]

class AnalysisResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str
    filename: str
    timestamp: datetime
    summary_stats: Dict[str, Any]
    correlations: Optional[Dict[str, Any]]
    missing_values: Dict[str, Any]
    data_types: Dict[str, str]
    visualizations: List[Dict[str, str]]
    ml_results: Optional[Dict[str, Any]]
    insights: str
    recommendations: List[str]

def generate_visualization(fig, title: str) -> Dict[str, str]:
    """Convert matplotlib figure to base64 string"""
    buf = io.BytesIO()
    fig.savefig(buf, format='png', dpi=80, bbox_inches='tight')
    buf.seek(0)
    img_base64 = base64.b64encode(buf.read()).decode('utf-8')
    plt.close(fig)
    return {
        "title": title,
        "image": f"data:image/png;base64,{img_base64}"
    }

def create_visualizations(df: pd.DataFrame) -> List[Dict[str, str]]:
    """Create various visualizations based on data"""
    visualizations = []
    
    # Numeric columns
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = df.select_dtypes(include=['object']).columns.tolist()
    
    # 1. Correlation heatmap for numeric data
    if len(numeric_cols) > 1:
        fig, ax = plt.subplots(figsize=(10, 8))
        sns.heatmap(df[numeric_cols].corr(), annot=True, cmap='coolwarm', center=0, ax=ax, fmt='.2f')
        ax.set_title('Correlation Heatmap', fontsize=14, fontweight='bold')
        visualizations.append(generate_visualization(fig, "Correlation Heatmap"))
    
    # 2. Distribution plots for first 4 numeric columns
    if numeric_cols:
        for col in numeric_cols[:4]:
            fig, ax = plt.subplots(figsize=(10, 6))
            df[col].hist(bins=30, ax=ax, color='#4A90E2', edgecolor='black')
            ax.set_title(f'Distribution of {col}', fontsize=12, fontweight='bold')
            ax.set_xlabel(col)
            ax.set_ylabel('Frequency')
            visualizations.append(generate_visualization(fig, f"Distribution: {col}"))
    
    # 3. Bar charts for categorical data (first 3 categorical columns)
    for col in categorical_cols[:3]:
        if df[col].nunique() <= 15:  # Only for reasonable number of categories
            fig, ax = plt.subplots(figsize=(10, 6))
            value_counts = df[col].value_counts().head(10)
            value_counts.plot(kind='bar', ax=ax, color='#50C878', edgecolor='black')
            ax.set_title(f'Distribution of {col}', fontsize=12, fontweight='bold')
            ax.set_xlabel(col)
            ax.set_ylabel('Count')
            plt.xticks(rotation=45, ha='right')
            visualizations.append(generate_visualization(fig, f"Bar Chart: {col}"))
    
    # 4. Scatter plot for first 2 numeric columns
    if len(numeric_cols) >= 2:
        fig, ax = plt.subplots(figsize=(10, 6))
        ax.scatter(df[numeric_cols[0]], df[numeric_cols[1]], alpha=0.6, color='#FF6B6B')
        ax.set_title(f'{numeric_cols[0]} vs {numeric_cols[1]}', fontsize=12, fontweight='bold')
        ax.set_xlabel(numeric_cols[0])
        ax.set_ylabel(numeric_cols[1])
        visualizations.append(generate_visualization(fig, f"Scatter: {numeric_cols[0]} vs {numeric_cols[1]}"))
    
    return visualizations

def detect_ml_task(df: pd.DataFrame) -> tuple:
    """Detect appropriate ML task and target column"""
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    
    if len(numeric_cols) < 2:
        return "clustering", None
    
    # Try to find a suitable target column (last numeric or has keywords)
    target_keywords = ['target', 'label', 'class', 'price', 'sales', 'risk', 'disease']
    
    target_col = None
    for col in df.columns:
        if any(keyword in col.lower() for keyword in target_keywords):
            target_col = col
            break
    
    if target_col is None:
        target_col = numeric_cols[-1]  # Default to last numeric column
    
    # Determine task type
    if df[target_col].dtype == 'object' or df[target_col].nunique() < 10:
        return "classification", target_col
    else:
        return "regression", target_col

def train_ml_model(df: pd.DataFrame, task: str, target_col: Optional[str]) -> Dict[str, Any]:
    """Train appropriate ML model"""
    try:
        numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
        
        if task == "clustering":
            # Clustering
            X = df[numeric_cols].fillna(df[numeric_cols].mean())
            scaler = StandardScaler()
            X_scaled = scaler.fit_transform(X)
            
            n_clusters = min(3, len(df) // 10 + 1)
            kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
            clusters = kmeans.fit_predict(X_scaled)
            
            score = silhouette_score(X_scaled, clusters)
            
            return {
                "task": "clustering",
                "model": "KMeans",
                "n_clusters": n_clusters,
                "silhouette_score": round(float(score), 3),
                "interpretation": f"Data grouped into {n_clusters} clusters with silhouette score of {score:.3f}"
            }
        
        else:
            # Supervised learning
            feature_cols = [col for col in numeric_cols if col != target_col]
            if not feature_cols:
                return None
            
            X = df[feature_cols].fillna(df[feature_cols].mean())
            y = df[target_col]
            
            # Handle missing target values
            valid_idx = ~y.isna()
            X = X[valid_idx]
            y = y[valid_idx]
            
            if len(X) < 10:
                return None
            
            X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
            
            if task == "classification":
                # Encode if string labels
                if y.dtype == 'object':
                    le = LabelEncoder()
                    y_train = le.fit_transform(y_train)
                    y_test = le.transform(y_test)
                
                model = RandomForestClassifier(n_estimators=50, random_state=42, max_depth=5)
                model.fit(X_train, y_train)
                predictions = model.predict(X_test)
                accuracy = accuracy_score(y_test, predictions)
                
                # Feature importance
                importances = dict(zip(feature_cols, model.feature_importances_))
                top_features = sorted(importances.items(), key=lambda x: x[1], reverse=True)[:3]
                
                return {
                    "task": "classification",
                    "model": "Random Forest Classifier",
                    "target": target_col,
                    "accuracy": round(float(accuracy), 3),
                    "top_features": [f"{feat}: {imp:.3f}" for feat, imp in top_features],
                    "interpretation": f"Model predicts {target_col} with {accuracy:.1%} accuracy"
                }
            
            else:  # regression
                model = RandomForestRegressor(n_estimators=50, random_state=42, max_depth=5)
                model.fit(X_train, y_train)
                predictions = model.predict(X_test)
                r2 = r2_score(y_test, predictions)
                
                # Feature importance
                importances = dict(zip(feature_cols, model.feature_importances_))
                top_features = sorted(importances.items(), key=lambda x: x[1], reverse=True)[:3]
                
                return {
                    "task": "regression",
                    "model": "Random Forest Regressor",
                    "target": target_col,
                    "r2_score": round(float(r2), 3),
                    "top_features": [f"{feat}: {imp:.3f}" for feat, imp in top_features],
                    "interpretation": f"Model explains {r2:.1%} of variance in {target_col}"
                }
    
    except Exception as e:
        logging.error(f"ML training error: {str(e)}")
        return None

async def generate_insights(df: pd.DataFrame, summary_stats: Dict, ml_results: Optional[Dict]) -> tuple:
    """Generate natural language insights using GPT-5"""
    try:
        # Prepare data summary for GPT
        data_summary = f"""
        Dataset Analysis:
        - Rows: {len(df)}
        - Columns: {len(df.columns)}
        - Column Names: {', '.join(df.columns.tolist())}
        - Data Types: {df.dtypes.to_dict()}
        - Summary Statistics: {summary_stats}
        """
        
        if ml_results:
            data_summary += f"\n- ML Results: {ml_results}"
        
        prompt = f"""
        You are an expert data analyst. Analyze the following dataset and provide:
        
        1. A concise summary of key insights (2-3 sentences)
        2. 3-5 actionable recommendations based on the data patterns
        
        {data_summary}
        
        Format your response as:
        INSIGHTS: [your insights here]
        RECOMMENDATIONS:
        - [recommendation 1]
        - [recommendation 2]
        - [recommendation 3]
        """
        
        response = await openai_client.chat.completions.create(
            model="gpt-5",
            messages=[
                {"role": "system", "content": "You are a helpful data analyst that provides clear, actionable insights."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.7,
            max_tokens=500
        )
        
        result = response.choices[0].message.content
        
        # Parse insights and recommendations
        insights_part = result.split("RECOMMENDATIONS:")[0].replace("INSIGHTS:", "").strip()
        recommendations_part = result.split("RECOMMENDATIONS:")[1].strip() if "RECOMMENDATIONS:" in result else ""
        
        recommendations = [line.strip().lstrip('- ') for line in recommendations_part.split('\n') if line.strip() and line.strip().startswith('-')]
        
        return insights_part, recommendations
    
    except Exception as e:
        logging.error(f"Insight generation error: {str(e)}")
        return "Unable to generate insights at this time.", ["Please review the data manually."]

@api_router.post("/upload", response_model=AnalysisResponse)
async def upload_and_analyze(file: UploadFile = File(...)):
    """Upload CSV and perform complete analysis"""
    try:
        if not file.filename.endswith('.csv'):
            raise HTTPException(status_code=400, detail="Only CSV files are supported")
        
        # Read CSV
        contents = await file.read()
        df = pd.read_csv(io.BytesIO(contents))
        
        if df.empty:
            raise HTTPException(status_code=400, detail="CSV file is empty")
        
        # 1. Basic EDA
        summary_stats = {}
        for col in df.select_dtypes(include=[np.number]).columns:
            summary_stats[col] = {
                "mean": round(float(df[col].mean()), 2) if not pd.isna(df[col].mean()) else None,
                "median": round(float(df[col].median()), 2) if not pd.isna(df[col].median()) else None,
                "min": round(float(df[col].min()), 2) if not pd.isna(df[col].min()) else None,
                "max": round(float(df[col].max()), 2) if not pd.isna(df[col].max()) else None,
                "std": round(float(df[col].std()), 2) if not pd.isna(df[col].std()) else None
            }
        
        # Data types
        data_types = {col: str(dtype) for col, dtype in df.dtypes.items()}
        
        # Missing values
        missing_values = {col: int(df[col].isna().sum()) for col in df.columns if df[col].isna().sum() > 0}
        
        # Correlations
        numeric_df = df.select_dtypes(include=[np.number])
        correlations = None
        if len(numeric_df.columns) > 1:
            corr_matrix = numeric_df.corr()
            correlations = {}
            for col in corr_matrix.columns:
                correlations[col] = {other_col: round(float(val), 3) 
                                   for other_col, val in corr_matrix[col].items() 
                                   if col != other_col and abs(val) > 0.5}
        
        # 2. Create visualizations
        visualizations = create_visualizations(df)
        
        # 3. ML model training
        task, target_col = detect_ml_task(df)
        ml_results = train_ml_model(df, task, target_col)
        
        # 4. Generate insights with GPT
        insights, recommendations = await generate_insights(df, summary_stats, ml_results)
        
        # Create analysis object
        analysis = Analysis(
            filename=file.filename,
            summary_stats=summary_stats,
            correlations=correlations,
            missing_values=missing_values,
            data_types=data_types,
            visualizations=visualizations,
            ml_results=ml_results,
            insights=insights,
            recommendations=recommendations
        )
        
        # Save to database
        doc = analysis.model_dump()
        doc['timestamp'] = doc['timestamp'].isoformat()
        await db.analyses.insert_one(doc)
        
        return AnalysisResponse(**analysis.model_dump())
    
    except pd.errors.EmptyDataError:
        raise HTTPException(status_code=400, detail="CSV file is empty or invalid")
    except Exception as e:
        logging.error(f"Analysis error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@api_router.get("/analyses", response_model=List[Dict[str, Any]])
async def get_analyses():
    """Get all analysis history (summary only)"""
    analyses = await db.analyses.find(
        {}, 
        {"id": 1, "filename": 1, "timestamp": 1, "_id": 0}
    ).sort("timestamp", -1).to_list(100)
    
    for analysis in analyses:
        if isinstance(analysis.get('timestamp'), str):
            analysis['timestamp'] = datetime.fromisoformat(analysis['timestamp'])
    
    return analyses

@api_router.get("/analysis/{analysis_id}", response_model=AnalysisResponse)
async def get_analysis(analysis_id: str):
    """Get specific analysis by ID"""
    analysis = await db.analyses.find_one({"id": analysis_id}, {"_id": 0})
    
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    # Convert timestamp
    if isinstance(analysis['timestamp'], str):
        analysis['timestamp'] = datetime.fromisoformat(analysis['timestamp'])
    
    return AnalysisResponse(**analysis)

@api_router.get("/")
async def root():
    return {"message": "Intelligent Predictive Analytics System API"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()