from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier, GradientBoostingRegressor
from sklearn.preprocessing import LabelEncoder
from sklearn.cluster import DBSCAN
import pickle
import json
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'accident_hotspot_db')]

# Create the main app
app = FastAPI(title="Accident Hotspot Prediction API")
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Indian Cities Geocoding Data
INDIAN_CITIES_COORDS = {
    "Mumbai": {"lat": 19.0760, "lng": 72.8777},
    "Delhi": {"lat": 28.7041, "lng": 77.1025},
    "Bangalore": {"lat": 12.9716, "lng": 77.5946},
    "Hyderabad": {"lat": 17.3850, "lng": 78.4867},
    "Chennai": {"lat": 13.0827, "lng": 80.2707},
    "Kolkata": {"lat": 22.5726, "lng": 88.3639},
    "Pune": {"lat": 18.5204, "lng": 73.8567},
    "Ahmedabad": {"lat": 23.0225, "lng": 72.5714},
    "Jaipur": {"lat": 26.9124, "lng": 75.7873},
    "Lucknow": {"lat": 26.8467, "lng": 80.9462},
    "Kanpur": {"lat": 26.4499, "lng": 80.3319},
    "Nagpur": {"lat": 21.1458, "lng": 79.0882},
    "Indore": {"lat": 22.7196, "lng": 75.8577},
    "Thane": {"lat": 19.2183, "lng": 72.9781},
    "Bhopal": {"lat": 23.2599, "lng": 77.4126},
    "Visakhapatnam": {"lat": 17.6868, "lng": 83.2185},
    "Patna": {"lat": 25.5941, "lng": 85.1376},
    "Vadodara": {"lat": 22.3072, "lng": 73.1812},
    "Ghaziabad": {"lat": 28.6692, "lng": 77.4538},
    "Ludhiana": {"lat": 30.9010, "lng": 75.8573},
    "Agra": {"lat": 27.1767, "lng": 78.0081},
    "Nashik": {"lat": 20.0063, "lng": 73.7908},
    "Ranchi": {"lat": 23.3441, "lng": 85.3096},
    "Faridabad": {"lat": 28.4089, "lng": 77.3178},
    "Meerut": {"lat": 28.9845, "lng": 77.7064},
    "Rajkot": {"lat": 22.3039, "lng": 70.8022},
    "Varanasi": {"lat": 25.3176, "lng": 82.9739},
    "Srinagar": {"lat": 34.0837, "lng": 74.7973},
    "Amritsar": {"lat": 31.6340, "lng": 74.8723},
    "Allahabad": {"lat": 25.4358, "lng": 81.8463},
    "Coimbatore": {"lat": 11.0168, "lng": 76.9558},
    "Jabalpur": {"lat": 23.1815, "lng": 79.9864},
    "Gwalior": {"lat": 26.2183, "lng": 78.1828},
    "Vijayawada": {"lat": 16.5062, "lng": 80.6480},
    "Jodhpur": {"lat": 26.2389, "lng": 73.0243},
    "Madurai": {"lat": 9.9252, "lng": 78.1198},
    "Raipur": {"lat": 21.2514, "lng": 81.6296},
    "Kota": {"lat": 25.2138, "lng": 75.8648},
    "Chandigarh": {"lat": 30.7333, "lng": 76.7794},
    "Guwahati": {"lat": 26.1445, "lng": 91.7362},
    "Solapur": {"lat": 17.6599, "lng": 75.9064},
    "Hubli": {"lat": 15.3647, "lng": 75.1240},
    "Tiruchirappalli": {"lat": 10.7905, "lng": 78.7047},
    "Bareilly": {"lat": 28.3670, "lng": 79.4304},
    "Mysore": {"lat": 12.2958, "lng": 76.6394},
    "Thiruvananthapuram": {"lat": 8.5241, "lng": 76.9366},
    "Kochi": {"lat": 9.9312, "lng": 76.2673},
}

