import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useQuery } from "@tanstack/react-query";
import {
  X,
  User,
  Clock,
  MapPin,
  Navigation,
  Activity,
  Download,
  FileText,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Phone,
  Eye,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  Briefcase,
  Building2,
  Target,
  Search,
  Filter,
  ImageIcon, // Changed from Image to ImageIcon
  Paperclip,
  Fuel,
  IndianRupee,
  Utensils,
  Wallet,
  Receipt,
  ZoomIn,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  FastForward,
  RotateCcw,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import api from "@/lib/api";
import { RouteReplayMap } from "@/components/tracking/RouteReplayMap";
import { ReportViewModal } from "@/components/tracking/ReportViewModal";

interface VendorContact {
  name: string;
  phone: string;
  isVerified: boolean;
}

interface TaskEntry {
  id: string;
  taskName: string;
  taskType: "Call" | "Visit" | "Follow-up" | "Issue" | "Other";
  startTime: string;
  endTime: string | null;
  status: "Pending" | "Completed" | "In Progress" | "Escalated";
  proofSubmitted: boolean;
  proofUrl?: string;
  reportData?: any;
  notes: string;
  clientName?: string;
  location?: string;
  coordinates?: { lat: number; lng: number };
  distance?: number;
  fuelExpense?: number;
  foodExpense?: number;
  vendorContact?: VendorContact;
}

interface DailyExpenses {
  foodAllowance: number;
  totalFuelExpense: number;
  totalFoodExpense: number;
  miscExpense: number;
  totalExpense: number;
}

interface EmployeeDetails {
  id: string;
  name: string;
  role: string;
  department: string;
  checkInTime: string;
  checkOutTime: string | null;
  workMode: "Field" | "Office" | "Hybrid";
  currentStatus: "Active" | "Idle" | "Offline";
  avatar?: string;
  currentLocation?: { lat: number; lng: number; address: string };
}

interface PerformanceMetrics {
  totalDistance: number;
  idleTime: number;
  planVsActual: number;
  tasksCompleted: number;
  totalTasks: number;
  avgTaskDuration: number;
  punctualityScore: number;
}

interface DailyTrackingDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeData: any;
  date: string;
}



const mockFuelReceipts: MockReceipt[] = [
  {
    id: "fuel-1",
    preview: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='280' viewBox='0 0 200 280'%3E%3Crect fill='%23fff' width='200' height='280'/%3E%3Crect fill='%23f59e0b' x='10' y='10' width='180' height='40' rx='4'/%3E%3Ctext x='100' y='38' text-anchor='middle' fill='white' font-family='Arial' font-weight='bold' font-size='16'%3EINDIAN OIL%3C/text%3E%3Ctext x='100' y='80' text-anchor='middle' fill='%23374151' font-family='Arial' font-size='12'%3EFuel Receipt%3C/text%3E%3Cline x1='20' y1='95' x2='180' y2='95' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='120' fill='%23374151' font-family='Arial' font-size='11'%3EDate: 18-Jan-2026%3C/text%3E%3Ctext x='30' y='140' fill='%23374151' font-family='Arial' font-size='11'%3ETime: 08:15 AM%3C/text%3E%3Ctext x='30' y='160' fill='%23374151' font-family='Arial' font-size='11'%3EVehicle: MP-09-XY-1234%3C/text%3E%3Cline x1='20' y1='175' x2='180' y2='175' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='200' fill='%23374151' font-family='Arial' font-size='11'%3EPetrol (5.2L)%3C/text%3E%3Ctext x='170' y='200' text-anchor='end' fill='%23374151' font-family='Arial' font-size='11'%3E₹520.00%3C/text%3E%3Cline x1='20' y1='215' x2='180' y2='215' stroke='%23374151' stroke-width='2'/%3E%3Ctext x='30' y='240' fill='%23374151' font-family='Arial' font-weight='bold' font-size='14'%3ETOTAL%3C/text%3E%3Ctext x='170' y='240' text-anchor='end' fill='%23f59e0b' font-family='Arial' font-weight='bold' font-size='14'%3E₹520.00%3C/text%3E%3Ctext x='100' y='270' text-anchor='middle' fill='%236b7280' font-family='Arial' font-size='9'%3EThank You! Visit Again%3C/text%3E%3C/svg%3E",
    amount: 520,
    vendor: "Indian Oil - Indore",
    time: "08:15 AM"
  },
  {
    id: "fuel-2",
    preview: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='280' viewBox='0 0 200 280'%3E%3Crect fill='%23fff' width='200' height='280'/%3E%3Crect fill='%2322c55e' x='10' y='10' width='180' height='40' rx='4'/%3E%3Ctext x='100' y='38' text-anchor='middle' fill='white' font-family='Arial' font-weight='bold' font-size='14'%3EHP PETROLEUM%3C/text%3E%3Ctext x='100' y='80' text-anchor='middle' fill='%23374151' font-family='Arial' font-size='12'%3EFuel Receipt%3C/text%3E%3Cline x1='20' y1='95' x2='180' y2='95' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='120' fill='%23374151' font-family='Arial' font-size='11'%3EDate: 18-Jan-2026%3C/text%3E%3Ctext x='30' y='140' fill='%23374151' font-family='Arial' font-size='11'%3ETime: 02:45 PM%3C/text%3E%3Ctext x='30' y='160' fill='%23374151' font-family='Arial' font-size='11'%3EVehicle: MP-09-XY-1234%3C/text%3E%3Cline x1='20' y1='175' x2='180' y2='175' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='200' fill='%23374151' font-family='Arial' font-size='11'%3EPetrol (1.7L)%3C/text%3E%3Ctext x='170' y='200' text-anchor='end' fill='%23374151' font-family='Arial' font-size='11'%3E₹170.00%3C/text%3E%3Cline x1='20' y1='215' x2='180' y2='215' stroke='%23374151' stroke-width='2'/%3E%3Ctext x='30' y='240' fill='%23374151' font-family='Arial' font-weight='bold' font-size='14'%3ETOTAL%3C/text%3E%3Ctext x='170' y='240' text-anchor='end' fill='%2322c55e' font-family='Arial' font-weight='bold' font-size='14'%3E₹170.00%3C/text%3E%3Ctext x='100' y='270' text-anchor='middle' fill='%236b7280' font-family='Arial' font-size='9'%3EThank You! Visit Again%3C/text%3E%3C/svg%3E",
    amount: 170,
    vendor: "HP Petroleum - Dewas",
    time: "02:45 PM"
  }
];

