import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import axios from 'axios';

const TripSafetyCalculator = () => {
    const [origin, setOrigin] = useState({ lat: '', lng: '' });
    const [destination, setDestination] = useState({ lat: '', lng: '' });
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);

    const calculateSafety = async () => {
        if (!origin.lat || !origin.lng || !destination.lat || !destination.lng) {
            toast.error('Please enter both origin and destination');
            return;
        }

        setLoading(true);
        try {
            const response = await axios.post(`${process.env.REACT_APP_BACKEND_URL}/api/trip-safety`, {
                origin: [parseFloat(origin.lat), parseFloat(origin.lng)],
                destination: [parseFloat(destination.lat), parseFloat(destination.lng)]
            });
            setResult(response.data);
            toast.success('Trip safety calculated!');
        } catch (error) {
            console.error(error);
            toast.error('Failed to calculate trip safety');
        } finally {
            setLoading(false);
        }
    };

    const getRiskColor = (score) => {
        if (score < 4) return 'text-green-500';
        if (score < 7) return 'text-yellow-500';
        return 'text-red-500';
    };

    return (
        <Card className="bg-slate-900/50 border-slate-800">
            <CardHeader>
                <CardTitle className="text-white">Trip Safety Calculator</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Origin Input */}
                <div>
                    <label className="text-sm text-slate-400">Origin</label>
                    <div className="grid grid-cols-2 gap-2">
                        <Input
                            placeholder="Latitude"
                            value={origin.lat}
                            onChange={(e) => setOrigin({ ...origin, lat: e.target.value })}
                            className="bg-slate-800 border-slate-700 text-white"
                        />
                        <Input
                            placeholder="Longitude"
                            value={origin.lng}
                            onChange={(e) => setOrigin({ ...origin, lng: e.target.value })}
                            className="bg-slate-800 border-slate-700 text-white"
                        />
                    </div>
                </div>

                {/* Destination Input */}
                <div>
                    <label className="text-sm text-slate-400">Destination</label>
                    <div className="grid grid-cols-2 gap-2">
                        <Input
                            placeholder="Latitude"
                            value={destination.lat}
                            onChange={(e) => setDestination({ ...destination, lat: e.target.value })}
                            className="bg-slate-800 border-slate-700 text-white"
                        />
                        <Input
                            placeholder="Longitude"
                            value={destination.lng}
                            onChange={(e) => setDestination({ ...destination, lng: e.target.value })}
                            className="bg-slate-800 border-slate-700 text-white"
                        />
                    </div>
                </div>

                <Button
                    onClick={calculateSafety}
                    disabled={loading}
                    className="w-full bg-cyan-600 hover:bg-cyan-700"
                >
                    {loading ? 'Calculating...' : 'Calculate Trip Safety'}
                </Button>

                {/* Results */}
                {result && (
                    <div className="mt-4 p-4 bg-slate-800/50 rounded-lg space-y-3">
                        <div className="text-center">
                            <div className={`text-4xl font-bold ${getRiskColor(result.risk_score)}`}>
                                {result.risk_score}/10
                            </div>
                            <p className="text-slate-400 text-sm mt-1">Risk Score</p>
                        </div>

                        <div className="p-3 bg-slate-900/50 rounded">
                            <p className="text-white text-sm">{result.safety_message}</p>
                        </div>

                        {result.risk_factors.length > 0 && (
                            <div>
                                <p className="text-slate-400 text-xs mb-2">Risk Factors:</p>
                                <div className="flex flex-wrap gap-2">
                                    {result.risk_factors.map((factor, i) => (
                                        <span key={i} className="px-2 py-1 bg-red-500/20 text-red-400 text-xs rounded">
                                            {factor}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
};

export default TripSafetyCalculator;