# State centers for Unknown cities
STATE_COORDS = {
    "Andhra Pradesh": {"lat": 15.9129, "lng": 79.7400},
    "Arunachal Pradesh": {"lat": 28.2180, "lng": 94.7278},
    "Assam": {"lat": 26.2006, "lng": 92.9376},
    "Bihar": {"lat": 25.0961, "lng": 85.3131},
    "Chhattisgarh": {"lat": 21.2787, "lng": 81.8661},
    "Goa": {"lat": 15.2993, "lng": 74.1240},
    "Gujarat": {"lat": 22.2587, "lng": 71.1924},
    "Haryana": {"lat": 29.0588, "lng": 76.0856},
    "Himachal Pradesh": {"lat": 31.1048, "lng": 77.1734},
    "Jharkhand": {"lat": 23.6102, "lng": 85.2799},
    "Karnataka": {"lat": 15.3173, "lng": 75.7139},
    "Kerala": {"lat": 10.8505, "lng": 76.2711},
    "Madhya Pradesh": {"lat": 22.9734, "lng": 78.6569},
    "Maharashtra": {"lat": 19.7515, "lng": 75.7139},
    "Manipur": {"lat": 24.6637, "lng": 93.9063},
    "Meghalaya": {"lat": 25.4670, "lng": 91.3662},
    "Mizoram": {"lat": 23.1645, "lng": 92.9376},
    "Nagaland": {"lat": 26.1584, "lng": 94.5624},
    "Odisha": {"lat": 20.9517, "lng": 85.0985},
    "Punjab": {"lat": 31.1471, "lng": 75.3412},
    "Rajasthan": {"lat": 27.0238, "lng": 74.2179},
    "Sikkim": {"lat": 27.5330, "lng": 88.5122},
    "Tamil Nadu": {"lat": 11.1271, "lng": 78.6569},
    "Telangana": {"lat": 18.1124, "lng": 79.0193},
    "Tripura": {"lat": 23.9408, "lng": 91.9882},
    "Uttar Pradesh": {"lat": 26.8467, "lng": 80.9462},
    "Uttarakhand": {"lat": 30.0668, "lng": 79.0193},
    "West Bengal": {"lat": 22.9868, "lng": 87.8550},
    "Delhi": {"lat": 28.7041, "lng": 77.1025},
    "Jammu and Kashmir": {"lat": 33.7782, "lng": 76.5762},
    "Ladakh": {"lat": 34.1526, "lng": 77.5771},
}

# Pydantic Models
class AccidentRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    state: str
    city: str
    year: int
    month: str
    day_of_week: str
    time_of_day: str
    severity: str
    vehicles_involved: int
    vehicle_type: str
    casualties: int
    fatalities: int
    weather: str
    road_type: str
    road_condition: str
    lighting: str
    traffic_control: str
    speed_limit: int
    driver_age: int
    driver_gender: str
    license_status: str
    alcohol_involvement: str
    location_details: str
    lat: float
    lng: float