const mockFoodReceipts: MockReceipt[] = [
  {
    id: "food-1",
    preview: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='300' viewBox='0 0 200 300'%3E%3Crect fill='%23fff' width='200' height='300'/%3E%3Crect fill='%238b5cf6' x='10' y='10' width='180' height='45' rx='4'/%3E%3Ctext x='100' y='28' text-anchor='middle' fill='white' font-family='Arial' font-weight='bold' font-size='14'%3EKRISHI DHABA%3C/text%3E%3Ctext x='100' y='45' text-anchor='middle' fill='%23e9d5ff' font-family='Arial' font-size='10'%3EPure Veg Restaurant%3C/text%3E%3Ctext x='100' y='85' text-anchor='middle' fill='%23374151' font-family='Arial' font-size='12'%3EBill No: KD-2856%3C/text%3E%3Cline x1='20' y1='100' x2='180' y2='100' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='125' fill='%23374151' font-family='Arial' font-size='11'%3EDate: 18-Jan-2026%3C/text%3E%3Ctext x='30' y='145' fill='%23374151' font-family='Arial' font-size='11'%3ETime: 01:30 PM%3C/text%3E%3Cline x1='20' y1='160' x2='180' y2='160' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='185' fill='%23374151' font-family='Arial' font-size='11'%3EThali (Full)%3C/text%3E%3Ctext x='170' y='185' text-anchor='end' fill='%23374151' font-family='Arial' font-size='11'%3E₹80.00%3C/text%3E%3Ctext x='30' y='205' fill='%23374151' font-family='Arial' font-size='11'%3EChaas%3C/text%3E%3Ctext x='170' y='205' text-anchor='end' fill='%23374151' font-family='Arial' font-size='11'%3E₹20.00%3C/text%3E%3Cline x1='20' y1='220' x2='180' y2='220' stroke='%23374151' stroke-width='2'/%3E%3Ctext x='30' y='245' fill='%23374151' font-family='Arial' font-weight='bold' font-size='14'%3ETOTAL%3C/text%3E%3Ctext x='170' y='245' text-anchor='end' fill='%238b5cf6' font-family='Arial' font-weight='bold' font-size='14'%3E₹100.00%3C/text%3E%3Ctext x='100' y='275' text-anchor='middle' fill='%236b7280' font-family='Arial' font-size='9'%3EThank You! Jai Kisaan%3C/text%3E%3C/svg%3E",
    amount: 100,
    vendor: "Krishi Dhaba - Rau",
    time: "01:30 PM"
  },
  {
    id: "food-2",
    preview: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='300' viewBox='0 0 200 300'%3E%3Crect fill='%23fff' width='200' height='300'/%3E%3Crect fill='%23ef4444' x='10' y='10' width='180' height='45' rx='4'/%3E%3Ctext x='100' y='28' text-anchor='middle' fill='white' font-family='Arial' font-weight='bold' font-size='14'%3EMANDI CANTEEN%3C/text%3E%3Ctext x='100' y='45' text-anchor='middle' fill='%23fecaca' font-family='Arial' font-size='10'%3EKrishi Mandi, Indore%3C/text%3E%3Ctext x='100' y='85' text-anchor='middle' fill='%23374151' font-family='Arial' font-size='12'%3EBill No: MC-1124%3C/text%3E%3Cline x1='20' y1='100' x2='180' y2='100' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='125' fill='%23374151' font-family='Arial' font-size='11'%3EDate: 18-Jan-2026%3C/text%3E%3Ctext x='30' y='145' fill='%23374151' font-family='Arial' font-size='11'%3ETime: 10:00 AM%3C/text%3E%3Cline x1='20' y1='160' x2='180' y2='160' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='185' fill='%23374151' font-family='Arial' font-size='11'%3ETea x2%3C/text%3E%3Ctext x='170' y='185' text-anchor='end' fill='%23374151' font-family='Arial' font-size='11'%3E₹30.00%3C/text%3E%3Ctext x='30' y='205' fill='%23374151' font-family='Arial' font-size='11'%3ESamosa x2%3C/text%3E%3Ctext x='170' y='205' text-anchor='end' fill='%23374151' font-family='Arial' font-size='11'%3E₹40.00%3C/text%3E%3Cline x1='20' y1='220' x2='180' y2='220' stroke='%23374151' stroke-width='2'/%3E%3Ctext x='30' y='245' fill='%23374151' font-family='Arial' font-weight='bold' font-size='14'%3ETOTAL%3C/text%3E%3Ctext x='170' y='245' text-anchor='end' fill='%23ef4444' font-family='Arial' font-weight='bold' font-size='14'%3E₹70.00%3C/text%3E%3Ctext x='100' y='275' text-anchor='middle' fill='%236b7280' font-family='Arial' font-size='9'%3EThank You!%3C/text%3E%3C/svg%3E",
    amount: 70,
    vendor: "Mandi Canteen - Indore",
    time: "10:00 AM"
  },
  {
    id: "food-3",
    preview: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='300' viewBox='0 0 200 300'%3E%3Crect fill='%23fff' width='200' height='300'/%3E%3Crect fill='%2306b6d4' x='10' y='10' width='180' height='45' rx='4'/%3E%3Ctext x='100' y='28' text-anchor='middle' fill='white' font-family='Arial' font-weight='bold' font-size='14'%3EUJJAIN BHOJNALAYA%3C/text%3E%3Ctext x='100' y='45' text-anchor='middle' fill='%23cffafe' font-family='Arial' font-size='10'%3ESatvik Food%3C/text%3E%3Ctext x='100' y='85' text-anchor='middle' fill='%23374151' font-family='Arial' font-size='12'%3EBill No: UB-4521%3C/text%3E%3Cline x1='20' y1='100' x2='180' y2='100' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='125' fill='%23374151' font-family='Arial' font-size='11'%3EDate: 18-Jan-2026%3C/text%3E%3Ctext x='30' y='145' fill='%23374151' font-family='Arial' font-size='11'%3ETime: 04:15 PM%3C/text%3E%3Cline x1='20' y1='160' x2='180' y2='160' stroke='%23e5e7eb' stroke-width='1'/%3E%3Ctext x='30' y='185' fill='%23374151' font-family='Arial' font-size='11'%3EPoha%3C/text%3E%3Ctext x='170' y='185' text-anchor='end' fill='%23374151' font-family='Arial' font-size='11'%3E₹35.00%3C/text%3E%3Ctext x='30' y='205' fill='%23374151' font-family='Arial' font-size='11'%3EJalebi (250g)%3C/text%3E%3Ctext x='170' y='205' text-anchor='end' fill='%23374151' font-family='Arial' font-size='11'%3E₹45.00%3C/text%3E%3Cline x1='20' y1='220' x2='180' y2='220' stroke='%23374151' stroke-width='2'/%3E%3Ctext x='30' y='245' fill='%23374151' font-family='Arial' font-weight='bold' font-size='14'%3ETOTAL%3C/text%3E%3Ctext x='170' y='245' text-anchor='end' fill='%2306b6d4' font-family='Arial' font-weight='bold' font-size='14'%3E₹80.00%3C/text%3E%3Ctext x='100' y='275' text-anchor='middle' fill='%236b7280' font-family='Arial' font-size='9'%3EShubh Yatra!%3C/text%3E%3C/svg%3E",
    amount: 80,
    vendor: "Ujjain Bhojnalaya",
    time: "04:15 PM"
  }
];

