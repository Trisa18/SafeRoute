import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const QuickReportButton = () => {
    const [open, setOpen] = useState(false);
    const [hazardType, setHazardType] = useState('');
    const [location, setLocation] = useState(null);
    const [loading, setLoading] = useState(false);

    const hazardTypes = [
        'Pothole',
        'Poor Lighting',
        'Blind Turn',
        'Drunk Driving Zone',
        'Flooded Area',
        'Construction Zone'
    ];

    const getCurrentLocation = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    setLocation({
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    });
                    toast.success('Location detected');
                },
                () => {
                    // Fallback on error
                    setLocation({ lat: 28.7041, lng: 77.1025 });
                    toast.info('Using default location (Geo access denied)');
                }
            );
        } else {
            // Fallback for testing/non-supported browsers
            setLocation({ lat: 28.7041, lng: 77.1025 });
            toast.info('Using default location for testing');
        }
    };

    const submitReport = async () => {
        if (!hazardType) {
            toast.error('Please select a hazard type');
            return;
        }

        if (!location) {
            toast.error('Please enable location');
            return;
        }

        setLoading(true);
        try {
            await axios.post(`${process.env.REACT_APP_BACKEND_URL}/api/quick-report`, {
                lat: location.lat,
                lng: location.lng,
                hazard_type: hazardType
            });
            toast.success('Report submitted successfully!');
            setOpen(false);
            setHazardType('');
        } catch (error) {
            console.error(error);
            toast.error('Failed to submit report');
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Button
                onClick={() => {
                    setOpen(true);
                    getCurrentLocation();
                }}
                className="fixed bottom-20 right-4 z-50 bg-red-600 hover:bg-red-700 rounded-full w-14 h-14 shadow-lg flex items-center justify-center"
            >
                <AlertTriangle className="w-6 h-6 text-white" />
            </Button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="bg-slate-900 border-slate-700 text-white">
                    <DialogHeader>
                        <DialogTitle>⚠️ Report Risk Here</DialogTitle>
                    </DialogHeader>

                    <div className="space-y-4">
                        {location && (
                            <div className="text-xs text-slate-400">
                                Location: {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
                            </div>
                        )}

                        <div>
                            <label className="text-sm text-slate-300 mb-2 block">Select Hazard Type</label>
                            <Select value={hazardType} onValueChange={setHazardType}>
                                <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                                    <SelectValue placeholder="Choose hazard type" />
                                </SelectTrigger>
                                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                                    {hazardTypes.map(type => (
                                        <SelectItem key={type} value={type} className="hover:bg-slate-700 cursor-pointer">{type}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <Button
                            onClick={submitReport}
                            disabled={loading || !location}
                            className="w-full bg-red-600 hover:bg-red-700"
                        >
                            {loading ? 'Submitting...' : 'Submit Report'}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
};

export default QuickReportButton;