class Hotspot(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    lat: float
    lng: float
    risk_score: float
    accident_count: int
    state: str
    city: str
    primary_causes: List[str]
    severity_breakdown: Dict[str, int]
    avg_fatalities: float
    peak_time: str
    weather_risk: str
    road_type: str

class RiskPredictionRequest(BaseModel):
    weather: str
    time_of_day: str
    vehicle_type: str
    road_type: str
    speed_limit: int
    month: str
    day_of_week: str

class RiskPredictionResponse(BaseModel):
    risk_score: float
    risk_level: str
    contributing_factors: List[Dict[str, Any]]
    recommendations: List[str]

class CitizenReport(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    lat: float
    lng: float
    description: str
    hazard_type: str
    severity: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: str = "pending"

class CitizenReportCreate(BaseModel):
    lat: float
    lng: float
    description: str
    hazard_type: str
    severity: str

class TripSafetyRequest(BaseModel):
    origin: List[float]  # [lat, lng]
    destination: List[float]  # [lat, lng]

class QuickReportRequest(BaseModel):
    lat: float
    lng: float
    hazard_type: str

class TrafficData(BaseModel):
    location: str
    lat: float
    lng: float
    congestion_level: float
    speed: float
    incidents: int

class Alert(BaseModel):
    id: str
    type: str
    message: str
    location: str
    lat: float
    lng: float
    risk_level: str
    timestamp: datetime

# Global ML model and data storage
ml_model = None
risk_model = None
label_encoders = {}
accident_data = None
hotspots_cache = None

def get_coords_for_location(state: str, city: str) -> tuple:
    """Get coordinates for a location"""
    if city and city != "Unknown" and city in INDIAN_CITIES_COORDS:
        coords = INDIAN_CITIES_COORDS[city]
        # Add small random offset for variety
        return (coords["lat"] + random.uniform(-0.1, 0.1), 
                coords["lng"] + random.uniform(-0.1, 0.1))
    elif state in STATE_COORDS:
        coords = STATE_COORDS[state]
        return (coords["lat"] + random.uniform(-0.5, 0.5), 
                coords["lng"] + random.uniform(-0.5, 0.5))
    return (20.5937 + random.uniform(-5, 5), 78.9629 + random.uniform(-5, 5))  # India center

def load_and_process_data():
    """Load and process accident data"""
    global accident_data, ml_model, risk_model, label_encoders, hotspots_cache
    
    csv_path = ROOT_DIR / 'accident_data.csv'
    if not csv_path.exists():
        logger.error("Accident data CSV not found!")
        return
    
    df = pd.read_csv(csv_path)
    
    # Rename columns for easier access
    df.columns = ['state', 'city', 'year', 'month', 'day_of_week', 'time_of_day',
                  'severity', 'vehicles_involved', 'vehicle_type', 'casualties',
                  'fatalities', 'weather', 'road_type', 'road_condition', 'lighting',
                  'traffic_control', 'speed_limit', 'driver_age', 'driver_gender',
                  'license_status', 'alcohol_involvement', 'location_details']
    
    # Add coordinates
    df['lat'] = df.apply(lambda row: get_coords_for_location(row['state'], row['city'])[0], axis=1)
    df['lng'] = df.apply(lambda row: get_coords_for_location(row['state'], row['city'])[1], axis=1)
    
    # Create time period from time string
    def get_time_period(time_str):
        try:
            hour = int(time_str.split(':')[0])
            if 5 <= hour < 12:
                return 'Morning'
            elif 12 <= hour < 17:
                return 'Afternoon'
            elif 17 <= hour < 21:
                return 'Evening'
            else:
                return 'Night'
        except:
            return 'Unknown'
    
    df['time_period'] = df['time_of_day'].apply(get_time_period)
    
    accident_data = df
    print(f"CSV Loaded: {len(df)}")
    logger.info(f"Loaded {len(df)} accident records")
    
    # Train ML models
    train_models(df)
    
    # Generate hotspots using DBSCAN
    generate_hotspots(df)

def train_models(df):
    """Train ML models for risk prediction"""
    global ml_model, risk_model, label_encoders
    
    # Prepare features for encoding
    categorical_cols = ['weather', 'road_type', 'vehicle_type', 'lighting', 
                        'road_condition', 'time_period', 'month', 'day_of_week']
    
    for col in categorical_cols:
        le = LabelEncoder()
        df[f'{col}_encoded'] = le.fit_transform(df[col].astype(str))
        label_encoders[col] = le
    
    # Severity encoding for classification
    severity_map = {'Minor': 0, 'Moderate': 1, 'Serious': 2, 'Fatal': 3}
    df['severity_encoded'] = df['severity'].map(severity_map).fillna(1)
    
    # Features for model
    feature_cols = [f'{col}_encoded' for col in categorical_cols] + ['speed_limit']
    X = df[feature_cols].values
    y = df['severity_encoded'].values
    
    # Train Random Forest for severity classification
    ml_model = RandomForestClassifier(n_estimators=100, random_state=42, n_jobs=-1)
    ml_model.fit(X, y)
    
    # Train Gradient Boosting for risk score regression
    # Create a risk score based on severity, fatalities, and casualties
    df['risk_target'] = (df['severity_encoded'] * 2 + df['fatalities'] + df['casualties'] * 0.5) / 10
    df['risk_target'] = df['risk_target'].clip(0, 10)
    
    risk_model = GradientBoostingRegressor(n_estimators=100, random_state=42)
    risk_model.fit(X, df['risk_target'].values)
    
    logger.info("ML models trained successfully")

def generate_hotspots(df):
    """Generate hotspots using DBSCAN clustering"""
    global hotspots_cache
    
    # Use lat/lng for clustering
    coords = df[['lat', 'lng']].values
    
    # DBSCAN clustering - eps in degrees (~5km), min_samples for hotspot
    clustering = DBSCAN(eps=0.5, min_samples=5).fit(coords)
    df['cluster'] = clustering.labels_
    
    hotspots = []
    for cluster_id in df['cluster'].unique():
        if cluster_id == -1:  # Noise points
            continue
        
        cluster_data = df[df['cluster'] == cluster_id]
        
        # Calculate hotspot metrics
        severity_counts = cluster_data['severity'].value_counts().to_dict()
        
        # Determine primary causes
        causes = []
        if cluster_data['alcohol_involvement'].str.lower().eq('yes').mean() > 0.3:
            causes.append('Drunk Driving')
        if cluster_data['speed_limit'].mean() > 80:
            causes.append('High Speed Zone')
        if cluster_data['lighting'].str.lower().isin(['dark', 'dusk', 'dawn']).mean() > 0.4:
            causes.append('Poor Lighting')
        if cluster_data['weather'].str.lower().isin(['rainy', 'foggy', 'hazy']).mean() > 0.3:
            causes.append('Adverse Weather')
        if cluster_data['road_condition'].str.lower().isin(['wet', 'under construction']).mean() > 0.3:
            causes.append('Poor Road Condition')
        if cluster_data['location_details'].str.lower().isin(['curve', 'intersection']).mean() > 0.3:
            causes.append('Dangerous Road Layout')
        if cluster_data['vehicle_type'].str.lower().eq('truck').mean() > 0.2:
            causes.append('Heavy Vehicle Traffic')
        
        if not causes:
            causes = ['Multiple Factors']
        
        # Calculate risk score
        severity_weights = {'Minor': 1, 'Moderate': 2, 'Serious': 3, 'Fatal': 4}
        avg_severity = cluster_data['severity'].map(severity_weights).mean()
        risk_score = min(10, (avg_severity * 2 + cluster_data['fatalities'].mean() + len(cluster_data) / 50))
        
        # Peak time analysis
        peak_time = cluster_data['time_period'].mode().iloc[0] if len(cluster_data) > 0 else 'Unknown'
        
        hotspot = {
            'id': str(uuid.uuid4()),
            'lat': cluster_data['lat'].mean(),
            'lng': cluster_data['lng'].mean(),
            'risk_score': round(risk_score, 2),
            'accident_count': len(cluster_data),
            'state': cluster_data['state'].mode().iloc[0],
            'city': cluster_data['city'].mode().iloc[0],
            'primary_causes': causes[:4],
            'severity_breakdown': severity_counts,
            'avg_fatalities': round(cluster_data['fatalities'].mean(), 2),
            'peak_time': peak_time,
            'weather_risk': cluster_data['weather'].mode().iloc[0],
            'road_type': cluster_data['road_type'].mode().iloc[0]
        }
        hotspots.append(hotspot)
    
    hotspots_cache = sorted(hotspots, key=lambda x: x['risk_score'], reverse=True)
    logger.info(f"Generated {len(hotspots_cache)} hotspots")

# Load data on startup
@app.on_event("startup")
async def startup_event():
    load_and_process_data()
    logger.info("Application started, data loaded")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Accident Hotspot Prediction API", "status": "running"}

@api_router.get("/accidents")
async def get_accidents(
    state: Optional[str] = None,
    city: Optional[str] = None,
    year: Optional[int] = None,
    month: Optional[str] = None,
    day_of_week: Optional[str] = None,
    time_period: Optional[str] = None,
    severity: Optional[str] = None,
    vehicle_type: Optional[str] = None,
    weather: Optional[str] = None,
    limit: int = Query(default=5000, le=10000)
):
    """Get filtered accident records"""
    if accident_data is None:
        raise HTTPException(status_code=500, detail="Data not loaded")
    
    df = accident_data.copy()
    
    if state:
        df = df[df['state'] == state]
    if city:
        df = df[df['city'] == city]
    if year:
        df = df[df['year'] == year]
    if month:
        df = df[df['month'] == month]
    if day_of_week:
        df = df[df['day_of_week'] == day_of_week]
    if time_period:
        df = df[df['time_period'] == time_period]
    if severity:
        df = df[df['severity'] == severity]
    if vehicle_type:
        df = df[df['vehicle_type'] == vehicle_type]
    if weather:
        df = df[df['weather'] == weather]
    
    # Replace NaN values with None for JSON serialization
    df = df.fillna('')
    records = df.head(limit).to_dict('records')
    return {"total": len(df), "records": records}

@api_router.get("/hotspots")
async def get_hotspots(
    min_risk: Optional[float] = None,
    state: Optional[str] = None
):
    """Get accident hotspots"""
    if hotspots_cache is None:
        raise HTTPException(status_code=500, detail="Hotspots not generated")
    
    hotspots = hotspots_cache.copy()
    
    if min_risk:
        hotspots = [h for h in hotspots if h['risk_score'] >= min_risk]
    if state:
        hotspots = [h for h in hotspots if h['state'] == state]
    
    return {"total": len(hotspots), "hotspots": hotspots}

@api_router.get("/top-dangerous")
async def get_top_dangerous_locations(limit: int = 10):
    """Get top dangerous locations"""
    if hotspots_cache is None:
        raise HTTPException(status_code=500, detail="Data not loaded")
    
    top_hotspots = hotspots_cache[:limit]
    
    result = []
    for i, h in enumerate(top_hotspots):
        # Mock emergency response difficulty
        emergency_difficulty = random.uniform(3, 9)
        nearest_hospital_km = random.uniform(2, 25)
        
        result.append({
            "rank": i + 1,
            "location": f"{h['city']}, {h['state']}",
            "lat": h['lat'],
            "lng": h['lng'],
            "risk_score": h['risk_score'],
            "accident_count": h['accident_count'],
            "recent_incidents": random.randint(1, 10),
            "primary_causes": h['primary_causes'],
            "emergency_difficulty": round(emergency_difficulty, 1),
            "nearest_hospital_km": round(nearest_hospital_km, 1),
            "avg_response_time_min": round(nearest_hospital_km * 2 + emergency_difficulty, 0)
        })
    
    return result

@api_router.post("/predict-risk", response_model=RiskPredictionResponse)
async def predict_risk(request: RiskPredictionRequest):
    """Predict risk score based on conditions"""
    if risk_model is None or label_encoders is None:
        raise HTTPException(status_code=500, detail="ML model not loaded")
    
    try:
        # Encode input features
        features = []
        for col in ['weather', 'road_type', 'vehicle_type', 'lighting', 
                    'road_condition', 'time_period', 'month', 'day_of_week']:
            le = label_encoders.get(col)
            if le is None:
                features.append(0)
                continue
            
            if col == 'time_period':
                value = request.time_of_day
            elif col == 'lighting':
                # Map time to lighting
                if request.time_of_day in ['Night']:
                    value = 'Dark'
                elif request.time_of_day in ['Morning', 'Evening']:
                    value = 'Dawn'
                else:
                    value = 'Daylight'
            elif col == 'road_condition':
                if request.weather in ['Rainy', 'Foggy']:
                    value = 'Wet'
                else:
                    value = 'Dry'
            else:
                value = getattr(request, col, 'Unknown')
            
            try:
                encoded = le.transform([value])[0]
            except:
                encoded = 0
            features.append(encoded)
        
        features.append(request.speed_limit)
        
        # Predict
        risk_score = risk_model.predict([features])[0]
        risk_score = max(0, min(10, risk_score))
        
        # Determine risk level
        if risk_score < 3:
            risk_level = "Low"
        elif risk_score < 6:
            risk_level = "Moderate"
        elif risk_score < 8:
            risk_level = "High"
        else:
            risk_level = "Critical"
        
        # Feature importance analysis
        feature_names = ['Weather', 'Road Type', 'Vehicle Type', 'Lighting', 
                        'Road Condition', 'Time Period', 'Month', 'Day of Week', 'Speed Limit']
        importances = risk_model.feature_importances_
        
        contributing_factors = []
        for name, imp in sorted(zip(feature_names, importances), key=lambda x: x[1], reverse=True)[:5]:
            contributing_factors.append({
                "factor": name,
                "importance": round(float(imp) * 100, 1),
                "value": getattr(request, name.lower().replace(' ', '_'), 'N/A')
            })
        
        # Generate recommendations
        recommendations = []
        if request.weather in ['Rainy', 'Foggy', 'Hazy']:
            recommendations.append("Reduce speed in adverse weather conditions")
        if request.speed_limit > 80:
            recommendations.append("High speed zone - maintain safe following distance")
        if request.time_of_day in ['Night', 'Evening']:
            recommendations.append("Use headlights and drive cautiously in low visibility")
        if request.vehicle_type in ['Truck', 'Bus']:
            recommendations.append("Heavy vehicle zone - watch for blind spots")
        if not recommendations:
            recommendations.append("Drive safely and follow traffic rules")
        
        return RiskPredictionResponse(
            risk_score=round(risk_score, 2),
            risk_level=risk_level,
            contributing_factors=contributing_factors,
            recommendations=recommendations
        )
    except Exception as e:
        logger.error(f"Prediction error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/analytics")
async def get_analytics():
    """Get analytics data for dashboard"""
    if accident_data is None:
        raise HTTPException(status_code=500, detail="Data not loaded")
    
    df = accident_data
    
    # State-wise accidents
    state_accidents = df.groupby('state').agg({
        'severity': 'count',
        'fatalities': 'sum',
    }).reset_index()
    state_accidents.columns = ['state', 'total_accidents', 'total_fatalities']
    state_accidents = state_accidents.sort_values('total_accidents', ascending=False)
    
    # Month-wise trend
    month_order = ['January', 'February', 'March', 'April', 'May', 'June', 
                   'July', 'August', 'September', 'October', 'November', 'December']
    month_trend = df.groupby('month').size().reindex(month_order).reset_index(name='count')
    
    # Severity distribution
    severity_dist = df['severity'].value_counts().reset_index()
    severity_dist.columns = ['name', 'value']
    
    # Vehicle type analysis
    vehicle_stats = df.groupby('vehicle_type').agg({
        'severity': 'count',
        'fatalities': 'sum'
    }).reset_index()
    vehicle_stats.columns = ['vehicle_type', 'accidents', 'fatalities']
    vehicle_stats = vehicle_stats.sort_values('accidents', ascending=False).head(10)
    
    # Road type analysis
    road_accidents = df.groupby('road_type')['severity'].count().to_dict()
    
    # Alcohol involvement
    alcohol_stats = df['alcohol_involvement'].value_counts().to_dict()
    
    return {
        "summary": {
            "total_accidents": len(df),
            "total_fatalities": int(df['fatalities'].sum()),
            "total_casualties": int(df['casualties'].sum()),
            "states_affected": df['state'].nunique(),
            "cities_affected": df[df['city'] != 'Unknown']['city'].nunique()
        },
        "state_wise": state_accidents.to_dict('records'),
        "month_wise": month_trend.to_dict('records'),
        "severity_breakdown": severity_dist.to_dict('records'),
        "vehicle_wise": vehicle_stats.to_dict('records'),
        "time_wise": {}, # Placeholder as we removed time_accidents
        "weather_impact": [], # Placeholder as we removed weather_accidents
        "year_trend": [], # Placeholder as we removed year_trend
        "road_type": road_accidents,
        "alcohol_involvement": alcohol_stats
    }

@api_router.get("/traffic")
async def get_traffic_data():
    """Get mock real-time traffic data"""
    if hotspots_cache is None:
        return []
    
    traffic_data = []
    for hotspot in hotspots_cache[:20]:
        # Generate mock traffic data
        congestion = random.uniform(0.2, 0.95)
        speed = max(10, 60 - congestion * 50 + random.uniform(-10, 10))
        
        traffic_data.append({
            "location": f"{hotspot['city']}, {hotspot['state']}",
            "lat": hotspot['lat'],
            "lng": hotspot['lng'],
            "congestion_level": round(congestion, 2),
            "avg_speed_kmh": round(speed, 1),
            "incidents_nearby": random.randint(0, 5),
            "risk_multiplier": round(1 + congestion * hotspot['risk_score'] / 10, 2)
        })
    
    return traffic_data

@api_router.get("/alerts")
async def get_predictive_alerts():
    """Get predictive alerts for high-risk areas"""
    if hotspots_cache is None:
        return []
    
    alerts = []
    current_hour = datetime.now().hour
    
    # Determine current time period
    if 5 <= current_hour < 12:
        time_period = 'Morning'
    elif 12 <= current_hour < 17:
        time_period = 'Afternoon'
    elif 17 <= current_hour < 21:
        time_period = 'Evening'
    else:
        time_period = 'Night'
    
    for hotspot in hotspots_cache[:10]:
        # Generate alerts based on conditions
        if hotspot['risk_score'] >= 7:
            alert_type = "critical"
            message = f"Critical accident risk zone! {hotspot['accident_count']} accidents recorded. Primary causes: {', '.join(hotspot['primary_causes'][:2])}"
        elif hotspot['risk_score'] >= 5:
            alert_type = "warning"
            message = f"High-risk area during {hotspot['peak_time']}. Exercise caution."
        else:
            alert_type = "info"
            message = f"Moderate risk zone. Be aware of {hotspot['primary_causes'][0] if hotspot['primary_causes'] else 'traffic conditions'}."
        
        # Add time-based alert
        if hotspot['peak_time'] == time_period:
            alert_type = "critical" if alert_type != "critical" else alert_type
            message = f"PEAK ACCIDENT TIME! {message}"
        
        alerts.append({
            "id": str(uuid.uuid4()),
            "type": alert_type,
            "message": message,
            "location": f"{hotspot['city']}, {hotspot['state']}",
            "lat": hotspot['lat'],
            "lng": hotspot['lng'],
            "risk_score": hotspot['risk_score'],
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
    
    return sorted(alerts, key=lambda x: x['risk_score'], reverse=True)

@api_router.post("/citizen-reports")
async def create_citizen_report(report: CitizenReportCreate):
    """Submit a citizen hazard report"""
    report_obj = CitizenReport(
        lat=report.lat,
        lng=report.lng,
        description=report.description,
        hazard_type=report.hazard_type,
        severity=report.severity
    )
    
    doc = report_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.citizen_reports.insert_one(doc)
    
    return {"success": True, "report_id": report_obj.id, "message": "Report submitted successfully"}

@api_router.get("/citizen-reports")
async def get_citizen_reports(limit: int = 50):
    """Get citizen reports"""
    reports = await db.citizen_reports.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return reports

@api_router.get("/filters")
async def get_filter_options():
    """Get available filter options"""
    if accident_data is None:
        return {}
    
    df = accident_data
    
    return {
        "states": sorted(df['state'].unique().tolist()),
        "cities": sorted(df[df['city'] != 'Unknown']['city'].unique().tolist()),
        "years": sorted(df['year'].unique().tolist()),
        "months": ['January', 'February', 'March', 'April', 'May', 'June', 
                   'July', 'August', 'September', 'October', 'November', 'December'],
        "days": ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        "time_periods": ['Morning', 'Afternoon', 'Evening', 'Night'],
        "severities": df['severity'].unique().tolist(),
        "vehicle_types": df['vehicle_type'].unique().tolist(),
        "weather_conditions": df['weather'].unique().tolist(),
        "road_types": df['road_type'].unique().tolist()
    }

@api_router.get("/emergency-index")
async def get_emergency_response_index():
    """Get emergency response difficulty index for locations"""
    if hotspots_cache is None:
        return []
    
    indices = []
    for hotspot in hotspots_cache[:15]:
        # Calculate emergency response difficulty
        hospital_distance = random.uniform(2, 30)
        road_width_score = random.uniform(0.3, 1.0)  # Narrower = lower
        traffic_density = random.uniform(0.2, 0.9)
        
        # Difficulty index (higher = more difficult)
        difficulty = (hospital_distance / 5) + (1 - road_width_score) * 3 + traffic_density * 4
        difficulty = min(10, difficulty)
        
        indices.append({
            "location": f"{hotspot['city']}, {hotspot['state']}",
            "lat": hotspot['lat'],
            "lng": hotspot['lng'],
            "difficulty_index": round(difficulty, 2),
            "nearest_hospital_km": round(hospital_distance, 1),
            "road_accessibility": "Good" if road_width_score > 0.7 else "Moderate" if road_width_score > 0.4 else "Poor",
            "traffic_density": "High" if traffic_density > 0.7 else "Moderate" if traffic_density > 0.4 else "Low",
            "estimated_response_time_min": round(hospital_distance * 1.5 + traffic_density * 10, 0)
        })
    
    return sorted(indices, key=lambda x: x['difficulty_index'], reverse=True)

@api_router.post("/trip-safety")
async def calculate_trip_safety(request: TripSafetyRequest):
    """Calculate safety score for a trip"""
    if hotspots_cache is None:
        raise HTTPException(status_code=500, detail="Data not loaded")
    
    # Simple bounding box check
    min_lat = min(request.origin[0], request.destination[0])
    max_lat = max(request.origin[0], request.destination[0])
    min_lng = min(request.origin[1], request.destination[1])
    max_lng = max(request.origin[1], request.destination[1])
    
    # Add buffer
    min_lat -= 0.05
    max_lat += 0.05
    min_lng -= 0.05
    max_lng += 0.05
    
    nearby_hotspots = [
        h for h in hotspots_cache 
        if min_lat <= h['lat'] <= max_lat and min_lng <= h['lng'] <= max_lng
    ]
    
    # Calculate score (0-10, where 10 is safest)
    base_score = 10.0
    risk_deduction = 0
    risk_factors = set()
    
    for h in nearby_hotspots:
        risk_deduction += h['risk_score'] * 0.5
        risk_factors.update(h.get('primary_causes', []))
        
    final_score = max(0.0, min(10.0, base_score - risk_deduction))
    
    # Generate message
    if final_score > 8:
        message = "Route is very safe. Low accident history."
    elif final_score > 5:
        message = "Route has moderate risk. Exercise caution near hotspots."
    else:
        message = "High risk route! Multiple accident hotspots detected."
        
    return {
        "risk_score": round(final_score, 1),
        "safety_message": message,
        "risk_factors": list(risk_factors)[:5],
        "hotspots_count": len(nearby_hotspots)
    }

@api_router.get("/hotspots-in-area")
async def get_hotspots_in_area(
    min_lat: float, max_lat: float, min_lng: float, max_lng: float
):
    """Get hotspots within a bounding box"""
    if hotspots_cache is None:
        return []
        
    return [
        h for h in hotspots_cache 
        if min_lat <= h['lat'] <= max_lat and min_lng <= h['lng'] <= max_lng
    ]

@api_router.post("/quick-report")
async def submit_quick_report(report: QuickReportRequest):
    """Submit a quick hazard report"""
    try:
        new_report = {
            "id": str(uuid.uuid4()),
            "lat": report.lat,
            "lng": report.lng,
            "hazard_type": report.hazard_type,
            "status": "pending",
            "created_at": datetime.now(timezone.utc),
            "description": f"Quick report: {report.hazard_type}"
        }
        
        # Try to save to DB if available
        try:
            await db.citizen_reports.insert_one(new_report)
        except Exception as e:
            logger.warning(f"Could not save report to DB: {e}")
            
        return {"message": "Report submitted successfully", "report_id": new_report["id"]}
    except Exception as e:
        logger.error(f"Error submitting report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Add CORS middleware BEFORE including the router
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include the router
app.include_router(api_router)