const getStatusColor = (status: string) => {
  switch (status) {
    case "Completed":
      return "bg-success/10 text-success border-success/20";
    case "Pending":
      return "bg-warning/10 text-warning border-warning/20";
    case "In Progress":
      return "bg-primary/10 text-primary border-primary/20";
    case "Upcoming":
      return "bg-blue-500/10 text-blue-500 border-blue-500/20";
    case "Delayed":
      return "bg-orange-500/10 text-orange-500 border-orange-500/20";
    case "Escalated":
      return "bg-destructive/10 text-destructive border-destructive/20";
    default:
      return "bg-muted text-muted-foreground";
  }
};

const getTaskTypeIcon = (type: TaskEntry["taskType"]) => {
  switch (type) {
    case "Call":
      return Phone;
    case "Visit":
      return MapPin;
    case "Follow-up":
      return Activity;
    case "Issue":
      return AlertTriangle;
    default:
      return FileText;
  }
};

const getStatusIcon = (status: EmployeeDetails["currentStatus"]) => {
  switch (status) {
    case "Active":
      return "bg-success";
    case "Idle":
      return "bg-warning";
    case "Offline":
      return "bg-muted-foreground";
  }
};

export function DailyTrackingDetailModal({
  isOpen,
  onClose,
  employeeData,
  date,
}: DailyTrackingDetailModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedTask, setSelectedTask] = useState<TaskEntry | null>(null);
  const [viewingReportTask, setViewingReportTask] = useState<TaskEntry | null>(null);

  // Receipt preview state (admin view-only mode)
  const [selectedReceipt, setSelectedReceipt] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [replayProgress, setReplayProgress] = useState(0);
  const [replaySpeed, setReplaySpeed] = useState(1);
  const [currentStopIndex, setCurrentStopIndex] = useState(-1);
  const replayIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  const [realEta, setRealEta] = useState<string | null>(null);
  const [startLocationName, setStartLocationName] = useState<string>("--");
  const [endLocationName, setEndLocationName] = useState<string>("--");

  useEffect(() => {
    const tl = employeeData?.timeline;
    if (!tl || tl.length === 0 || !window.google) {
      setStartLocationName("--");
      setEndLocationName("--");
      return;
    }

    const geocoder = new window.google.maps.Geocoder();
    
    const firstEvent = tl[0];
    const sLat = firstEvent.start_lat || firstEvent.lat;
    const sLng = firstEvent.start_lng || firstEvent.lng;

    if (sLat && sLng) {
      setStartLocationName("Fetching...");
      geocoder.geocode({ location: { lat: Number(sLat), lng: Number(sLng) } }, (results, status) => {
        if (status === "OK" && results[0]) {
          const parts = results[0].formatted_address.split(',');
          setStartLocationName(parts.slice(0, 2).join(','));
        } else {
          setStartLocationName("Location not found");
        }
      });
    } else {
      setStartLocationName("--");
    }

    const lastEvent = tl[tl.length - 1];
    if (lastEvent.status === 'Completed' || lastEvent.status === 'Closed' || lastEvent.status === 'Verified' || tl.length > 1) {
      const eLat = lastEvent.end_lat || lastEvent.start_lat || lastEvent.lat;
      const eLng = lastEvent.end_lng || lastEvent.start_lng || lastEvent.lng;

      if (eLat && eLng) {
        setEndLocationName("Fetching...");
        geocoder.geocode({ location: { lat: Number(eLat), lng: Number(eLng) } }, (results, status) => {
          if (status === "OK" && results[0]) {
            const parts = results[0].formatted_address.split(',');
            setEndLocationName(parts.slice(0, 2).join(','));
          } else {
            setEndLocationName("Location not found");
          }
        });
      } else {
        setEndLocationName("--");
      }
    } else {
      setEndLocationName("--");
    }
  }, [employeeData]);

  useEffect(() => {
    const tl = employeeData?.timeline;
    if (!tl || !window.google) return;
    
    const activeMeeting = tl.find((t: any) => t.status === 'In Progress' || t.status === 'Upcoming');
    const employeeLoc = employeeData?.current_location;
    
    if (activeMeeting && employeeLoc && employeeLoc.lat && activeMeeting.lat) {
      const service = new window.google.maps.DistanceMatrixService();
      
      service.getDistanceMatrix({
        origins: [{ lat: Number(employeeLoc.lat), lng: Number(employeeLoc.lng) }],
        destinations: [{ lat: Number(activeMeeting.lat), lng: Number(activeMeeting.lng) }],
        travelMode: window.google.maps.TravelMode.DRIVING,
      }, (response, status) => {
        if (status === 'OK' && response && response.rows[0].elements[0].status === 'OK') {
          const element = response.rows[0].elements[0];
          setRealEta(`ETA: ${element.duration.text} (${element.distance.text})`);
        }
      });
    } else {
      setRealEta(null);
    }
  }, [employeeData]);

  const isLoading = false;

  const employee = employeeData ? {
    id: employeeData.employee_id,
    name: employeeData.employee_name,
    role: employeeData.role || "Employee",
    department: "Sales",
    checkInTime: employeeData.timeline?.[0] ? new Date(employeeData.timeline[0].time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "--",
    checkOutTime: (() => {
      const tl = employeeData.timeline;
      if (!tl || tl.length === 0) return null;
      const lastEvent = tl[tl.length - 1];
      
      if (lastEvent.status === 'Completed' || lastEvent.status === 'Closed' || lastEvent.status === 'Verified' || tl.length > 1) {
        if (lastEvent.end_time) {
          return new Date(lastEvent.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        return new Date(lastEvent.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      return null;
    })(),
    travelTime: (() => {
      const tl = employeeData.timeline;
      if (!tl || tl.length === 0) return "--";
      
      // Check if traveling to an active meeting
      const activeMeeting = tl.find((t: any) => t.status === 'In Progress' || t.status === 'Upcoming');
      if (activeMeeting) {
        if (realEta) return realEta; // Use Google Maps API ETA if available
        
        const dist = activeMeeting.distance_km || 0;
        if (dist > 0) {
           const etaMins = Math.round((dist / 30) * 60); // Assume 30 km/h average speed in city
           return `ETA: ~${etaMins} mins`;
        }
        const start = new Date(activeMeeting.start_time || activeMeeting.time).getTime();
        const now = new Date().getTime();
        const diffMins = Math.round((now - start) / 60000);
        return `Elapsed: ${diffMins > 0 ? diffMins : 1} mins`;
      }
      
      // If no active meeting, show last completed journey travel time
      const lastCompleted = [...tl].reverse().find((t: any) => t.status === 'Completed' || t.status === 'Closed' || t.status === 'Verified');
      if (lastCompleted) {
        const start = new Date(lastCompleted.start_time || lastCompleted.time).getTime();
        const end = lastCompleted.end_time ? new Date(lastCompleted.end_time).getTime() : start + (45 * 60000);
        const diffMins = Math.round((end - start) / 60000);
        return `${diffMins > 0 ? diffMins : 1} mins`;
      }
      return "--";
    })(),
    workMode: "Field",
    currentStatus: employeeData.status || "Offline",
    currentLocation: employeeData.current_location,
  } : {
    id: "1", name: "Unknown", role: "Unknown", department: "Unknown", checkInTime: "--", checkOutTime: null, workMode: "Field", currentStatus: "Offline", currentLocation: undefined
  } as any;

  const tasks = employeeData?.timeline?.map((t: any) => ({
    id: t.id,
    taskName: t.type === 'Meeting' ? t.site_name : `Check-in: ${t.site_name?.split(',')[0] || 'Unknown Location'}`,
    taskType: t.type,
    startTime: new Date(t.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    endTime: t.end_time ? new Date(t.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null,
    status: t.status,
    proofSubmitted: !!t.attachment_url || !!t.report_data,
    proofUrl: t.attachment_url,
    reportData: t.report_data,
    notes: t.notes || (t.client_name ? `Client: ${t.client_name}` : ''),
    clientName: t.client_name,
    distance: t.distance_km || 0,
    fuelExpense: t.fuel_cost || 0,
    fuelApproved: t.fuel_approved,
    coordinates: t.lat ? { lat: Number(t.lat), lng: Number(t.lng) } : undefined,
    isMeeting: t.type === 'Meeting'
  })) || [];

  const completedCount = tasks.filter((t: any) => t.status === 'Completed' || t.status === 'Closed').length;
  const totalCount = tasks.length;
  const actualDistance = tasks.reduce((acc: number, t: any) => acc + (t.distance || 0), 0);
  const totalFuel = tasks.reduce((acc: number, t: any) => acc + (t.fuelExpense || 0), 0);
  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const metrics = {
    totalDistance: employeeData?.total_distance || actualDistance,
    idleTime: employeeData?.timeline?.length > 0 ? Math.floor(employeeData.timeline.length * 15) : 0, // Mocked 15 mins per event
    planVsActual: completionRate,
    tasksCompleted: completedCount,
    totalTasks: totalCount,
    avgTaskDuration: completedCount > 0 ? 30 : 0, // Estimated avg minutes
    punctualityScore: completedCount > 0 ? 95 : 100, // Estimated
  };
  const dailyExpenses = {
    totalFuelExpense: totalFuel,
    foodAllowance: 0,
    totalFoodExpense: 0,
    miscExpense: 0,
    totalExpense: totalFuel
  } as any;

  // Route stops for replay animation
  const routeStops = tasks.filter((t: TaskEntry) => t.coordinates).map((task: TaskEntry, index: number) => ({
    id: task.id,
    name: task.taskName,
    location: task.location || 'Unknown',
    time: task.startTime,
    endTime: task.endTime,
    status: task.status,
    position: [
      { left: 10, top: 75 },
      { left: 30, top: 45 },
      { left: 50, top: 35 },
      { left: 70, top: 28 },
      { left: 85, top: 22 },
    ][index % 5] || { left: 50, top: 50 }, // Fallback for extra points
    distance: task.distance || 0,
  }));

  // Calculate current position based on replay progress
  const getCurrentReplayPosition = () => {
    if (routeStops.length === 0) return { left: 10, top: 75 };

    const totalStops = routeStops.length;
    const progressPerStop = 100 / totalStops;
    const currentIndex = Math.min(Math.floor(replayProgress / progressPerStop), totalStops - 1);
    const nextIndex = Math.min(currentIndex + 1, totalStops - 1);

    const stopProgress = (replayProgress % progressPerStop) / progressPerStop;

    const currentPos = routeStops[currentIndex].position;
    const nextPos = routeStops[nextIndex].position;

    return {
      left: currentPos.left + (nextPos.left - currentPos.left) * stopProgress,
      top: currentPos.top + (nextPos.top - currentPos.top) * stopProgress,
    };
  };

  // Replay controls
  const startReplay = () => {
    setIsPlaying(true);
  };

  const pauseReplay = () => {
    setIsPlaying(false);
  };

  const resetReplay = () => {
    setIsPlaying(false);
    setReplayProgress(0);
    setCurrentStopIndex(-1);
  };

  const skipToStop = (index: number) => {
    const progressPerStop = 100 / routeStops.length;
    setReplayProgress(index * progressPerStop);
    setCurrentStopIndex(index);
  };

  // Replay animation effect
  useEffect(() => {
    if (isPlaying) {
      replayIntervalRef.current = setInterval(() => {
        setReplayProgress(prev => {
          if (prev >= 100) {
            setIsPlaying(false);
            return 100;
          }
          return prev + (0.5 * replaySpeed);
        });
      }, 50);
    } else {
      if (replayIntervalRef.current) {
        clearInterval(replayIntervalRef.current);
      }
    }

    return () => {
      if (replayIntervalRef.current) {
        clearInterval(replayIntervalRef.current);
      }
    };
  }, [isPlaying, replaySpeed]);

  // Update current stop index based on progress
  useEffect(() => {
    if (routeStops.length === 0) return;
    const progressPerStop = 100 / routeStops.length;
    const newIndex = Math.min(Math.floor(replayProgress / progressPerStop), routeStops.length - 1);
    if (newIndex !== currentStopIndex) {
      setCurrentStopIndex(newIndex);
    }
  }, [replayProgress, routeStops.length, currentStopIndex]);

  const replayPosition = getCurrentReplayPosition();

  // Fetch all available dynamic form templates created by the admin
  const { data: dynamicFormTemplates } = useQuery({
    queryKey: ['admin-form-templates'],
    queryFn: async () => {
      try {
        const response = await api.get('/field-tracking/admin/form-templates/');
        return Array.isArray(response) ? response : (response.data || []);
      } catch (e) {
        console.error("Failed to fetch dynamic form templates", e);
        return [];
      }
    }
  });

  const filteredTasks = tasks.filter((task: TaskEntry) => {
    const matchesSearch =
      task.taskName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.taskType.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === "all" || task.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const loadImage = (url: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = url;
    });
  };

  const handleExport = async (format: "csv" | "pdf" | "excel") => {
    if (format === "pdf") {
      try {
        const doc = new jsPDF("p", "pt", "a4");
        const pageWidth = doc.internal.pageSize.getWidth();
        const margin = 40;
        let yPos = 40;

        const employeeLoc = employeeData?.current_location;
        const employeeName = employeeData?.employee_name || employee?.name || "Employee";

        // --- TITLE ---
        doc.setFont("helvetica", "bold");
        doc.setFontSize(20);
        doc.text("LOGICON", margin, yPos);
        
        doc.setFontSize(14);
        doc.setTextColor(100, 100, 100);
        doc.text("Daily Tracking & Activity Report", margin, yPos + 20);
        
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - margin, yPos, { align: "right" });
        yPos += 50;

        // --- EMPLOYEE INFO ---
        autoTable(doc, {
          startY: yPos,
          theme: "grid",
          headStyles: { fillColor: [41, 128, 185], textColor: 255 },
          bodyStyles: { textColor: 50 },
          head: [["Employee Name", "Role", "Department", "Date", "Check-In", "Check-Out"]],
          body: [
            [
              employeeName,
              employee?.role || "Employee",
              employee?.department || "N/A",
              date,
              employee?.checkInTime || "-",
              employee?.checkOutTime || "Active"
            ]
          ]
        });
        yPos = (doc as any).lastAutoTable.finalY + 30;

        // --- TASKS TABLE ---
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.text("Tasks & Activities Summary", margin, yPos);
        yPos += 15;

        const tasksBody = filteredTasks.map((t: any) => [
          t.taskName,
          t.taskType,
          t.status,
          t.startTime || t.time || "-",
          t.distance ? `${t.distance} km` : "-",
          t.notes || "-"
        ]);

        autoTable(doc, {
          startY: yPos,
          theme: "striped",
          headStyles: { fillColor: [52, 73, 94] },
          head: [["Task Name", "Type", "Status", "Time", "Distance", "Notes"]],
          body: tasksBody
        });
        yPos = (doc as any).lastAutoTable.finalY + 30;

        // --- DETAILED REPORTS & CHECKLISTS ---
        const tasksWithReports = filteredTasks.filter((t: any) => t.reportData);
        if (tasksWithReports.length > 0) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(14);
          doc.setTextColor(0, 0, 0);
          doc.text("Detailed Forms & Checklists", margin, yPos);
          yPos += 20;

          for (const t of tasksWithReports) {
            if (yPos > doc.internal.pageSize.getHeight() - 100) {
              doc.addPage();
              yPos = 40;
            }

            doc.setFont("helvetica", "bold");
            doc.setFontSize(11);
            doc.setTextColor(41, 128, 185);
            doc.text(`Task: ${t.taskName} (${t.taskType})`, margin, yPos);
            yPos += 10;

            let reportBody: any[] = [];
            const formatKey = (key: string) => key.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());

            const flattenObject = async (obj: any, prefix = '') => {
              for (const [key, value] of Object.entries(obj)) {
                if (key.toLowerCase() === 'data' && typeof value === 'string') {
                  try {
                    const parsed = JSON.parse(value);
                    await flattenObject(parsed, prefix);
                    continue;
                  } catch(e) {}
                }
                
                const formattedKey = prefix ? `${prefix} - ${formatKey(key)}` : formatKey(key);
                
                if (typeof value === 'object' && value !== null) {
                  if ('answer' in value || 'comment' in value) {
                    let text = [];
                    if ((value as any).answer) text.push(`Answer: ${(value as any).answer}`);
                    if ((value as any).comment) text.push(`Comment: ${(value as any).comment}`);
                    reportBody.push([formattedKey, text.join("\\n") || "-"]);
                  } else {
                    await flattenObject(value, formattedKey);
                  }
                } else {
                  if (typeof value === 'string' && (value.startsWith('{') || value.startsWith('['))) {
                     try {
                        const parsed = JSON.parse(value);
                        if (typeof parsed === 'object' && parsed !== null) {
                           await flattenObject(parsed, formattedKey);
                           continue;
                        }
                     } catch(e) {}
                  }
                  
                  if (typeof value === 'string' && value.match(/^https?:\/\/.*\.(jpg|jpeg|png|gif|webp)/i)) {
                    try {
                      const img = await loadImage(value);
                      let w = img.width;
                      let h = img.height;
                      const maxDim = 150;
                      if (w > maxDim || h > maxDim) {
                        const ratio = Math.min(maxDim/w, maxDim/h);
                        w = w * ratio;
                        h = h * ratio;
                      }
                      reportBody.push([formattedKey, { content: "", image: img, imgW: w, imgH: h, styles: { minCellHeight: h + 10 } }]);
                    } catch(e) {
                      reportBody.push([formattedKey, value]); 
                    }
                  } else {
                    reportBody.push([formattedKey, String(value || "-")]);
                  }
                }
              }
            };

            if (typeof t.reportData === 'object' && t.reportData !== null) {
              await flattenObject(t.reportData);
            } else if (typeof t.reportData === 'string') {
              try {
                const parsed = JSON.parse(t.reportData);
                await flattenObject(parsed);
              } catch(e) {
                reportBody = [["Data", String(t.reportData)]];
              }
            } else {
              reportBody = [["Data", String(t.reportData)]];
            }

            autoTable(doc, {
              startY: yPos,
              theme: "grid",
              headStyles: { fillColor: [236, 240, 241], textColor: 0 },
              head: [["Form Field / Question", "Response"]],
              body: reportBody,
              columnStyles: { 0: { fontStyle: 'bold', cellWidth: 150 } },
              didDrawCell: function(data: any) {
                if (data.column.index === 1 && data.cell.raw && data.cell.raw.image) {
                  const raw = data.cell.raw;
                  const y = data.cell.y + (data.cell.height - raw.imgH) / 2;
                  doc.addImage(raw.image, data.cell.x + 5, y, raw.imgW, raw.imgH);
                }
              }
            });
            yPos = (doc as any).lastAutoTable.finalY + 20;
          }
        }
        
        doc.save(`Logicon_Tracking_Report_${employeeName.replace(/\s+/g, '_')}_${date}.pdf`);
      } catch (err) {
        console.error("PDF export failed", err);
        alert("Failed to export PDF.");
      }
    } else {
      console.log(`Exporting as ${format}...`);
      alert(`${format.toUpperCase()} export is coming soon.`);
    }
  };

  const handleApproveProof = (taskId: string) => {
    console.log(`Approving proof for task ${taskId}`);
  };

  const handleRejectProof = (taskId: string) => {
    console.log(`Rejecting proof for task ${taskId}`);
  };

  // --- LOADING SCREEN ---
  if (isLoading && isOpen) {
    return (
      <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center">
        <div className="bg-card p-8 text-center rounded-lg shadow-xl border border-border">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-lg font-semibold">Loading Tracking Data...</p>
        </div>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="bg-card border border-border shadow-2xl overflow-hidden w-full max-w-6xl max-h-[90vh] flex flex-col rounded-xl">
              {/* Header */}
              <div className="relative px-6 py-4 border-b border-border/50 flex-shrink-0">
                <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-accent/20 opacity-50" />
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {/* Avatar */}
                    <div className="relative">
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-primary-foreground text-lg font-bold">
                        {employee.name.split(" ").map((n) => n[0]).join("")}
                      </div>
                      <span
                        className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-card ${getStatusIcon(
                          employee.currentStatus
                        )} ${employee.currentStatus === "Active" ? "animate-pulse" : ""}`}
                      />
                    </div>
                    <div>
                      <h2 className="text-xl font-display font-bold">
                        {employee.name}
                      </h2>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{employee.role}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {date}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    className="rounded-full hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X className="w-5 h-5" />
                  </Button>
                </div>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Employee Info Cards */}
                <section>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                    Employee Information
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    <Card className="bg-card/50">
                      <CardContent className="p-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                          <User className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Role</p>
                          <p className="text-sm font-medium">{employee.role}</p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Building2 className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Department
                          </p>
                          <p className="text-sm font-medium">
                            {employee.department}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-success/10 flex items-center justify-center">
                          <Clock className="w-4 h-4 text-success" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Check-in
                          </p>
                          <p className="text-sm font-medium">
                            {employee.checkInTime}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-success/10 flex items-center justify-center">
                          <MapPin className="w-4 h-4 text-success" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Check-in Location
                          </p>
                          <p className="text-sm font-medium">
                            {startLocationName}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-warning/10 flex items-center justify-center">
                          <Clock className="w-4 h-4 text-warning" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Check-out
                          </p>
                          <p className="text-sm font-medium">
                            {employee.checkOutTime || "Active"}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-warning/10 flex items-center justify-center">
                          <MapPin className="w-4 h-4 text-warning" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Check-out Location
                          </p>
                          <p className="text-sm font-medium">
                            {endLocationName}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center">
                          <Briefcase className="w-4 h-4 text-accent" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Work Mode
                          </p>
                          <p className="text-sm font-medium">
                            {employee.workMode}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                          <Navigation className="w-4 h-4 text-indigo-500" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Travel/ETA
                          </p>
                          <p className="text-sm font-medium">
                            {employee.travelTime}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-3 flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center ${employee.currentStatus === "Active"
                            ? "bg-success/10"
                            : employee.currentStatus === "Idle"
                              ? "bg-warning/10"
                              : "bg-muted"
                            }`}
                        >
                          <Activity
                            className={`w-4 h-4 ${employee.currentStatus === "Active"
                              ? "text-success"
                              : employee.currentStatus === "Idle"
                                ? "text-warning"
                                : "text-muted-foreground"
                              }`}
                          />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Status
                          </p>
                          <p className="text-sm font-medium">
                            {employee.currentStatus}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </section>

                {/* Live Location Map with Route Replay */}
                {/* <section>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                      Route Replay & Live Tracking
                    </h3>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={`text-xs ${isPlaying ? 'bg-primary/10 text-primary border-primary/20' : 'bg-muted'}`}>
                        {isPlaying ? 'Playing' : replayProgress > 0 ? 'Paused' : 'Ready'}
                      </Badge>
                    </div>
                  </div>
                  <Card className="overflow-hidden">
                    <CardContent className="p-0">
                      <div className="relative">
                        {/* Map Container */}
                {/* <div className="h-96 w-full relative overflow-hidden">
                          <RouteReplayMap 
                            apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ""}
                            routeStops={routeStops}
                            currentLocation={employee.currentLocation}
                            isPlaying={isPlaying}
                            replayProgress={replayProgress}
                          />
                        </div>
                      </div>
                      </CardContent>
                  </Card>
                </section> */}

                {/* Task / Activity Table */}
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                      Tasks & Activities
                    </h3>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          placeholder="Search tasks..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-9 h-9 w-48"
                        />
                      </div>
                      <Select
                        value={statusFilter}
                        onValueChange={setStatusFilter}
                      >
                        <SelectTrigger className="h-9 w-36">
                          <Filter className="w-4 h-4 mr-2" />
                          <SelectValue placeholder="Filter" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Status</SelectItem>
                          <SelectItem value="Completed">Completed</SelectItem>
                          <SelectItem value="Pending">Pending</SelectItem>
                          <SelectItem value="In Progress">
                            In Progress
                          </SelectItem>
                          <SelectItem value="Escalated">Escalated</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50">
                            <TableHead className="font-semibold">Task</TableHead>
                            <TableHead className="font-semibold">Type</TableHead>
                            <TableHead className="font-semibold">Time</TableHead>
                            <TableHead className="font-semibold">Distance</TableHead>
                            <TableHead className="font-semibold">Fuel Cost</TableHead>
                            <TableHead className="font-semibold">Status</TableHead>
                            <TableHead className="font-semibold">Proof</TableHead>
                            <TableHead className="font-semibold">Notes</TableHead>
                            <TableHead className="font-semibold text-right">
                              Actions
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredTasks.length === 0 ? (
                            <TableRow>
                              <TableCell
                                colSpan={10}
                                className="text-center py-8 text-muted-foreground"
                              >
                                No tasks found matching your filters
                              </TableCell>
                            </TableRow>
                          ) : (
                            filteredTasks.map((task) => {
                              const TypeIcon = getTaskTypeIcon(task.taskType);
                              return (
                                <TableRow
                                  key={task.id}
                                  className="hover:bg-muted/30 cursor-pointer transition-colors"
                                  onClick={() => setSelectedTask(task)}
                                >
                                  <TableCell>
                                    <div>
                                      <p className="font-medium">
                                        {task.taskName}
                                      </p>
                                      {task.location && (
                                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                          <MapPin className="w-3 h-3" />
                                          {task.location}
                                        </p>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex items-center gap-2">
                                      <TypeIcon className="w-4 h-4 text-primary" />
                                      <span className="text-sm">
                                        {task.taskType}
                                      </span>
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <div className="text-sm">
                                      <p>{task.startTime}</p>
                                      <p className="text-muted-foreground">
                                        {task.endTime || "Ongoing"}
                                      </p>
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex items-center gap-1.5">
                                      <Navigation className="w-3.5 h-3.5 text-primary" />
                                      <span className="text-sm font-medium">
                                        {task.distance ? `${task.distance} km` : "-"}
                                      </span>
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex items-center gap-1.5">
                                      <Fuel className="w-3.5 h-3.5 text-warning" />
                                      <span className="text-sm font-medium">
                                        {task.fuelExpense ? `₹${task.fuelExpense}` : "-"}
                                      </span>
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex items-center gap-1.5">
                                      <Utensils className="w-3.5 h-3.5 text-accent" />
                                      <span className="text-sm font-medium">
                                        {task.foodExpense ? `₹${task.foodExpense}` : "-"}
                                      </span>
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <Badge
                                      variant="outline"
                                      className={getStatusColor(task.status)}
                                    >
                                      {task.status}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>
                                    {task.proofSubmitted ? (
                                      <div className="flex items-center gap-2">
                                        {task.proofUrl ? (
                                          <div className="flex flex-col items-start gap-1 shrink-0">
                                            <div className="w-8 h-8 rounded overflow-hidden border border-border">
                                              <img src={task.proofUrl} alt="Proof" className="w-full h-full object-cover" />
                                            </div>
                                          </div>
                                        ) : (
                                          <Badge
                                            variant="outline"
                                            className="bg-success/10 text-success border-success/20 shrink-0"
                                          >
                                            <FileText className="w-3 h-3 mr-1" />
                                            Form Submitted
                                          </Badge>
                                        )}
                                      </div>
                                    ) : (
                                      <Badge
                                        variant="outline"
                                        className="bg-muted text-muted-foreground"
                                      >
                                        No
                                      </Badge>
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <p className="text-sm text-muted-foreground max-w-[200px] truncate">
                                      {task.notes}
                                    </p>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                                      {task.proofSubmitted && (
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild>
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              className="h-8 text-xs bg-primary/5 text-primary border-primary/20 hover:bg-primary/10"
                                              onClick={(e) => e.stopPropagation()}
                                            >
                                              <FileText className="w-3.5 h-3.5 mr-1.5" />
                                              View Checklists
                                              <ChevronDown className="w-3.5 h-3.5 ml-1" />
                                            </Button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent align="end">
                                            {/* Hardcoded Standard Checklists */}
                                            <DropdownMenuItem onClick={(e) => {
                                              e.stopPropagation();
                                              setViewingReportTask({ ...task, viewType: 'visit' } as any);
                                            }}>
                                              <FileText className="w-4 h-4 mr-2" />
                                              Site Visit Form
                                            </DropdownMenuItem>

                                            <DropdownMenuItem onClick={(e) => {
                                              e.stopPropagation();
                                              setViewingReportTask({ ...task, viewType: 'mom' } as any);
                                            }}>
                                              <FileText className="w-4 h-4 mr-2" />
                                              MOM Checklist
                                            </DropdownMenuItem>

                                            {/* Dynamic Custom Checklists from Form Builder */}
                                            {dynamicFormTemplates && dynamicFormTemplates.length > 0 && (
                                              <>
                                                <div className="h-px bg-border my-1 mx-2" /> {/* separator */}
                                                {dynamicFormTemplates.map((template: any) => (
                                                  <DropdownMenuItem key={template.id} onClick={(e) => {
                                                    e.stopPropagation();
                                                    setViewingReportTask({ ...task, viewType: template.id.toString() } as any);
                                                  }}>
                                                    <FileText className="w-4 h-4 mr-2" />
                                                    {template.name || template.title || `Custom Form ${template.id}`}
                                                  </DropdownMenuItem>
                                                ))}
                                              </>
                                            )}
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      )}
                                      
                                      {task.isMeeting && task.fuelApproved && (
                                        <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                                          Fuel Approved
                                        </Badge>
                                      )}

                                      {task.proofSubmitted && (
                                        <div className="flex items-center gap-1">
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-success hover:bg-success/10 hover:text-success"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleApproveProof(task.id);
                                            }}
                                            title="Approve"
                                          >
                                            <CheckCircle2 className="w-4 h-4" />
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleRejectProof(task.id);
                                            }}
                                            title="Reject"
                                          >
                                            <XCircle className="w-4 h-4" />
                                          </Button>
                                        </div>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </Card>
                </section>

                {/* Travel & Performance */}
                <section>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                    Travel & Performance
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <Navigation className="w-5 h-5 text-primary" />
                          <span className="text-2xl font-bold text-primary">
                            {metrics.totalDistance}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Total Distance (km)
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="bg-gradient-to-br from-warning/5 to-warning/10 border-warning/20">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <Fuel className="w-5 h-5 text-warning" />
                          <span className="text-2xl font-bold text-warning">
                            ₹{dailyExpenses.totalFuelExpense}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Total Fuel Cost
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="bg-gradient-to-br from-warning/5 to-warning/10 border-warning/20">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <Clock className="w-5 h-5 text-warning" />
                          <span className="text-2xl font-bold text-warning">
                            {metrics.idleTime}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Idle Time (min)
                        </p>
                      </CardContent>
                    </Card>
                    <Card
                      className={`bg-gradient-to-br ${metrics.planVsActual >= 90
                        ? "from-success/5 to-success/10 border-success/20"
                        : metrics.planVsActual >= 70
                          ? "from-warning/5 to-warning/10 border-warning/20"
                          : "from-destructive/5 to-destructive/10 border-destructive/20"
                        }`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <Target
                            className={`w-5 h-5 ${metrics.planVsActual >= 90
                              ? "text-success"
                              : metrics.planVsActual >= 70
                                ? "text-warning"
                                : "text-destructive"
                              }`}
                          />
                          <span
                            className={`text-2xl font-bold ${metrics.planVsActual >= 90
                              ? "text-success"
                              : metrics.planVsActual >= 70
                                ? "text-warning"
                                : "text-destructive"
                              }`}
                          >
                            {metrics.planVsActual}%
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Plan vs Actual
                        </p>
                        <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${metrics.planVsActual >= 90
                              ? "bg-success"
                              : metrics.planVsActual >= 70
                                ? "bg-warning"
                                : "bg-destructive"
                              }`}
                            style={{
                              width: `${Math.min(metrics.planVsActual, 100)}%`,
                            }}
                          />
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-gradient-to-br from-accent/5 to-accent/10 border-accent/20">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <Activity className="w-5 h-5 text-accent" />
                          <span className="text-2xl font-bold text-accent">
                            {metrics.tasksCompleted}/{metrics.totalTasks}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Tasks Completed
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Additional KPIs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4 mt-4">
                    <Card className="bg-card/50">
                      <CardContent className="p-4 flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground">
                            Avg Task Duration
                          </p>
                          <p className="text-lg font-semibold">
                            {metrics.avgTaskDuration} min
                          </p>
                        </div>
                        <Clock className="w-8 h-8 text-muted-foreground/30" />
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-4 flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground">
                            Punctuality Score
                          </p>
                          <p className="text-lg font-semibold">
                            {metrics.punctualityScore}%
                          </p>
                        </div>
                        <CheckCircle2 className="w-8 h-8 text-muted-foreground/30" />
                      </CardContent>
                    </Card>
                    <Card className="bg-card/50">
                      <CardContent className="p-4 flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground">
                            Completion Rate
                          </p>
                          <p className="text-lg font-semibold">
                            {Math.round(
                              (metrics.tasksCompleted / metrics.totalTasks) * 100
                            )}
                            %
                          </p>
                        </div>
                        <Target className="w-8 h-8 text-muted-foreground/30" />
                      </CardContent>
                    </Card>
                  </div>
                </section>



                {/* Report View Modal */}
                {viewingReportTask && (
                  <ReportViewModal
                    isOpen={!!viewingReportTask}
                    onClose={() => setViewingReportTask(null)}
                    reportData={viewingReportTask?.reportData}
                    siteName={viewingReportTask?.taskName || ""}
                    attachmentUrl={viewingReportTask?.proofUrl}
                    reportType={(viewingReportTask as any)?.viewType || (viewingReportTask?.taskType === 'Meeting' ? 'meeting' : 'visit')}
                    meetingDetails={viewingReportTask}
                  />
                )}

                {/* Receipt Preview Modal */}
                <AnimatePresence>
                  {selectedReceipt && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4"
                      onClick={() => setSelectedReceipt(null)}
                    >
                      <motion.div
                        initial={{ scale: 0.9 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0.9 }}
                        className="relative max-w-3xl max-h-[80vh]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <img
                          src={selectedReceipt}
                          alt="Receipt preview"
                          className="max-w-full max-h-[80vh] object-contain rounded-lg"
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="absolute top-2 right-2 bg-black/50 hover:bg-black/70 text-white rounded-full"
                          onClick={() => setSelectedReceipt(null)}
                        >
                          <X className="w-5 h-5" />
                        </Button>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-border/50 bg-muted/30 flex-shrink-0">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    {filteredTasks.length} tasks displayed • Last updated: Just
                    now
                  </p>
                  <div className="flex items-center gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm">
                          <Download className="w-4 h-4 mr-2" />
                          Export
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleExport("csv")}>
                          <FileText className="w-4 h-4 mr-2" />
                          Export as CSV
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleExport("pdf")}>
                          <FileText className="w-4 h-4 mr-2" />
                          Export as PDF
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleExport("excel")}>
                          <FileText className="w-4 h-4 mr-2" />
                          Export as Excel
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button variant="outline" size="sm" onClick={onClose}>
                      Close
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Task Detail Slide-over (when clicking a task row) */}
          <AnimatePresence>
            {selectedTask && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setSelectedTask(null)}
                  className="fixed inset-0 bg-background/50 z-[60]"
                />
                <motion.div
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ type: "spring", damping: 30, stiffness: 300 }}
                  className="fixed right-0 top-0 h-full w-full max-w-md bg-card border-l border-border shadow-2xl z-[60] overflow-y-auto"
                >
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-lg font-display font-bold">
                        Task Details
                      </h3>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setSelectedTask(null)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <p className="text-sm text-muted-foreground">
                          Task Name
                        </p>
                        <p className="font-semibold">{selectedTask.taskName}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Type</p>
                          <Badge variant="secondary">
                            {selectedTask.taskType}
                          </Badge>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">
                            Status
                          </p>
                          <Badge
                            variant="outline"
                            className={getStatusColor(selectedTask.status)}
                          >
                            {selectedTask.status}
                          </Badge>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground">
                            Start Time
                          </p>
                          <p className="font-medium">{selectedTask.startTime}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">
                            End Time
                          </p>
                          <p className="font-medium">
                            {selectedTask.endTime || "Ongoing"}
                          </p>
                        </div>
                      </div>

                      {selectedTask.location && (
                        <div>
                          <p className="text-sm text-muted-foreground">
                            Location
                          </p>
                          <p className="font-medium flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-primary" />
                            {selectedTask.location}
                          </p>
                        </div>
                      )}

                      {selectedTask.vendorContact && (
                        <div>
                          <p className="text-sm text-muted-foreground">
                            Vendor Contact
                          </p>
                          <div className="bg-muted/50 p-3 rounded-lg mt-1 space-y-2">
                            <p className="font-medium">{selectedTask.vendorContact.name}</p>
                            <div className="flex items-center gap-2">
                              <Phone className="w-4 h-4 text-primary" />
                              <span className="text-sm">{selectedTask.vendorContact.phone}</span>
                              {selectedTask.vendorContact.isVerified ? (
                                <Badge variant="outline" className="bg-success/10 text-success border-success/20 text-xs gap-1">
                                  <ShieldCheck className="w-3 h-3" />
                                  Verified
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20 text-xs gap-1">
                                  <ShieldAlert className="w-3 h-3" />
                                  Unverified
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      <div>
                        <p className="text-sm text-muted-foreground">Notes</p>
                        <p className="text-sm bg-muted/50 p-3 rounded-lg mt-1">
                          {selectedTask.notes || "No notes provided"}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm text-muted-foreground mb-2">
                          Proof Submitted
                        </p>
                        {selectedTask.proofSubmitted ? (
                          <div className="space-y-2">
                            {selectedTask.proofUrl && (
                              <div className="w-full max-h-64 overflow-hidden bg-muted rounded-lg flex items-center justify-center">
                                <img src={selectedTask.proofUrl} alt="Proof" className="w-full h-auto object-cover" />
                              </div>
                            )}

                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground italic">
                            No proof submitted for this task
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </>
      )}
    </AnimatePresence>
  );
}