import React, { useState, useEffect, useCallback } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import { Toaster, toast } from "sonner";
import TripSafetyCalculator from "./components/TripSafetyCalculator";
import QuickReportButton from "./components/QuickReportButton";
import {
  MapPin,
  AlertTriangle,
  Activity,
  BarChart3,
  Shield,
  Clock,
  Car,
  Cloud,
  Sun,
  Moon,
  ChevronRight,
  X,
  Send,
  Filter,
  RefreshCw,
  Bell,
  Ambulance,
  TrendingUp,
  Users,
  Navigation,
  ThermometerSun,
  Info,
  AlertCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

// Leaflet imports
import { MapContainer, TileLayer, Marker, Popup, useMap, CircleMarker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Recharts
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from "recharts";

// Constants
const API = `${process.env.REACT_APP_BACKEND_URL || "http://localhost:8000"}/api`;

// Fix Leaflet marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

// Custom marker icons
const createCustomIcon = (color) => {
  return L.divIcon({
    className: "custom-marker",
    html: `<div style="background-color: ${color}; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
};

// Heatmap Layer Component
const HeatmapLayer = ({ points }) => {
  const map = useMap();

  useEffect(() => {
    if (!points || points.length === 0) return;

    // Create heatmap using circle markers with gradient effect
    const heatLayer = L.layerGroup();

    points.forEach((point) => {
      const intensity = point.risk_score / 10;
      const radius = 15 + intensity * 25;

      // Create multiple circles for gradient effect
      for (let i = 3; i > 0; i--) {
        const circle = L.circleMarker([point.lat, point.lng], {
          radius: radius * (i / 3),
          fillColor: intensity > 0.7 ? "#ef4444" : intensity > 0.4 ? "#f59e0b" : "#22c55e",
          fillOpacity: 0.1 + (0.1 * (4 - i)),
          stroke: false,
        });
        heatLayer.addLayer(circle);
      }
    });

    heatLayer.addTo(map);

    return () => {
      map.removeLayer(heatLayer);
    };
  }, [map, points]);

  return null;
};

// Risk Score Gauge Component
const RiskGauge = ({ score, size = "lg" }) => {
  const getColor = () => {
    if (score < 3) return "#22c55e";
    if (score < 6) return "#f59e0b";
    if (score < 8) return "#f97316";
    return "#ef4444";
  };

  const getLabel = () => {
    if (score < 3) return "Low";
    if (score < 6) return "Moderate";
    if (score < 8) return "High";
    return "Critical";
  };

  const circumference = 2 * Math.PI * 45;
  const offset = circumference - (score / 10) * circumference;

  return (
    <div className={`relative ${size === "lg" ? "w-32 h-32" : "w-20 h-20"}`}>
      <svg className="transform -rotate-90 w-full h-full">
        <circle
          cx="50%"
          cy="50%"
          r="45%"
          stroke="#1e293b"
          strokeWidth="8"
          fill="none"
        />
        <circle
          cx="50%"
          cy="50%"
          r="45%"
          stroke={getColor()}
          strokeWidth="8"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-bold ${size === "lg" ? "text-2xl" : "text-lg"}`} style={{ color: getColor() }}>
          {score.toFixed(1)}
        </span>
        <span className={`text-slate-400 ${size === "lg" ? "text-xs" : "text-[10px]"}`}>{getLabel()}</span>
      </div>
    </div>
  );
};

// Main Dashboard Component
const Dashboard = () => {
  const [hotspots, setHotspots] = useState([]);
  const [accidents, setAccidents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [topDangerous, setTopDangerous] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [trafficData, setTrafficData] = useState([]);
  const [emergencyIndex, setEmergencyIndex] = useState([]);
  const [filterOptions, setFilterOptions] = useState({});
  const [citizenReports, setCitizenReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("map");
  const [selectedHotspot, setSelectedHotspot] = useState(null);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [riskPrediction, setRiskPrediction] = useState(null);
  const [predicting, setPredicting] = useState(false);

  // Filters state
  const [filters, setFilters] = useState({
    state: "",
    year: "",
    month: "",
    time_period: "",
    severity: "",
  });

  // Risk prediction form
  const [riskForm, setRiskForm] = useState({
    weather: "Clear",
    time_of_day: "Morning",
    vehicle_type: "Car",
    road_type: "Urban Road",
    speed_limit: 60,
    month: "January",
    day_of_week: "Monday",
  });

  // Citizen report form
  const [reportForm, setReportForm] = useState({
    lat: 20.5937,
    lng: 78.9629,
    description: "",
    hazard_type: "pothole",
    severity: "moderate",
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [hotspotsRes, analyticsRes, topRes, alertsRes, trafficRes, emergencyRes, filtersRes, accidentsRes] = await Promise.all([
        axios.get(`${API}/hotspots`),
        axios.get(`${API}/analytics`),
        axios.get(`${API}/top-dangerous`),
        axios.get(`${API}/alerts`),
        axios.get(`${API}/traffic`),
        axios.get(`${API}/emergency-index`),
        axios.get(`${API}/filters`),
        axios.get(`${API}/accidents?limit=5000`),
      ]);

      setHotspots(hotspotsRes.data.hotspots || []);
      setAnalytics(analyticsRes.data);
      setTopDangerous(topRes.data || []);
      setAlerts(alertsRes.data || []);
      setTrafficData(trafficRes.data || []);
      setEmergencyIndex(emergencyRes.data || []);
      setFilterOptions(filtersRes.data || {});

      const accidentData = accidentsRes.data.records || [];
      setAccidents(accidentData);
      console.log("Accident Data:", accidentData);

      // Fetch citizen reports separately (optional, may fail if MongoDB not running)
      try {
        const reportsRes = await axios.get(`${API}/citizen-reports`);
        setCitizenReports(reportsRes.data || []);
      } catch (reportsError) {
        console.warn("Citizen reports not available:", reportsError.message);
        setCitizenReports([]);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handlePredictRisk = async () => {
    try {
      setPredicting(true);
      const response = await axios.post(`${API}/predict-risk`, riskForm);
      setRiskPrediction(response.data);
      toast.success("Risk prediction completed!");
    } catch (error) {
      console.error("Prediction error:", error);
      toast.error("Failed to predict risk");
    } finally {
      setPredicting(false);
    }
  };

  const handleSubmitReport = async () => {
    try {
      await axios.post(`${API}/citizen-reports`, reportForm);
      toast.success("Report submitted successfully!");
      setReportDialogOpen(false);
      setReportForm({
        lat: 20.5937,
        lng: 78.9629,
        description: "",
        hazard_type: "pothole",
        severity: "moderate",
      });
      // Refresh reports
      const reportsRes = await axios.get(`${API}/citizen-reports`);
      setCitizenReports(reportsRes.data || []);
    } catch (error) {
      console.error("Report error:", error);
      toast.error("Failed to submit report");
    }
  };

  const CHART_COLORS = ["#06b6d4", "#f59e0b", "#ef4444", "#22c55e", "#8b5cf6", "#ec4899"];

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 text-cyan-500 animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Loading accident data...</p>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-slate-950">
        {/* Header */}
        <header className="bg-slate-900/80 backdrop-blur-xl border-b border-slate-800 sticky top-0 z-50">
          <div className="max-w-[1920px] mx-auto px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-600 flex items-center justify-center">
                  <Shield className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-white tracking-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                    SafeRoute India
                  </h1>
                  <p className="text-xs text-slate-400">AI-Powered Accident Hotspot Prediction</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {/* Alerts Badge */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" className="relative" data-testid="alerts-btn">
                      <Bell className="w-5 h-5 text-slate-400" />
                      {alerts.filter(a => a.type === "critical").length > 0 && (
                        <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] text-white flex items-center justify-center">
                          {alerts.filter(a => a.type === "critical").length}
                        </span>
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{alerts.filter(a => a.type === "critical").length} Critical Alerts</p>
                  </TooltipContent>
                </Tooltip>

                {/* Citizen Report Button */}
                <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
                  <DialogTrigger asChild>
                    <Button
                      className="bg-gradient-to-r from-cyan-500 to-teal-600 hover:from-cyan-600 hover:to-teal-700 text-white gap-2"
                      data-testid="report-hazard-btn"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      Report Hazard
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="bg-slate-900 border-slate-700 text-white">
                    <DialogHeader>
                      <DialogTitle>Report a Dangerous Location</DialogTitle>
                      <DialogDescription className="text-slate-400">
                        Help us improve road safety by reporting hazardous locations
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 mt-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label className="text-slate-300">Latitude</Label>
                          <Input
                            type="number"
                            step="0.0001"
                            value={reportForm.lat}
                            onChange={(e) => setReportForm({ ...reportForm, lat: parseFloat(e.target.value) })}
                            className="bg-slate-800 border-slate-700 text-white"
                            data-testid="report-lat-input"
                          />
                        </div>
                        <div>
                          <Label className="text-slate-300">Longitude</Label>
                          <Input
                            type="number"
                            step="0.0001"
                            value={reportForm.lng}
                            onChange={(e) => setReportForm({ ...reportForm, lng: parseFloat(e.target.value) })}
                            className="bg-slate-800 border-slate-700 text-white"
                            data-testid="report-lng-input"
                          />
                        </div>
                      </div>
                      <div>
                        <Label className="text-slate-300">Hazard Type</Label>
                        <Select
                          value={reportForm.hazard_type}
                          onValueChange={(v) => setReportForm({ ...reportForm, hazard_type: v })}
                        >
                          <SelectTrigger className="bg-slate-800 border-slate-700 text-white" data-testid="hazard-type-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700">
                            <SelectItem value="pothole">Pothole</SelectItem>
                            <SelectItem value="poor_lighting">Poor Lighting</SelectItem>
                            <SelectItem value="dangerous_curve">Dangerous Curve</SelectItem>
                            <SelectItem value="no_signals">Missing Signals</SelectItem>
                            <SelectItem value="flooding">Flooding Prone</SelectItem>
                            <SelectItem value="construction">Construction Zone</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-slate-300">Severity</Label>
                        <Select
                          value={reportForm.severity}
                          onValueChange={(v) => setReportForm({ ...reportForm, severity: v })}
                        >
                          <SelectTrigger className="bg-slate-800 border-slate-700 text-white" data-testid="severity-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700">
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="moderate">Moderate</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                            <SelectItem value="critical">Critical</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-slate-300">Description</Label>
                        <Textarea
                          value={reportForm.description}
                          onChange={(e) => setReportForm({ ...reportForm, description: e.target.value })}
                          placeholder="Describe the hazard in detail..."
                          className="bg-slate-800 border-slate-700 text-white"
                          data-testid="report-description"
                        />
                      </div>
                      <Button
                        onClick={handleSubmitReport}
                        className="w-full bg-cyan-600 hover:bg-cyan-700"
                        data-testid="submit-report-btn"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        Submit Report
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>

                <Button variant="ghost" size="icon" onClick={fetchData} data-testid="refresh-btn">
                  <RefreshCw className="w-5 h-5 text-slate-400" />
                </Button>
              </div>
            </div>
          </div>
        </header>

        {/* Stats Overview */}
        <div className="max-w-[1920px] mx-auto px-4 py-4">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                    <Activity className="w-5 h-5 text-cyan-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{analytics?.summary?.total_accidents?.toLocaleString()}</p>
                    <p className="text-xs text-slate-400">Total Accidents</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{analytics?.summary?.total_fatalities?.toLocaleString()}</p>
                    <p className="text-xs text-slate-400">Fatalities</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Users className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{analytics?.summary?.total_casualties?.toLocaleString()}</p>
                    <p className="text-xs text-slate-400">Casualties</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-teal-500/20 flex items-center justify-center">
                    <MapPin className="w-5 h-5 text-teal-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{hotspots.length}</p>
                    <p className="text-xs text-slate-400">Hotspots</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                    <Navigation className="w-5 h-5 text-purple-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{analytics?.summary?.states_affected}</p>
                    <p className="text-xs text-slate-400">States</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-pink-500/20 flex items-center justify-center">
                    <Bell className="w-5 h-5 text-pink-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{alerts.filter(a => a.type === "critical").length}</p>
                    <p className="text-xs text-slate-400">Active Alerts</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-[1920px] mx-auto px-4 pb-8">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="bg-slate-900/50 border border-slate-800 p-1">
              <TabsTrigger value="map" className="data-[state=active]:bg-cyan-600 gap-2" data-testid="tab-map">
                <MapPin className="w-4 h-4" /> Hotspot Map
              </TabsTrigger>
              <TabsTrigger value="analytics" className="data-[state=active]:bg-cyan-600 gap-2" data-testid="tab-analytics">
                <BarChart3 className="w-4 h-4" /> Analytics
              </TabsTrigger>
              <TabsTrigger value="prediction" className="data-[state=active]:bg-cyan-600 gap-2" data-testid="tab-prediction">
                <Activity className="w-4 h-4" /> Risk Prediction
              </TabsTrigger>
              <TabsTrigger value="trip-safety" className="data-[state=active]:bg-cyan-600 gap-2" data-testid="tab-trip-safety">
                <Navigation className="w-4 h-4" /> Trip Safety
              </TabsTrigger>
              <TabsTrigger value="alerts" className="data-[state=active]:bg-cyan-600 gap-2" data-testid="tab-alerts">
                <Bell className="w-4 h-4" /> Alerts
              </TabsTrigger>
              <TabsTrigger value="emergency" className="data-[state=active]:bg-cyan-600 gap-2" data-testid="tab-emergency">
                <Ambulance className="w-4 h-4" /> Emergency Index
              </TabsTrigger>
            </TabsList>

            {/* Map Tab */}
            <TabsContent value="map" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                {/* Map Section */}
                <div className="lg:col-span-3">
                  <Card className="bg-slate-900/50 border-slate-800 overflow-hidden">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-white flex items-center gap-2">
                          <MapPin className="w-5 h-5 text-cyan-500" />
                          Accident Hotspot Map
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="border-green-500 text-green-500">Low</Badge>
                          <Badge variant="outline" className="border-amber-500 text-amber-500">Moderate</Badge>
                          <Badge variant="outline" className="border-red-500 text-red-500">High</Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="h-[500px] relative" data-testid="map-container">
                        <MapContainer
                          center={[20.5937, 78.9629]}
                          zoom={5}
                          style={{ height: "100%", width: "100%" }}
                          className="z-0"
                        >
                          <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                          />
                          <HeatmapLayer points={hotspots} />
                          {hotspots.map((hotspot, idx) => (
                            <CircleMarker
                              key={`hotspot-${idx}`}
                              center={[hotspot.lat, hotspot.lng]}
                              radius={8 + hotspot.risk_score}
                              fillColor={hotspot.risk_score > 7 ? "#ef4444" : hotspot.risk_score > 4 ? "#f59e0b" : "#22c55e"}
                              fillOpacity={0.8}
                              stroke={true}
                              color="white"
                              weight={2}
                              eventHandlers={{
                                click: () => setSelectedHotspot(hotspot),
                              }}
                            >
                              <Popup className="custom-popup">
                                <div className="p-2 min-w-[200px]">
                                  <h3 className="font-bold text-sm">{hotspot.city}, {hotspot.state}</h3>
                                  <p className="text-xs text-gray-600">Risk Score: {hotspot.risk_score}/10</p>
                                  <p className="text-xs text-gray-600">{hotspot.accident_count} accidents</p>
                                  <p className="text-xs text-gray-600 mt-1">Causes: {hotspot.primary_causes?.join(", ")}</p>
                                </div>
                              </Popup>
                            </CircleMarker>
                          ))}

                          {/* Render individual accidents as small dots */}
                          {accidents.map((accident, idx) => (
                            <CircleMarker
                              key={`accident-${idx}`}
                              center={[accident.lat, accident.lng]}
                              radius={2}
                              fillColor="#3b82f6"
                              fillOpacity={0.6}
                              stroke={false}
                            >
                              <Popup>
                                <div className="text-xs">
                                  <p><strong>Date:</strong> {accident.year}-{accident.month}-{accident.day_of_week}</p>
                                  <p><strong>Severity:</strong> {accident.severity}</p>
                                  <p><strong>Type:</strong> {accident.vehicle_type}</p>
                                </div>
                              </Popup>
                            </CircleMarker>
                          ))}
                        </MapContainer>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Sidebar - Top Dangerous & Selected Hotspot */}
                <div className="space-y-4">
                  {/* Selected Hotspot Info */}
                  {selectedHotspot && (
                    <Card className="bg-slate-900/50 border-slate-800">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-white text-sm">Hotspot Details</CardTitle>
                          <Button variant="ghost" size="icon" onClick={() => setSelectedHotspot(null)}>
                            <X className="w-4 h-4 text-slate-400" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center gap-4 mb-4">
                          <RiskGauge score={selectedHotspot.risk_score} size="sm" />
                          <div>
                            <h3 className="font-semibold text-white">{selectedHotspot.city}</h3>
                            <p className="text-sm text-slate-400">{selectedHotspot.state}</p>
                          </div>
                        </div>
                        <Separator className="bg-slate-700 my-3" />
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Accidents</span>
                            <span className="text-white font-medium">{selectedHotspot.accident_count}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Avg Fatalities</span>
                            <span className="text-white font-medium">{selectedHotspot.avg_fatalities}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Peak Time</span>
                            <span className="text-white font-medium">{selectedHotspot.peak_time}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Road Type</span>
                            <span className="text-white font-medium">{selectedHotspot.road_type}</span>
                          </div>
                        </div>
                        <Separator className="bg-slate-700 my-3" />
                        <div>
                          <p className="text-xs text-slate-400 mb-2">Primary Causes</p>
                          <div className="flex flex-wrap gap-1">
                            {selectedHotspot.primary_causes?.map((cause, i) => (
                              <Badge key={i} variant="outline" className="text-xs border-cyan-500/50 text-cyan-400">
                                {cause}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Top Dangerous Locations */}
                  <Card className="bg-slate-900/50 border-slate-800">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-white text-sm flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-500" />
                        Top 10 Dangerous Locations
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      <ScrollArea className="h-[350px]">
                        <div className="p-4 space-y-2">
                          {topDangerous.map((location, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-lg bg-slate-800/50 hover:bg-slate-800 cursor-pointer transition-colors"
                              onClick={() => {
                                const hotspot = hotspots.find(
                                  (h) => Math.abs(h.lat - location.lat) < 0.01 && Math.abs(h.lng - location.lng) < 0.01
                                );
                                if (hotspot) setSelectedHotspot(hotspot);
                              }}
                              data-testid={`dangerous-location-${idx}`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${idx < 3 ? "bg-red-500 text-white" : "bg-slate-700 text-slate-300"
                                    }`}>
                                    {location.rank}
                                  </span>
                                  <div>
                                    <p className="text-sm font-medium text-white truncate max-w-[140px]">
                                      {location.location}
                                    </p>
                                    <p className="text-xs text-slate-400">
                                      {location.accident_count} accidents
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <p className={`text-sm font-bold ${location.risk_score > 7 ? "text-red-500" : location.risk_score > 4 ? "text-amber-500" : "text-green-500"
                                    }`}>
                                    {location.risk_score}
                                  </p>
                                  <p className="text-[10px] text-slate-500">risk</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>

            {/* Analytics Tab */}
            <TabsContent value="analytics" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* State-wise Accidents */}
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white text-sm">State-wise Accidents</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={analytics?.state_wise?.slice(0, 10)} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                        <YAxis dataKey="state" type="category" stroke="#94a3b8" fontSize={10} width={100} />
                        <RechartsTooltip
                          contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: "8px" }}
                          labelStyle={{ color: "#fff" }}
                        />
                        <Bar dataKey="total_accidents" fill="#06b6d4" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* Monthly Trend */}
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white text-sm">Monthly Accident Trend</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <AreaChart data={analytics?.month_wise}>
                        <defs>
                          <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={10} angle={-45} textAnchor="end" height={60} />
                        <YAxis stroke="#94a3b8" fontSize={12} />
                        <RechartsTooltip
                          contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: "8px" }}
                        />
                        <Area type="monotone" dataKey="count" stroke="#06b6d4" fillOpacity={1} fill="url(#colorCount)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* Severity Breakdown */}
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white text-sm">Severity Distribution</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={Object.entries(analytics?.severity_breakdown || {}).map(([name, value]) => ({ name, value }))}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          labelLine={false}
                        >
                          {Object.entries(analytics?.severity_breakdown || {}).map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <RechartsTooltip
                          contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: "8px" }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* Vehicle-wise */}
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white text-sm">Vehicle Type Analysis</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={analytics?.vehicle_wise?.slice(0, 8)}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="vehicle_type" stroke="#94a3b8" fontSize={10} angle={-45} textAnchor="end" height={80} />
                        <YAxis stroke="#94a3b8" fontSize={12} />
                        <RechartsTooltip
                          contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: "8px" }}
                        />
                        <Legend />
                        <Bar dataKey="accidents" fill="#06b6d4" name="Accidents" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="fatalities" fill="#ef4444" name="Fatalities" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* Weather Impact */}
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white text-sm">Weather Impact</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={analytics?.weather_impact}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="weather" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} />
                        <RechartsTooltip
                          contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: "8px" }}
                        />
                        <Bar dataKey="accidents" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* Time of Day Analysis */}
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white text-sm">Time of Day Analysis</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      {Object.entries(analytics?.time_wise || {}).map(([time, count], idx) => {
                        const icons = {
                          Morning: <Sun className="w-6 h-6 text-amber-400" />,
                          Afternoon: <ThermometerSun className="w-6 h-6 text-orange-400" />,
                          Evening: <Cloud className="w-6 h-6 text-purple-400" />,
                          Night: <Moon className="w-6 h-6 text-blue-400" />,
                        };
                        return (
                          <div key={time} className="p-4 rounded-lg bg-slate-800/50 flex items-center gap-3">
                            {icons[time] || <Clock className="w-6 h-6 text-slate-400" />}
                            <div>
                              <p className="text-lg font-bold text-white">{count}</p>
                              <p className="text-xs text-slate-400">{time}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Risk Prediction Tab */}
            <TabsContent value="prediction" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Prediction Form */}
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <Activity className="w-5 h-5 text-cyan-500" />
                      AI Risk Score Predictor
                    </CardTitle>
                    <CardDescription className="text-slate-400">
                      Predict accident risk based on current conditions
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-slate-300">Weather</Label>
                        <Select
                          value={riskForm.weather}
                          onValueChange={(v) => setRiskForm({ ...riskForm, weather: v })}
                        >
                          <SelectTrigger className="bg-slate-800 border-slate-700 text-white" data-testid="weather-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700">
                            {filterOptions.weather_conditions?.map((w) => (
                              <SelectItem key={w} value={w}>{w}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-slate-300">Time of Day</Label>
                        <Select
                          value={riskForm.time_of_day}
                          onValueChange={(v) => setRiskForm({ ...riskForm, time_of_day: v })}
                        >
                          <SelectTrigger className="bg-slate-800 border-slate-700 text-white" data-testid="time-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700">
                            {filterOptions.time_periods?.map((t) => (
                              <SelectItem key={t} value={t}>{t}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-slate-300">Vehicle Type</Label>
                        <Select
                          value={riskForm.vehicle_type}
                          onValueChange={(v) => setRiskForm({ ...riskForm, vehicle_type: v })}
                        >
                          <SelectTrigger className="bg-slate-800 border-slate-700 text-white" data-testid="vehicle-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700">
                            {filterOptions.vehicle_types?.map((v) => (
                              <SelectItem key={v} value={v}>{v}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-slate-300">Road Type</Label>
                        <Select
                          value={riskForm.road_type}
                          onValueChange={(v) => setRiskForm({ ...riskForm, road_type: v })}
                        >
                          <SelectTrigger className="bg-slate-800 border-slate-700 text-white" data-testid="road-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700">
                            {filterOptions.road_types?.map((r) => (
                              <SelectItem key={r} value={r}>{r}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-slate-300">Month</Label>
                        <Select
                          value={riskForm.month}
                          onValueChange={(v) => setRiskForm({ ...riskForm, month: v })}
                        >
                          <SelectTrigger className="bg-slate-800 border-slate-700 text-white" data-testid="month-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700">
                            {filterOptions.months?.map((m) => (
                              <SelectItem key={m} value={m}>{m}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-slate-300">Day of Week</Label>
                        <Select
                          value={riskForm.day_of_week}
                          onValueChange={(v) => setRiskForm({ ...riskForm, day_of_week: v })}
                        >
                          <SelectTrigger className="bg-slate-800 border-slate-700 text-white" data-testid="day-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700">
                            {filterOptions.days?.map((d) => (
                              <SelectItem key={d} value={d}>{d}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label className="text-slate-300">Speed Limit (km/h)</Label>
                      <Input
                        type="number"
                        value={riskForm.speed_limit}
                        onChange={(e) => setRiskForm({ ...riskForm, speed_limit: parseInt(e.target.value) || 60 })}
                        className="bg-slate-800 border-slate-700 text-white"
                        data-testid="speed-input"
                      />
                    </div>
                    <Button
                      onClick={handlePredictRisk}
                      disabled={predicting}
                      className="w-full bg-gradient-to-r from-cyan-500 to-teal-600 hover:from-cyan-600 hover:to-teal-700"
                      data-testid="predict-risk-btn"
                    >
                      {predicting ? (
                        <><RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Predicting...</>
                      ) : (
                        <><Activity className="w-4 h-4 mr-2" /> Predict Risk Score</>
                      )}
                    </Button>
                  </CardContent>
                </Card>

                {/* Prediction Results */}
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white">Prediction Results</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {riskPrediction ? (
                      <div className="space-y-6">
                        <div className="flex items-center justify-center">
                          <RiskGauge score={riskPrediction.risk_score} size="lg" />
                        </div>
                        <div className="text-center">
                          <Badge
                            className={`text-lg px-4 py-1 ${riskPrediction.risk_level === "Critical"
                              ? "bg-red-500"
                              : riskPrediction.risk_level === "High"
                                ? "bg-orange-500"
                                : riskPrediction.risk_level === "Moderate"
                                  ? "bg-amber-500"
                                  : "bg-green-500"
                              }`}
                          >
                            {riskPrediction.risk_level} Risk
                          </Badge>
                        </div>

                        <Separator className="bg-slate-700" />

                        <div>
                          <h4 className="text-sm font-semibold text-white mb-3">Contributing Factors</h4>
                          <div className="space-y-2">
                            {riskPrediction.contributing_factors?.map((factor, idx) => (
                              <div key={idx} className="space-y-1">
                                <div className="flex justify-between text-sm">
                                  <span className="text-slate-400">{factor.factor}</span>
                                  <span className="text-white">{factor.importance}%</span>
                                </div>
                                <Progress value={factor.importance} className="h-2 bg-slate-700" />
                              </div>
                            ))}
                          </div>
                        </div>

                        <Separator className="bg-slate-700" />

                        <div>
                          <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                            <Info className="w-4 h-4 text-cyan-500" />
                            Safety Recommendations
                          </h4>
                          <ul className="space-y-2">
                            {riskPrediction.recommendations?.map((rec, idx) => (
                              <li key={idx} className="text-sm text-slate-300 flex items-start gap-2">
                                <ChevronRight className="w-4 h-4 text-cyan-500 mt-0.5 flex-shrink-0" />
                                {rec}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-[400px] text-slate-500">
                        <Activity className="w-16 h-16 mb-4 opacity-30" />
                        <p>Select conditions and click "Predict Risk Score"</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Alerts Tab */}
            <TabsContent value="alerts" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Alerts List */}
                <div className="lg:col-span-2">
                  <Card className="bg-slate-900/50 border-slate-800">
                    <CardHeader>
                      <CardTitle className="text-white flex items-center gap-2">
                        <Bell className="w-5 h-5 text-cyan-500" />
                        Predictive Alerts
                      </CardTitle>
                      <CardDescription className="text-slate-400">
                        Real-time warnings for high-risk areas
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ScrollArea className="h-[500px]">
                        <div className="space-y-3">
                          {alerts.map((alert, idx) => (
                            <div
                              key={alert.id}
                              className={`p-4 rounded-lg border ${alert.type === "critical"
                                ? "bg-red-500/10 border-red-500/30"
                                : alert.type === "warning"
                                  ? "bg-amber-500/10 border-amber-500/30"
                                  : "bg-blue-500/10 border-blue-500/30"
                                }`}
                              data-testid={`alert-${idx}`}
                            >
                              <div className="flex items-start gap-3">
                                <div className={`p-2 rounded-lg ${alert.type === "critical"
                                  ? "bg-red-500/20"
                                  : alert.type === "warning"
                                    ? "bg-amber-500/20"
                                    : "bg-blue-500/20"
                                  }`}>
                                  {alert.type === "critical" ? (
                                    <AlertCircle className="w-5 h-5 text-red-500" />
                                  ) : alert.type === "warning" ? (
                                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                                  ) : (
                                    <Info className="w-5 h-5 text-blue-500" />
                                  )}
                                </div>
                                <div className="flex-1">
                                  <div className="flex items-center justify-between mb-1">
                                    <h4 className="font-semibold text-white text-sm">{alert.location}</h4>
                                    <Badge
                                      variant="outline"
                                      className={`text-xs ${alert.type === "critical"
                                        ? "border-red-500 text-red-500"
                                        : alert.type === "warning"
                                          ? "border-amber-500 text-amber-500"
                                          : "border-blue-500 text-blue-500"
                                        }`}
                                    >
                                      Risk: {alert.risk_score}
                                    </Badge>
                                  </div>
                                  <p className="text-sm text-slate-300">{alert.message}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </div>

                {/* Traffic Risk */}
                <div>
                  <Card className="bg-slate-900/50 border-slate-800">
                    <CardHeader>
                      <CardTitle className="text-white text-sm flex items-center gap-2">
                        <Car className="w-4 h-4 text-cyan-500" />
                        Real-Time Traffic Risk
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ScrollArea className="h-[450px]">
                        <div className="space-y-3">
                          {trafficData.map((traffic, idx) => (
                            <div key={idx} className="p-3 rounded-lg bg-slate-800/50">
                              <div className="flex items-center justify-between mb-2">
                                <p className="text-sm font-medium text-white truncate max-w-[150px]">
                                  {traffic.location}
                                </p>
                                <Badge
                                  className={`text-xs ${traffic.congestion_level > 0.7
                                    ? "bg-red-500"
                                    : traffic.congestion_level > 0.4
                                      ? "bg-amber-500"
                                      : "bg-green-500"
                                    }`}
                                >
                                  {(traffic.congestion_level * 100).toFixed(0)}%
                                </Badge>
                              </div>
                              <div className="space-y-1 text-xs text-slate-400">
                                <div className="flex justify-between">
                                  <span>Avg Speed</span>
                                  <span className="text-white">{traffic.avg_speed_kmh} km/h</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Incidents</span>
                                  <span className="text-white">{traffic.incidents_nearby}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Risk Multiplier</span>
                                  <span className={`font-medium ${traffic.risk_multiplier > 1.5 ? "text-red-400" : "text-green-400"
                                    }`}>
                                    {traffic.risk_multiplier}x
                                  </span>
                                </div>
                              </div>
                              <Progress
                                value={traffic.congestion_level * 100}
                                className="h-1 mt-2 bg-slate-700"
                              />
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>

            {/* Emergency Index Tab */}
            <TabsContent value="emergency" className="space-y-4">
              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader>
                  <CardTitle className="text-white flex items-center gap-2">
                    <Ambulance className="w-5 h-5 text-cyan-500" />
                    Emergency Response Difficulty Index
                  </CardTitle>
                  <CardDescription className="text-slate-400">
                    Areas ranked by emergency accessibility challenges
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {emergencyIndex.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-lg bg-slate-800/50 border border-slate-700"
                        data-testid={`emergency-index-${idx}`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-semibold text-white text-sm truncate max-w-[180px]">
                            {item.location}
                          </h4>
                          <div className={`text-xl font-bold ${item.difficulty_index > 7
                            ? "text-red-500"
                            : item.difficulty_index > 4
                              ? "text-amber-500"
                              : "text-green-500"
                            }`}>
                            {item.difficulty_index}
                          </div>
                        </div>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Nearest Hospital</span>
                            <span className="text-white">{item.nearest_hospital_km} km</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Road Access</span>
                            <Badge
                              variant="outline"
                              className={`text-xs ${item.road_accessibility === "Good"
                                ? "border-green-500 text-green-500"
                                : item.road_accessibility === "Moderate"
                                  ? "border-amber-500 text-amber-500"
                                  : "border-red-500 text-red-500"
                                }`}
                            >
                              {item.road_accessibility}
                            </Badge>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Traffic Density</span>
                            <span className="text-white">{item.traffic_density}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Est. Response Time</span>
                            <span className="text-cyan-400 font-medium">{item.estimated_response_time_min} min</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="trip-safety">
              <TripSafetyCalculator />
            </TabsContent>
          </Tabs>
        </div>

        <Toaster position="top-right" richColors />
      </div>
    </TooltipProvider>
  );
};

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </BrowserRouter>
      <QuickReportButton />
    </div>
  );
}

export default App;
