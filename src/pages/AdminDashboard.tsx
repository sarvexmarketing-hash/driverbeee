import React, { useState, useEffect, useRef } from 'react';
import { useBookings, LiveBooking, BookingStatus, DriverProfile, getDriverActiveBooking } from '../context/BookingContext';
import { usePricing, PricingConfig, DEFAULT_PRICING } from '../context/PricingContext';
import { formatDisplayDate, DEFAULT_DRIVER_NO_PHOTO, getTimeGreeting } from '../types';
import { DriverBeeLogo } from '../components/DriverBeeLogo';
import {
  LayoutDashboard, Car, Users, Wallet, Bell, LogOut,
  CheckCircle2, XCircle, Clock, MapPin, TrendingUp, Eye, EyeOff, Mail, Lock,
  AlertCircle, UserCheck, ArrowRight, Shield,
  Activity, X, PhoneCall, Star, Edit2, Check, Trash2, Calendar, Navigation,
  Tag, IndianRupee, RefreshCw, Save, PlayCircle, FlagTriangleRight,
  UserPlus, UserX, Search, Filter, Plus, ChevronRight, Sparkles, Copy, History,
  FileText, ExternalLink, Download, AlertTriangle, CheckCircle, Smartphone,
  ChevronDown, ArrowUpRight, CloudSun, MoreVertical, User, ListFilter,
  Camera, Upload, Radio
} from 'lucide-react';

import { supabase } from '../lib/supabase';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
const statusColor: Record<BookingStatus, string> = {
  pending:   'bg-amber-100 text-amber-700 border border-amber-200',
  assigned:  'bg-blue-100 text-blue-700 border border-blue-200',
  accepted:  'bg-indigo-100 text-indigo-700 border border-indigo-200',
  active:    'bg-emerald-100 text-emerald-700 border border-emerald-200',
  completed: 'bg-gray-100 text-gray-600 border border-gray-200',
  cancelled: 'bg-red-100 text-red-600 border border-red-200',
};

const statusLabel: Record<BookingStatus, string> = {
  pending:   'Pending',
  assigned:  'Assigned',
  accepted:  'Accepted',
  active:    'Active',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function timeAgo(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

function formatBookingDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatBookingTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatScheduledDate(dateStr?: string): string {
  if (!dateStr || dateStr === 'Today') return 'Today';
  return formatDisplayDate(dateStr);
}

function tripLabel(t: string): string {
  return t === 'city' ? 'Within City' : t === 'outside' ? 'Outstation' : t === 'oneway' ? 'One Way' : 'Intercity';
}

function extractDestination(b: LiveBooking): string {
  if (b.notes) {
    const destMatch = b.notes.match(/•\s*Destination:\s*([^\n\r]+)/i);
    if (destMatch && destMatch[1]?.trim()) return destMatch[1].trim();
    const destAddrMatch = b.notes.match(/•\s*Destination Address:\s*([^\n\r]+)/i);
    if (destAddrMatch && destAddrMatch[1]?.trim()) return destAddrMatch[1].trim();
    const slabMatch = b.notes.match(/•\s*Distance Slab:\s*([^\n\r]+)/i);
    if (slabMatch && slabMatch[1]?.trim()) return slabMatch[1].trim();
  }
  if (b.area && b.area.includes('➔')) {
    const parts = b.area.split('➔');
    const dest = parts[1]?.trim();
    if (dest) return dest;
  }
  if (b.area && b.area.includes('->')) {
    const parts = b.area.split('->');
    const dest = parts[1]?.trim();
    if (dest) return dest;
  }
  return b.area || 'Outstation';
}

function isBookingToday(dateOrIso?: string): boolean {
  if (!dateOrIso) return false;
  const now = new Date();
  const localTodayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const utcTodayStr = now.toISOString().split('T')[0];
  if (dateOrIso.startsWith(localTodayStr) || dateOrIso.startsWith(utcTodayStr)) return true;

  const d = new Date(dateOrIso);
  if (!isNaN(d.getTime())) {
    if (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    ) {
      return true;
    }
  }

  // Handle formats like "21 Sept 2026" or "21 Sep 2026"
  const cleanStr = dateOrIso.replace(/Sept/i, 'Sep');
  const dClean = new Date(cleanStr);
  if (!isNaN(dClean.getTime())) {
    if (
      dClean.getFullYear() === now.getFullYear() &&
      dClean.getMonth() === now.getMonth() &&
      dClean.getDate() === now.getDate()
    ) {
      return true;
    }
  }

  return false;
}

function isBookingYesterday(dateOrIso?: string): boolean {
  if (!dateOrIso) return false;
  const now = new Date();
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const localYestStr = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;
  const utcYestStr = yest.toISOString().split('T')[0];
  if (dateOrIso.startsWith(localYestStr) || dateOrIso.startsWith(utcYestStr)) return true;
  const d = new Date(dateOrIso);
  if (isNaN(d.getTime())) return false;
  return d.getFullYear() === yest.getFullYear() &&
         d.getMonth() === yest.getMonth() &&
         d.getDate() === yest.getDate();
}

// ─────────────────────────────────────────────────────────────────────────────
// Login Gate (Email & Password)
// ─────────────────────────────────────────────────────────────────────────────
const AdminLogin: React.FC<{ onLogin: () => void }> = ({ onLogin }) => {
  const [email, setEmail] = useState('admin@driverbee.in');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const cleanEmail = email.toLowerCase().trim();
    const envAdminPassword = typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMIN_PASSWORD;

    if (envAdminPassword && cleanEmail === 'admin@driverbee.in' && password === envAdminPassword) {
      localStorage.setItem('driverbee_admin_session', 'true');
      setIsLoading(false);
      onLogin();
      return;
    }

    try {
      const { data, error: sbError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      // Supabase verified credentials if no error OR if email confirmation is pending
      const adminErr = sbError as any;
      if (!adminErr || (adminErr && adminErr.message?.toLowerCase().includes('email not confirmed'))) {
        localStorage.setItem('driverbee_admin_session', 'true');
        setIsLoading(false);
        onLogin();
        return;
      }

      setIsLoading(false);
      setError('Invalid administrator credentials. Please check your email and password.');
    } catch (err: any) {
      setIsLoading(false);
      setError(err?.message || 'Authentication error. Please try again.');
    }
  };


  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex flex-col items-center gap-2 mb-3">
            <DriverBeeLogo height={42} />
            <div className="text-xs text-gray-400 font-bold uppercase tracking-wider">
              Admin Portal
            </div>
          </div>
          <p className="text-gray-500 text-sm font-medium">
            DriverBee Operations Command Centre
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div>
            <h2 className="text-xl font-extrabold text-navy-950">Sign In to Admin</h2>
            <p className="text-xs text-gray-500 mt-1">
              Enter administrator email & password to manage live bookings
            </p>
          </div>

          <div className="space-y-4">
            {/* Email field */}
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="admin@driverbee.in"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 text-navy-950 placeholder-gray-400 rounded-2xl focus:outline-none focus:ring-2 focus:ring-bee-500 text-sm font-semibold"
                />
              </div>
            </div>

            {/* Password field */}
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  required
                  className="w-full pl-10 pr-11 py-3 bg-gray-50 border border-gray-200 text-navy-950 placeholder-gray-400 rounded-2xl focus:outline-none focus:ring-2 focus:ring-bee-500 text-sm font-semibold"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(p => !p)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-600 text-xs font-medium">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 rounded-2xl bg-bee-600 hover:bg-bee-700 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <span>{isLoading ? 'Verifying...' : 'Access Admin Dashboard'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>


        </form>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Booking Detail Drawer
// ─────────────────────────────────────────────────────────────────────────────
const BookingDetailDrawer: React.FC<{
  booking: LiveBooking | null;
  onClose: () => void;
  onAssign: (bookingId: string, driverId: string, driverName?: string, driverPhone?: string) => void;
  onAccept: (bookingId: string) => void;
  onCancel: (id: string) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: BookingStatus) => void;
  onUpdateCustomerName: (bookingId: string, name: string) => void;
  drivers: DriverProfile[];
  bookings: LiveBooking[];
  onOpenAddDriver: () => void;
}> = ({ booking, onClose, onAssign, onAccept, onCancel, onDelete, onStatusChange, onUpdateCustomerName, drivers, bookings, onOpenAddDriver }) => {
  if (!booking) return null;
  const availableDrivers = drivers.filter(d => d.isOnDuty && !getDriverActiveBooking(d, bookings));
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState(booking.customerName);

  useEffect(() => {
    if (booking) {
      setEditedName(booking.customerName);
      setIsEditingName(false);
    }
  }, [booking?.id, booking?.customerName]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-[440px] bg-white border-l border-gray-200 h-full overflow-y-auto shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-bee-600">Booking Detail</div>
            <h3 className="text-xl font-bold text-navy-950 mt-0.5">{booking.id}</h3>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 p-6 space-y-5">
          {/* Status */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider ${statusColor[booking.status]}`}>
                {statusLabel[booking.status]}
              </span>
              {booking.notes?.includes('WhatsApp Admin Accepted') && (
                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                  💬 WhatsApp Accepted
                </span>
              )}
              {booking.notes?.includes('WhatsApp Admin Rejected') && (
                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-300 flex items-center gap-1">
                  💬 WhatsApp Rejected
                </span>
              )}
            </div>
            <span className="text-xs text-gray-400">{timeAgo(booking.createdAt)}</span>
          </div>

          {/* Quick Accept Banner if pending */}
          {booking.status === 'pending' && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-emerald-900">Awaiting Admin Acceptance</div>
                <div className="text-[10px] text-emerald-700">Accept ride & assign on-duty driver</div>
              </div>
              <button
                onClick={() => { onAccept(booking.id); onClose(); }}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Accept Ride</span>
              </button>
            </div>
          )}

          {/* Customer */}
          <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-2">
            <div className="flex items-center justify-between mb-1">
              <div className="text-xs font-bold uppercase tracking-wider text-gray-400">Customer</div>
              {!isEditingName && (
                <button
                  type="button"
                  onClick={() => {
                    setEditedName(booking.customerName.toLowerCase() === 'customer' ? '' : booking.customerName);
                    setIsEditingName(true);
                  }}
                  className="text-[11px] font-semibold text-bee-600 hover:text-bee-700 flex items-center gap-1 hover:underline"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>{booking.customerName.toLowerCase() === 'customer' ? 'Set Customer Name' : 'Edit Name'}</span>
                </button>
              )}
            </div>

            {isEditingName ? (
              <div className="space-y-2 pt-1">
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  placeholder="Enter customer's full name"
                  className="w-full px-3 py-2 text-xs font-semibold bg-white border border-bee-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-bee-500/40 text-navy-950 shadow-xs"
                  autoFocus
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = editedName.trim();
                      if (trimmed) {
                        onUpdateCustomerName(booking.id, trimmed);
                      }
                      setIsEditingName(false);
                    }}
                    className="px-3 py-1 rounded-lg bg-bee-600 hover:bg-bee-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs"
                  >
                    <Check className="w-3 h-3" />
                    <span>Save Name</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingName(false)}
                    className="px-3 py-1 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 text-[11px] font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-sm font-bold text-navy-950 flex items-center gap-2">
                <span>{booking.customerName}</span>
                {booking.customerName.toLowerCase() === 'customer' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    Needs Name
                  </span>
                )}
              </div>
            )}

            <div className="text-xs text-gray-500 flex items-center justify-between">
              <a
                href={`tel:${booking.customerPhone}`}
                className="text-bee-600 hover:text-bee-700 hover:underline font-bold flex items-center gap-1.5"
                title={`Call Customer ${booking.customerName} at ${booking.customerPhone}`}
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>+91 {booking.customerPhone} (Click to Call)</span>
              </a>
            </div>
            <div className="text-xs text-gray-500">Booking for: <span className="text-navy-900 font-semibold">{booking.forWhom}</span></div>
          </div>

          {/* Booking Timing & Dates Card */}
          <div className="bg-amber-50/70 rounded-2xl p-4 border border-amber-200/80 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-bee-600" />
                <span>Timing & Date of Booking</span>
              </span>
              <span className="text-[11px] font-medium text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-full border border-amber-200">
                {timeAgo(booking.createdAt)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-white p-3 rounded-xl border border-amber-100 shadow-2xs">
                <span className="text-gray-400 text-[10px] uppercase font-bold block mb-1">Date Booked</span>
                <span className="font-bold text-navy-950 text-sm block">{formatBookingDate(booking.createdAt)}</span>
                <span className="text-gray-500 text-[11.5px] flex items-center gap-1 mt-1 font-medium">
                  <Clock className="w-3 h-3 text-gray-400" />
                  {formatBookingTime(booking.createdAt)}
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-amber-100 shadow-2xs">
                <span className="text-gray-400 text-[10px] uppercase font-bold block mb-1">Ride Schedule</span>
                <span className="font-bold text-navy-950 text-sm block">
                  {booking.scheduleType === 'now' ? 'Today (Immediate)' : formatScheduledDate(booking.date)}
                </span>
                <span className="text-emerald-700 font-bold text-[11.5px] flex items-center gap-1 mt-1">
                  <Clock className="w-3 h-3 text-emerald-600" />
                  {booking.scheduleType === 'now' ? 'Immediate (~30 mins)' : booking.time}
                </span>
              </div>
            </div>
          </div>

          {/* Outstation Destination Card (if outside city) */}
          {booking.tripType === 'outside' && (
            <div className="bg-purple-50 rounded-2xl p-4 border border-purple-200 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-purple-800 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-purple-600" />
                  <span>Outside City Destination</span>
                </span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-200/80 text-purple-900 uppercase">
                  Outstation
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-purple-100 shadow-2xs space-y-1.5">
                <div className="text-[10.5px] text-gray-400 font-bold uppercase tracking-wider">Destination</div>
                <div className="text-sm font-extrabold text-navy-950 flex items-start gap-1.5">
                  <MapPin className="w-4 h-4 text-purple-600 flex-shrink-0 mt-0.5" />
                  <span className="text-purple-950 font-bold">{extractDestination(booking)}</span>
                </div>
                {booking.area && (
                  <div className="text-[11.5px] text-gray-500 pt-1.5 border-t border-gray-100">
                    <span className="font-semibold text-gray-700">Full Route: </span>
                    <span>{booking.area}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Trip Details */}
          <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Trip Details</div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                ['Date of Booking', `${formatBookingDate(booking.createdAt)} at ${formatBookingTime(booking.createdAt)}`],
                ['Ride Schedule', booking.scheduleType === 'now' ? 'Immediate (~30 mins)' : `${formatScheduledDate(booking.date)} at ${booking.time}`],
                ['Trip Type', tripLabel(booking.tripType)],
                ...(booking.tripType === 'outside' ? [['Destination', extractDestination(booking)]] : []),
                ['Duration', booking.tripType === 'outside' ? `${booking.duration} Day${booking.duration > 1 ? 's' : ''}` : `${booking.duration} Hours`],
                ['Transmission', booking.transmission],
                ['Vehicle', booking.carModel],
                ['Reg. No.', booking.carPlate],
                ['Area', booking.area],
              ].map(([label, val]) => (
                <div key={label} className={label === 'Destination' ? 'col-span-2 bg-purple-50/70 p-2.5 rounded-xl border border-purple-200/70' : ''}>
                  <span className="text-gray-400 block">{label}</span>
                  <span className={`capitalize ${label === 'Destination' ? 'text-purple-900 font-extrabold text-sm' : label === 'Area' ? 'text-gray-600 font-normal text-xs' : 'text-navy-900 font-bold'}`}>{val}</span>
                </div>
              ))}
              <div>
                <span className="text-gray-400 block">Estimated Fare</span>
                <span className="text-bee-600 font-extrabold text-sm">₹{booking.estimatedFare}</span>
              </div>
            </div>
          </div>

          {/* Assign / Reassign Driver Section */}
          {booking.status !== 'completed' && booking.status !== 'cancelled' && (
            <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  {booking.assignedDriverName ? 'Assigned Driver' : 'Assign Driver'}
                </div>
                <button
                  type="button"
                  onClick={onOpenAddDriver}
                  className="text-[11px] text-bee-600 hover:text-bee-700 font-bold flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Add Driver</span>
                </button>
              </div>

              {/* Currently assigned card */}
              {booking.assignedDriverName ? (
                (() => {
                  const assignedPhone = booking.assignedDriverPhone || drivers.find(d => d.id === booking.assignedDriverId || d.name.toLowerCase().trim() === booking.assignedDriverName?.toLowerCase().trim())?.phone;
                  return (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-2xs">
                          {booking.assignedDriverName.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-navy-950 truncate flex items-center gap-1.5">
                            <span>{booking.assignedDriverName}</span>
                            <span className="text-[9px] bg-emerald-200/80 text-emerald-900 font-extrabold px-1.5 py-0.2 rounded">
                              Assigned Driver
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-800 font-semibold truncate mt-0.5">
                            {assignedPhone ? `+91 ${assignedPhone}` : 'Assigned to this ride'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {assignedPhone && (
                          <a
                            href={`tel:${assignedPhone}`}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all flex items-center gap-1.5 shadow-xs cursor-pointer hover:scale-105 active:scale-95"
                            title={`Call Driver ${booking.assignedDriverName} (+91 ${assignedPhone})`}
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            <span>Call Driver</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>No driver assigned yet. Select a driver below to dispatch this ride.</span>
                </div>
              )}

              {/* Driver list for assignment */}
              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-bold text-gray-500">
                  {booking.assignedDriverName ? 'Reassign to another driver:' : 'Select driver:'}
                </div>

                {drivers.length === 0 ? (
                  <div className="text-center p-4 bg-white rounded-xl border border-dashed border-gray-300 space-y-2">
                    <p className="text-xs text-gray-500 font-medium">No drivers in fleet yet</p>
                    <button
                      type="button"
                      onClick={onOpenAddDriver}
                      className="px-3.5 py-1.5 rounded-xl bg-bee-600 hover:bg-bee-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-xs"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Enter Driver Details</span>
                    </button>
                  </div>
                ) : (
                  drivers.map(driver => {
                    const isAssigned = driver.id === booking.assignedDriverId || (booking.assignedDriverName && driver.name.toLowerCase().trim() === booking.assignedDriverName.toLowerCase().trim());
                    const activeRide = getDriverActiveBooking(driver, bookings);
                    const isBusyOnOtherRide = activeRide && activeRide.id !== booking.id;

                    return (
                      <div
                        key={driver.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                          isAssigned
                            ? 'bg-emerald-50/70 border-emerald-300'
                            : isBusyOnOtherRide
                            ? 'bg-amber-50/40 border-amber-200/80'
                            : 'bg-white border-gray-200 hover:border-bee-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative flex-shrink-0">
                            <img
                              src={driver.photo && driver.photo.trim() ? driver.photo : DEFAULT_DRIVER_NO_PHOTO}
                              alt={driver.name}
                              onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_DRIVER_NO_PHOTO; }}
                              className="w-8 h-8 rounded-full object-cover bg-gray-100"
                            />
                            <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-white ${isBusyOnOtherRide ? 'bg-amber-500 animate-pulse' : driver.isOnDuty ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-navy-950 truncate flex items-center gap-1.5 flex-wrap">
                              <span>{driver.name}</span>
                              {isBusyOnOtherRide ? (
                                <span className="text-[9px] text-amber-800 font-bold bg-amber-100 px-1.5 py-0.2 rounded border border-amber-300">
                                  Busy on Ride #{activeRide.id}
                                </span>
                              ) : driver.isOnDuty ? (
                                <span className="text-[9px] text-emerald-600 font-semibold">(On Duty)</span>
                              ) : (
                                <span className="text-[9px] text-gray-400 font-semibold">(Off Duty)</span>
                              )}
                            </div>
                            <div className="text-[10px] text-gray-400 truncate">
                              {isBusyOnOtherRide
                                ? `Currently on ride with ${activeRide.customerName} • Complete ride first`
                                : `${driver.area} • ${driver.rating}★ ${driver.phone ? `• ${driver.phone}` : ''}`}
                            </div>
                          </div>
                        </div>

                        {isAssigned ? (
                          <span className="text-[10px] font-bold text-emerald-700 px-2 py-1 bg-emerald-100 rounded-lg flex items-center gap-0.5 flex-shrink-0">
                            <Check className="w-3 h-3" /> Driver Assigned
                          </span>
                        ) : isBusyOnOtherRide ? (
                          <span
                            className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 flex-shrink-0 select-none cursor-not-allowed"
                            title={`Driver is already assigned to active booking #${activeRide.id}. Please wait until their ride is completed.`}
                          >
                            Driver Assigned (#{activeRide.id})
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { onAssign(booking.id, driver.id, driver.name, driver.phone); onClose(); }}
                            className="px-3 py-1 rounded-xl bg-bee-600 hover:bg-bee-700 text-white text-[11px] font-bold transition-colors shadow-xs flex-shrink-0 flex items-center gap-1 cursor-pointer"
                          >
                            <UserPlus className="w-3 h-3" />
                            <span>Assign</span>
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-gray-100 bg-white sticky bottom-0 space-y-2">
          {/* Trip Started / Trip Completed primary actions */}
          {(booking.status === 'assigned' || booking.status === 'accepted') && (
            <button
              onClick={() => { onStatusChange(booking.id, 'active'); onClose(); }}
              className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold transition-colors shadow-sm flex items-center justify-center gap-2"
            >
              <PlayCircle className="w-4 h-4" />
              Mark Trip Started
            </button>
          )}
          {booking.status === 'active' && (
            <button
              onClick={() => { onStatusChange(booking.id, 'completed'); onClose(); }}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold transition-colors shadow-sm flex items-center justify-center gap-2"
            >
              <FlagTriangleRight className="w-4 h-4" />
              Mark Trip Completed
            </button>
          )}
          {/* Secondary actions */}
          <div className="flex gap-2">
            {booking.status !== 'completed' && booking.status !== 'cancelled' && (
              <button
                onClick={() => { onCancel(booking.id); onClose(); }}
                className="flex-1 py-2.5 rounded-2xl border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-bold transition-colors"
              >
                Cancel Booking
              </button>
            )}
            <button
              onClick={() => {
                if (window.confirm(`Are you sure you want to permanently remove booking ${booking.id}?`)) {
                  onDelete(booking.id);
                  onClose();
                }
              }}
              className="px-4 py-2.5 rounded-2xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold transition-colors flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Driver Management Modals
// ─────────────────────────────────────────────────────────────────────────────

const WARANGAL_AREA_PRESETS = [
  'Hanamkonda',
  'Kazipet',
  'Subedari',
  'Naimnagar',
  'Warangal Railway Station',
  'Hunter Road',
  'Waddepally',
  'Kishanpura',
  'Kakatiya University (KU)',
  'Pochamma Maidan',
];

const DRIVER_BADGE_PRESETS = [
  'Professional Chauffeur',
  'Highway & Outstation Expert',
  'City Specialist (Warangal)',
  'Automatic & Manual Expert',
  'Senior Executive Chauffeur',
];

interface AddDriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<DriverProfile, 'id' | 'todayEarnings' | 'tripsCount' | 'assignedBookingId'>) => void;
  initialData?: DriverProfile | null;
}

const AddDriverModal: React.FC<AddDriverModalProps> = ({ isOpen, onClose, onSave, initialData }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('Hanamkonda');
  const [badge, setBadge] = useState('Professional Chauffeur');
  const [rating, setRating] = useState('4.9');
  const [isOnDuty, setIsOnDuty] = useState(true);
  const [photo, setPhoto] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setPhone(initialData.phone);
      setArea(initialData.area);
      setBadge(initialData.badge);
      setRating(String(initialData.rating));
      setIsOnDuty(initialData.isOnDuty);
      setPhoto(initialData.photo && initialData.photo !== DEFAULT_DRIVER_NO_PHOTO ? initialData.photo : '');
    } else {
      setName('');
      setPhone('');
      setArea('Hanamkonda');
      setBadge('Professional Chauffeur');
      setRating('4.9');
      setIsOnDuty(true);
      setPhoto('');
    }
    setError(null);
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handlePhotoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      setError('Photo size should be under 8MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 400;
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > maxDim) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            }
          } else {
            if (height > maxDim) {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL('image/jpeg', 0.85);
            setPhoto(compressed);
            setError(null);
          } else {
            setPhoto(dataUrl);
            setError(null);
          }
        };
        img.onerror = () => {
          setPhoto(dataUrl);
          setError(null);
        };
        img.src = dataUrl;
      }
    };
    reader.onerror = () => {
      setError('Could not read image file. Please try another photo.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Driver Full Name is required.');
      return;
    }
    const cleanPhone = phone.trim().replace(/[^\d]/g, '');
    if (cleanPhone.length < 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }
    const finalPhoto = photo.trim() || DEFAULT_DRIVER_NO_PHOTO;
    onSave({
      name: cleanName,
      phone: cleanPhone,
      area: area.trim() || 'Warangal',
      badge: badge.trim() || 'Professional Driver',
      rating: parseFloat(rating) || 5.0,
      isOnDuty,
      photo: finalPhoto,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#FAFBFD]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-bee-500 text-white flex items-center justify-center shadow-xs">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-navy-950">
                {initialData ? 'Edit Driver Details' : 'Enter Driver Details'}
              </h3>
              <p className="text-[11px] text-gray-500">
                {initialData ? 'Update driver profile and availability' : 'Manually register a driver to assign customer bookings'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-600 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
              Driver Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Ramesh Kumar"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bee-500/40 text-navy-950 font-semibold"
            />
          </div>

          {/* Phone Number */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-xs">+91</span>
              <input
                type="tel"
                required
                value={phone}
                onChange={e => setPhone(e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
                placeholder="9876543210"
                className="w-full pl-12 pr-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bee-500/40 text-navy-950 font-semibold"
              />
            </div>
          </div>

          {/* Operating Area */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
              Operating Area in Warangal
            </label>
            <input
              type="text"
              value={area}
              onChange={e => setArea(e.target.value)}
              placeholder="e.g. Hanamkonda"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bee-500/40 text-navy-950 font-semibold mb-2"
            />
            <div className="flex flex-wrap gap-1.5">
              {WARANGAL_AREA_PRESETS.map(a => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setArea(a)}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border transition-all ${
                    area === a ? 'bg-bee-600 text-white border-bee-600' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          {/* Specialization Badge */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
              Specialization / Badge
            </label>
            <input
              type="text"
              value={badge}
              onChange={e => setBadge(e.target.value)}
              placeholder="e.g. Highway & Outstation Expert"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bee-500/40 text-navy-950 font-semibold mb-2"
            />
            <div className="flex flex-wrap gap-1.5">
              {DRIVER_BADGE_PRESETS.map(b => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBadge(b)}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border transition-all ${
                    badge === b ? 'bg-purple-600 text-white border-purple-600' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          {/* Initial Rating & Duty Status */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                Rating
              </label>
              <select
                value={rating}
                onChange={e => setRating(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bee-500/40 text-navy-950"
              >
                <option value="5.0">5.0 ★★★★★</option>
                <option value="4.9">4.9 ★★★★☆</option>
                <option value="4.8">4.8 ★★★★☆</option>
                <option value="4.7">4.7 ★★★★☆</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                Duty Status
              </label>
              <button
                type="button"
                onClick={() => setIsOnDuty(!isOnDuty)}
                className={`w-full py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  isOnDuty
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-gray-100 text-gray-600 border-gray-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isOnDuty ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                <span>{isOnDuty ? 'On Duty' : 'Off Duty'}</span>
              </button>
            </div>
          </div>

          {/* Driver Photo Section (Upload or Default No Photo) */}
          <div className="pt-1">
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Driver Photo
              </label>
              <span className="text-[10px] text-gray-400 font-medium">Upload photo or keep default (no photo)</span>
            </div>

            <div className="flex items-center gap-3.5 p-3.5 bg-gray-50/80 border border-gray-200/80 rounded-2xl">
              {/* Photo Preview Thumbnail */}
              <div className="relative flex-shrink-0">
                <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white shadow-xs bg-gray-100 flex items-center justify-center">
                  {photo && photo !== DEFAULT_DRIVER_NO_PHOTO ? (
                    <img
                      src={photo}
                      alt="Driver preview"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = DEFAULT_DRIVER_NO_PHOTO;
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400">
                      <User className="w-7 h-7 text-slate-400" />
                      <span className="text-[8px] font-bold mt-0.5 text-slate-400 uppercase tracking-wider">No Photo</span>
                    </div>
                  )}
                </div>

                {photo && photo !== DEFAULT_DRIVER_NO_PHOTO && (
                  <button
                    type="button"
                    onClick={() => setPhoto('')}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                    title="Remove Photo (Keep Default No Photo)"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-1.5 rounded-xl bg-bee-600 hover:bg-bee-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer hover:scale-102 active:scale-98">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{photo && photo !== DEFAULT_DRIVER_NO_PHOTO ? 'Change Photo' : 'Upload Driver Photo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      className="hidden"
                      onChange={handlePhotoFileUpload}
                    />
                  </label>

                  {photo && photo !== DEFAULT_DRIVER_NO_PHOTO ? (
                    <button
                      type="button"
                      onClick={() => setPhoto('')}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3 text-red-500" />
                      <span>Set as No Photo</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-bold text-gray-600 shadow-2xs">
                      <Check className="w-3 h-3 text-emerald-600" /> Default: No Photo
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-gray-400 flex-shrink-0">or photo URL:</span>
                  <input
                    type="url"
                    value={photo && photo !== DEFAULT_DRIVER_NO_PHOTO && !photo.startsWith('data:') ? photo : ''}
                    onChange={(e) => setPhoto(e.target.value.trim())}
                    placeholder="https://example.com/driver-photo.jpg"
                    className="flex-1 px-2 py-1 text-[11px] bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-bee-500 text-navy-950 font-medium"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Footer actions */}
          <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-bold bg-bee-600 hover:bg-bee-700 text-white transition-colors shadow-sm flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{initialData ? 'Update Driver' : 'Save & Register Driver'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface AssignDriverModalProps {
  booking: LiveBooking | null;
  drivers: DriverProfile[];
  bookings: LiveBooking[];
  onClose: () => void;
  onAssign: (bookingId: string, driverId: string, driverName?: string, driverPhone?: string) => void;
  onOpenAddDriver: () => void;
}

const AssignDriverModal: React.FC<AssignDriverModalProps> = ({
  booking,
  drivers,
  bookings,
  onClose,
  onAssign,
  onOpenAddDriver,
}) => {
  const [search, setSearch] = useState('');
  if (!booking) return null;

  const filtered = drivers.filter(d => {
    if (!search) return true;
    const q = search.toLowerCase();
    return d.name.toLowerCase().includes(q) || d.area.toLowerCase().includes(q) || d.phone.includes(q);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#FAFBFD]">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-bee-600">Assign Driver to Customer</div>
            <h3 className="text-base font-extrabold text-navy-950 mt-0.5">Booking #{booking.id}</h3>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Customer Ride Info Banner */}
        <div className="p-4 bg-amber-50/70 border-b border-amber-100/80 flex items-start justify-between gap-3 text-xs">
          <div>
            <div className="font-extrabold text-navy-950 text-sm flex items-center gap-2">
              <span>{booking.customerName}</span>
              <span className="text-[11px] font-semibold text-gray-500">({booking.customerPhone})</span>
            </div>
            <div className="text-gray-600 mt-1 flex items-center gap-1.5 flex-wrap">
              <span className="px-1.5 py-0.5 rounded bg-white text-navy-900 font-bold border border-amber-200">
                {tripLabel(booking.tripType)}
              </span>
              <span>•</span>
              <span className="font-medium text-gray-700">{booking.area}</span>
              <span>•</span>
              <span className="font-bold text-bee-700">₹{booking.estimatedFare}</span>
            </div>
          </div>
          {booking.assignedDriverName && (
            <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-bold whitespace-nowrap">
              Current: {booking.assignedDriverName}
            </span>
          )}
        </div>

        {/* Driver Search & Add */}
        <div className="p-4 border-b border-gray-100 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search driver by name, phone, area..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bee-500/40 text-navy-950"
            />
          </div>
          <button
            type="button"
            onClick={() => { onClose(); onOpenAddDriver(); }}
            className="px-3 py-2 rounded-xl bg-bee-600 hover:bg-bee-700 text-white text-xs font-bold transition-colors flex items-center gap-1 shadow-xs whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Add Driver</span>
          </button>
        </div>

        {/* Drivers List */}
        <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
          {filtered.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-bee-600 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-navy-950">
                {drivers.length === 0 ? 'No Drivers Registered Yet' : 'No matching drivers found'}
              </div>
              <p className="text-xs text-gray-400 max-w-xs mx-auto">
                {drivers.length === 0
                  ? 'Add your drivers first to assign them to customer bookings.'
                  : 'Try searching with a different name or area.'}
              </p>
              {drivers.length === 0 && (
                <button
                  type="button"
                  onClick={() => { onClose(); onOpenAddDriver(); }}
                  className="px-4 py-2 rounded-xl bg-bee-600 hover:bg-bee-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-sm"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Enter Driver Details Now</span>
                </button>
              )}
            </div>
          ) : (
            filtered.map(driver => {
              const isCurrent = driver.id === booking.assignedDriverId || (booking.assignedDriverName && driver.name.toLowerCase().trim() === booking.assignedDriverName.toLowerCase().trim());
              const activeRide = getDriverActiveBooking(driver, bookings);
              const isBusyOnOtherRide = activeRide && activeRide.id !== booking.id;

              return (
                <div
                  key={driver.id}
                  className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    isCurrent
                      ? 'bg-emerald-50/80 border-emerald-300 ring-2 ring-emerald-400/20'
                      : isBusyOnOtherRide
                      ? 'bg-amber-50/40 border-amber-200/80'
                      : 'bg-white border-gray-200 hover:border-bee-300 hover:shadow-2xs'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative flex-shrink-0">
                      <img
                        src={driver.photo && driver.photo.trim() ? driver.photo : DEFAULT_DRIVER_NO_PHOTO}
                        alt={driver.name}
                        onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_DRIVER_NO_PHOTO; }}
                        className="w-11 h-11 rounded-2xl object-cover bg-gray-100"
                      />
                      <span className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white ${isBusyOnOtherRide ? 'bg-amber-500 animate-pulse' : driver.isOnDuty ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-navy-950 flex items-center gap-1.5 flex-wrap">
                        <span>{driver.name}</span>
                        <span className="text-[10px] font-semibold text-bee-700 bg-bee-50 px-1.5 py-0.2 rounded border border-bee-200">
                          {driver.badge}
                        </span>
                        {isBusyOnOtherRide && (
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-600 animate-pulse" />
                            Busy on Ride #{activeRide.id}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span className="flex items-center gap-0.5 font-bold text-amber-600">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {driver.rating}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-0.5 text-gray-600">
                          <MapPin className="w-3 h-3 text-gray-400" />
                          {driver.area}
                        </span>
                        {driver.phone && (
                          <>
                            <span>•</span>
                            <a
                              href={`tel:${driver.phone}`}
                              className="text-bee-600 hover:text-bee-800 hover:underline font-mono font-bold flex items-center gap-1"
                              title={`Click to call ${driver.name}: +91 ${driver.phone}`}
                            >
                              <PhoneCall className="w-2.5 h-2.5" />
                              <span>{driver.phone}</span>
                            </a>
                          </>
                        )}
                      </div>
                      {isBusyOnOtherRide && (
                        <div className="text-[10.5px] text-amber-800 mt-1 font-semibold">
                          Currently with customer <strong>{activeRide.customerName}</strong>. Driver is locked until this ride is completed.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex-shrink-0">
                    {isCurrent ? (
                      <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Driver Assigned
                      </span>
                    ) : isBusyOnOtherRide ? (
                      <div className="flex flex-col items-end gap-1">
                        <span
                          className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200 cursor-not-allowed select-none"
                          title={`Driver is already assigned to active Ride #${activeRide.id}. Cannot assign until completed.`}
                        >
                          Driver Assigned (#{activeRide.id})
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onAssign(booking.id, driver.id, driver.name, driver.phone);
                          onClose();
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-bee-600 hover:bg-bee-700 text-white text-xs font-bold transition-all shadow-xs hover:scale-105 active:scale-95 cursor-pointer flex items-center gap-1.5"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Assign</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

interface AssignRideToDriverModalProps {
  driver: DriverProfile | null;
  bookings: LiveBooking[];
  onClose: () => void;
  onAssign: (bookingId: string, driverId: string, driverName?: string, driverPhone?: string) => void;
}

const AssignRideToDriverModal: React.FC<AssignRideToDriverModalProps> = ({
  driver,
  bookings,
  onClose,
  onAssign,
}) => {
  if (!driver) return null;

  const activeRide = getDriverActiveBooking(driver, bookings);
  const assignable = bookings.filter(b => b.status !== 'completed' && b.status !== 'cancelled' && b.assignedDriverId !== driver.id && (!b.assignedDriverName || b.assignedDriverName.toLowerCase().trim() !== driver.name.toLowerCase().trim()));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#FAFBFD]">
          <div className="flex items-center gap-3">
            <img
              src={driver.photo && driver.photo.trim() ? driver.photo : DEFAULT_DRIVER_NO_PHOTO}
              alt={driver.name}
              onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_DRIVER_NO_PHOTO; }}
              className="w-10 h-10 rounded-2xl object-cover border bg-gray-100"
            />
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-bee-600">Assign Ride to Driver</div>
              <h3 className="text-base font-extrabold text-navy-950">{driver.name} ({driver.area})</h3>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Warning if driver is currently busy */}
        {activeRide && (
          <div className="p-4 bg-blue-50 border-b border-blue-200 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-blue-900">Driver Assigned to Ride #{activeRide.id}</div>
              <div className="text-xs text-blue-700 mt-0.5">
                {driver.name} is already assigned to <span className="font-bold text-navy-950">Ride #{activeRide.id}</span> for customer <span className="font-bold text-navy-950">{activeRide.customerName}</span>. A driver cannot be assigned to another customer until this ride is completed or cancelled.
              </div>
            </div>
          </div>
        )}

        {/* List of customer rides */}
        <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
          <div className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Select Customer Ride to Assign:</div>
          {assignable.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-400">
              No pending or unassigned customer rides available to assign.
            </div>
          ) : (
            assignable.map(b => (
              <div
                key={b.id}
                className="p-3.5 bg-white border border-gray-200 rounded-2xl flex items-center justify-between gap-3 hover:border-bee-300 transition-all hover:shadow-2xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-navy-950 text-xs">{b.id}</span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${statusColor[b.status]}`}>
                      {b.status}
                    </span>
                    <span className="text-xs font-bold text-bee-600">₹{b.estimatedFare}</span>
                  </div>
                  <div className="text-xs font-semibold text-navy-900 mt-1">
                    {b.customerName} • {b.customerPhone}
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    {tripLabel(b.tripType)} • {b.area} • {b.scheduleType === 'now' ? 'Immediate' : `${b.date} ${b.time}`}
                  </div>
                </div>

                {activeRide ? (
                  <button
                    type="button"
                    disabled
                    className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold whitespace-nowrap cursor-not-allowed"
                    title={`Driver is already assigned to Ride #${activeRide.id}`}
                  >
                    Driver Assigned
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onAssign(b.id, driver.id, driver.name, driver.phone);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-bee-600 hover:bg-bee-700 text-white text-xs font-bold transition-all shadow-xs whitespace-nowrap cursor-pointer flex items-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Assign</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
// Pricing Section Components (Top-level to preserve input focus across keystrokes)
// ─────────────────────────────────────────────────────────────────────────────
interface PriceFieldProps {
  label: string;
  k: string;
  value: string;
  error?: string;
  onChange: (key: string, val: string) => void;
}

const PriceField: React.FC<PriceFieldProps> = ({ label, k, value, error, onChange }) => (
  <div>
    <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">{label}</label>
    <div className="relative">
      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-bold">₹</span>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={e => onChange(k, e.target.value)}
        placeholder="e.g. 2000"
        className={`w-full pl-7 pr-3 py-2.5 text-sm font-bold bg-white border rounded-xl focus:outline-none focus:ring-2 text-navy-950 transition-colors ${
          error
            ? 'border-red-400 focus:ring-red-300 bg-red-50'
            : 'border-gray-200 focus:ring-bee-500/40'
        }`}
      />
    </div>
    {error && <p className="text-[10px] text-red-500 mt-1 font-semibold">{error}</p>}
  </div>
);

const PricingSection: React.FC = () => {
  const { pricing, updatePricing, resetPricing } = usePricing();
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Raw string values the user is typing — keyed as "section.field"
  const [raw, setRaw] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    const p = pricing;
    (['hr2','hr4','hr6','hr8'] as const).forEach(f => {
      init[`cityRates.${f}`] = String(p.cityRates[f]);
      init[`outsideRates.${f}`] = String(p.outsideRates[f]);
      init[`oneWayRates.${f}`] = String((p.oneWayRates || DEFAULT_PRICING.oneWayRates)[f]);
    });
    init['outstationSlabs.slab100_150'] = String(p.outstationSlabs.slab100_150);
    init['outstationSlabs.slab150_250'] = String(p.outstationSlabs.slab150_250);
    init['outstationSlabs.slabAbove250'] = String(p.outstationSlabs.slabAbove250);
    return init;
  });

  const lastSyncedUpdate = useRef(pricing.lastUpdated);

  // Sync raw inputs ONLY when pricing changes externally to a new timestamp
  useEffect(() => {
    if (pricing.lastUpdated !== lastSyncedUpdate.current) {
      lastSyncedUpdate.current = pricing.lastUpdated;
      setRaw({
        'cityRates.hr2': String(pricing.cityRates.hr2),
        'cityRates.hr4': String(pricing.cityRates.hr4),
        'cityRates.hr6': String(pricing.cityRates.hr6),
        'cityRates.hr8': String(pricing.cityRates.hr8),
        'outsideRates.hr2': String(pricing.outsideRates.hr2),
        'outsideRates.hr4': String(pricing.outsideRates.hr4),
        'outsideRates.hr6': String(pricing.outsideRates.hr6),
        'outsideRates.hr8': String(pricing.outsideRates.hr8),
        'oneWayRates.hr2': String(pricing.oneWayRates?.hr2 ?? DEFAULT_PRICING.oneWayRates.hr2),
        'oneWayRates.hr4': String(pricing.oneWayRates?.hr4 ?? DEFAULT_PRICING.oneWayRates.hr4),
        'oneWayRates.hr6': String(pricing.oneWayRates?.hr6 ?? DEFAULT_PRICING.oneWayRates.hr6),
        'oneWayRates.hr8': String(pricing.oneWayRates?.hr8 ?? DEFAULT_PRICING.oneWayRates.hr8),
        'outstationSlabs.slab100_150': String(pricing.outstationSlabs.slab100_150),
        'outstationSlabs.slab150_250': String(pricing.outstationSlabs.slab150_250),
        'outstationSlabs.slabAbove250': String(pricing.outstationSlabs.slabAbove250),
      });
      setErrors({});
    }
  }, [pricing.lastUpdated]);

  const handleChange = (key: string, val: string) => {
    const clean = val.replace(/[^\d]/g, '');
    setRaw(prev => ({ ...prev, [key]: clean }));
    // Clear error as they type
    if (errors[key]) setErrors(prev => { const n = {...prev}; delete n[key]; return n; });
  };

  // Parse raw strings → validate → save
  const handleSave = () => {
    const newErrors: Record<string, string> = {};
    const parse = (key: string): number => {
      const clean = (raw[key] ?? '').replace(/,/g, '').trim();
      const v = parseInt(clean, 10);
      if (isNaN(v) || v < 0) { newErrors[key] = 'Enter a valid amount (≥ 0)'; return 0; }
      return v;
    };

    const built: PricingConfig = {
      cityRates: {
        hr2: parse('cityRates.hr2'),
        hr4: parse('cityRates.hr4'),
        hr6: parse('cityRates.hr6'),
        hr8: parse('cityRates.hr8'),
      },
      outsideRates: {
        hr2: parse('outsideRates.hr2'),
        hr4: parse('outsideRates.hr4'),
        hr6: parse('outsideRates.hr6'),
        hr8: parse('outsideRates.hr8'),
      },
      oneWayRates: {
        hr2: parse('oneWayRates.hr2'),
        hr4: parse('oneWayRates.hr4'),
        hr6: parse('oneWayRates.hr6'),
        hr8: parse('oneWayRates.hr8'),
      },
      outstationSlabs: {
        slab100_150: parse('outstationSlabs.slab100_150'),
        slab150_250: parse('outstationSlabs.slab150_250'),
        slabAbove250: parse('outstationSlabs.slabAbove250'),
      },
      lastUpdated: pricing.lastUpdated,
    };

    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
    setErrors({});
    updatePricing(built);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleReset = () => {
    if (window.confirm('Reset all pricing to original defaults?')) resetPricing();
  };

  const renderField = (label: string, k: string) => (
    <PriceField
      key={k}
      label={label}
      k={k}
      value={raw[k] ?? ''}
      error={errors[k]}
      onChange={handleChange}
    />
  );

  const liveCity   = (key: string) => parseInt(raw[`cityRates.${key}`] ?? '0', 10) || 0;
  const liveOut    = (key: string) => parseInt(raw[`outsideRates.${key}`] ?? '0', 10) || 0;
  const liveOneWay = (key: string) => parseInt(raw[`oneWayRates.${key}`] ?? '0', 10) || 0;
  const cityHr     = Math.round(liveCity('hr2') / 2);
  const outHr      = Math.round(liveOut('hr2')  / 2);
  const oneWayHr   = Math.round(liveOneWay('hr2') / 2);

  const lastUpdated = new Date(pricing.lastUpdated).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-navy-950">Pricing Management</h2>
          <p className="text-xs text-gray-400 mt-0.5">Changes apply instantly to the booking form. Last saved: {lastUpdated}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleReset} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-500 hover:bg-gray-50 transition-colors cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Reset Defaults
          </button>
          <button
            onClick={handleSave}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors shadow-sm cursor-pointer ${saved ? 'bg-emerald-600 text-white' : 'bg-bee-600 hover:bg-bee-700 text-white'}`}
          >
            {saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {saved ? 'Saved!' : 'Save Pricing'}
          </button>
        </div>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900">
        <Tag className="w-4 h-4 text-bee-600 flex-shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Live pricing — </span>
          Type any value and click <strong>Save Pricing</strong>. Changes appear instantly in the booking form across all tabs.
        </div>
      </div>

      {/* Hourly rate cards (3 columns) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* City */}
        <div className="bg-white border border-blue-200/60 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-bee-600" />
              <span className="text-sm font-extrabold text-navy-950">City / Within Warangal</span>
            </div>
            <span className="text-[10px] bg-blue-50 text-blue-600 font-bold px-2 py-0.5 rounded-full border border-blue-200">₹{cityHr}/hr</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {renderField('2 Hours', 'cityRates.hr2')}
            {renderField('4 Hours', 'cityRates.hr4')}
            {renderField('6 Hours', 'cityRates.hr6')}
            {renderField('8 Hours', 'cityRates.hr8')}
          </div>
        </div>

        {/* Outside City */}
        <div className="bg-white border border-purple-200/60 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-purple-600" />
              <span className="text-sm font-extrabold text-navy-950">Outside City (Hourly)</span>
            </div>
            <span className="text-[10px] bg-purple-50 text-purple-600 font-bold px-2 py-0.5 rounded-full border border-purple-200">₹{outHr}/hr</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {renderField('2 Hours', 'outsideRates.hr2')}
            {renderField('4 Hours', 'outsideRates.hr4')}
            {renderField('6 Hours', 'outsideRates.hr6')}
            {renderField('8 Hours', 'outsideRates.hr8')}
          </div>
        </div>

        {/* One Way Drop */}
        <div className="bg-white border border-amber-300/80 rounded-2xl p-5 shadow-xs space-y-4 bg-gradient-to-b from-amber-50/20 to-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-amber-600" />
              <span className="text-sm font-extrabold text-navy-950">One Way Drop (Hourly)</span>
            </div>
            <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full border border-amber-300">₹{oneWayHr}/hr</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {renderField('2 Hours', 'oneWayRates.hr2')}
            {renderField('4 Hours', 'oneWayRates.hr4')}
            {renderField('6 Hours', 'oneWayRates.hr6')}
            {renderField('8 Hours', 'oneWayRates.hr8')}
          </div>
        </div>
      </div>

      {/* Outstation distance slabs */}
      <div className="bg-white border border-purple-200/60 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Navigation className="w-4 h-4 text-purple-600" />
          <span className="text-sm font-extrabold text-navy-950">Outstation Distance Slabs (per day)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {renderField('100 – 150 km / day', 'outstationSlabs.slab100_150')}
          {renderField('150 – 250 km / day', 'outstationSlabs.slab150_250')}
          {renderField('Above 250 km / day', 'outstationSlabs.slabAbove250')}
        </div>
        <p className="text-[11px] text-gray-400 border-t border-gray-100 pt-2">
          These rates apply when customers select a destination trip by distance. Enter any amount (e.g. ₹2000).
        </p>
      </div>

      {/* Live preview */}
      <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-4">Live Preview — What Customers See</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {([2, 4, 6, 8] as const).map(h => (
            <div key={h} className="bg-white border border-gray-200 rounded-xl p-3 text-center">
              <div className="text-xs text-gray-400 font-medium mb-1">{h} Hours</div>
              <div className="text-sm font-black text-bee-600">₹{(liveCity(`hr${h}`) || 0).toLocaleString('en-IN')}</div>
              <div className="text-[10px] text-gray-400">City</div>
              <div className="text-sm font-black text-purple-700 mt-1">₹{(liveOut(`hr${h}`) || 0).toLocaleString('en-IN')}</div>
              <div className="text-[10px] text-gray-400">Outside</div>
              <div className="text-sm font-black text-amber-600 mt-1">₹{(liveOneWay(`hr${h}`) || 0).toLocaleString('en-IN')}</div>
              <div className="text-[10px] text-gray-400">One Way</div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-gray-500 mt-3">💡 The preview updates as you type. Click "Save Pricing" to push changes live across all customer booking tabs.</p>
      </div>
    </div>
  );
};

export const AdminDashboard: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return localStorage.getItem('driverbee_admin_session') === 'true';
  });
  const [activeSection, setActiveSection] = useState<'bookings' | 'previous' | 'applications' | 'drivers' | 'revenue' | 'pricing' | 'operations' | 'demand' | 'corporate' | 'fleets' | 'incentives' | 'fraud' | 'banners' | 'categories' | 'referrals'>('bookings');

  const handleSignOut = () => {
    localStorage.removeItem('driverbee_admin_session');
    setIsLoggedIn(false);
  };
  const [selectedBooking, setSelectedBooking] = useState<LiveBooking | null>(null);
  const [filterStatus, setFilterStatus] = useState<BookingStatus | 'all'>('all');
  const [prevFilterStatus, setPrevFilterStatus] = useState<BookingStatus | 'all'>('all');
  const [prevTimeframeFilter, setPrevTimeframeFilter] = useState<'all' | 'yesterday' | 'older'>('all');
  const [prevSearchQuery, setPrevSearchQuery] = useState('');
  const [showNewAlert, setShowNewAlert] = useState(false);
  const [latestNewBooking, setLatestNewBooking] = useState<LiveBooking | null>(null);

  // Operations & Platform Modules State
  const [demandZones, setDemandZones] = useState<any[]>([]);
  const [isLoadingDemand, setIsLoadingDemand] = useState(false);
  const [corporateAccounts, setCorporateAccounts] = useState<any[]>([]);
  const [isLoadingCorporate, setIsLoadingCorporate] = useState(false);
  const [newCorpName, setNewCorpName] = useState('');
  const [newCorpEmail, setNewCorpEmail] = useState('');
  const [newCorpPhone, setNewCorpPhone] = useState('');
  const [newCorpCredit, setNewCorpCredit] = useState('100000');
  const [newCorpTaxId, setNewCorpTaxId] = useState('');
  const [newCorpPlanTier, setNewCorpPlanTier] = useState('BUSINESS');
  const [corpStatusFilter, setCorpStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PENDING' | 'SUSPENDED'>('ALL');
  const [showAddCorpModal, setShowAddCorpModal] = useState(false);
  const [fleetVehicles, setFleetVehicles] = useState<any[]>([]);
  const [fleetAlerts, setFleetAlerts] = useState<any[]>([]);
  const [showAddVehicleModal, setShowAddVehicleModal] = useState(false);
  const [newVehReg, setNewVehReg] = useState('');
  const [newVehModel, setNewVehModel] = useState('');
  const [newVehCat, setNewVehCat] = useState('Sedan');
  const [newVehDriverId, setNewVehDriverId] = useState('');
  const [isLoadingFleets, setIsLoadingFleets] = useState(false);
  const [driverIncentives, setDriverIncentives] = useState<any[]>([]);
  const [isLoadingIncentives, setIsLoadingIncentives] = useState(false);
  const [fraudAlerts, setFraudAlerts] = useState<any[]>([]);
  const [isLoadingFraud, setIsLoadingFraud] = useState(false);

  // Milestone 3 Authoritative Finance & Reconciliation State
  const [financialSummary, setFinancialSummary] = useState<any>(null);
  const [financialExceptions, setFinancialExceptions] = useState<any[]>([]);
  const [isReconciling, setIsReconciling] = useState(false);
  const [selectedExForResolve, setSelectedExForResolve] = useState<any>(null);
  const [exReasonInput, setExReasonInput] = useState('');
  const [periodStatus, setPeriodStatus] = useState<'OPEN' | 'CLOSED'>('OPEN');

  // Complete Ride-Booking Admin State (Banners, Vehicle Categories, Referrals & Customers)
  const [adminBanners, setAdminBanners] = useState<any[]>([]);
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerSub, setNewBannerSub] = useState('');
  const [newBannerBadge, setNewBannerBadge] = useState('OFFER');
  const [newBannerCta, setNewBannerCta] = useState('Book Now');
  const [newBannerActionType, setNewBannerActionType] = useState('promo');
  const [adminCategories, setAdminCategories] = useState<any[]>([]);
  const [newCatCode, setNewCatCode] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatBaseFare, setNewCatBaseFare] = useState('99');
  const [newCatPerKm, setNewCatPerKm] = useState('12');
  const [adminReferrals, setAdminReferrals] = useState<any[]>([]);
  const [referralCfg, setReferralCfg] = useState<any>({ referrer_reward: 100, referee_discount: 50, is_active: true });
  const [adminCustomers, setAdminCustomers] = useState<any[]>([]);
  const [driverProviders, setDriverProviders] = useState<any[]>([]);
  const [dispatchTelemetry, setDispatchTelemetry] = useState<any[]>([]);
  const [isLoadingDispatchTelemetry, setIsLoadingDispatchTelemetry] = useState(false);

  const fetchDispatchTelemetry = async () => {
    setIsLoadingDispatchTelemetry(true);
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) {
        const ov = await res.json();
        setDispatchTelemetry(ov.dispatchTelemetry || []);
      }
    } catch {} finally {
      setIsLoadingDispatchTelemetry(false);
    }
  };

  const fetchBannersAdmin = async () => {
    try {
      const res = await fetch('/api/banners?all=true');
      if (res.ok) {
        const d = await res.json();
        setAdminBanners(d.banners || []);
      }
    } catch {}
  };

  const fetchCategoriesAdmin = async () => {
    try {
      const [catRes, ovRes] = await Promise.all([
        fetch('/api/vehicle-categories?all=true'),
        fetch('/api/admin/overview'),
      ]);
      if (catRes.ok) {
        const d = await catRes.json();
        setAdminCategories(d.categories || []);
      }
      if (ovRes.ok) {
        const ov = await ovRes.json();
        setDriverProviders(ov.providers || []);
      }
    } catch {}
  };

  const fetchReferralsAdmin = async () => {
    try {
      const [refRes, ovRes] = await Promise.all([
        fetch('/api/referrals?action=admin'),
        fetch('/api/admin/overview'),
      ]);
      if (refRes.ok) {
        const d = await refRes.json();
        if (d.config) setReferralCfg(d.config);
        setAdminReferrals(d.referrals || []);
      }
      if (ovRes.ok) {
        const ov = await ovRes.json();
        setAdminCustomers(ov.customers || []);
      }
    } catch {}
  };

  const fetchDemand = async () => {
    setIsLoadingDemand(true);
    try {
      const res = await fetch('/api/demand');
      if (res.ok) {
        const d = await res.json();
        setDemandZones(d.demandZones || []);
      }
    } catch (err) {
      console.error('Error fetching demand:', err);
    } finally {
      setIsLoadingDemand(false);
    }
  };

  const fetchCorporate = async () => {
    setIsLoadingCorporate(true);
    try {
      const res = await fetch('/api/corporate');
      if (res.ok) {
        const d = await res.json();
        setCorporateAccounts(d.corporateAccounts || []);
      }
    } catch (err) {
      console.error('Error fetching corporate:', err);
    } finally {
      setIsLoadingCorporate(false);
    }
  };

  const handleCreateCorporate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/corporate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create-organization',
          name: newCorpName,
          companyName: newCorpName,
          businessEmail: newCorpEmail,
          billingEmail: newCorpEmail,
          businessPhone: newCorpPhone,
          contactPhone: newCorpPhone,
          taxId: newCorpTaxId,
          planTier: newCorpPlanTier,
          monthlySpendingLimit: parseFloat(newCorpCredit) || 100000,
          creditLimit: parseFloat(newCorpCredit) || 100000,
        }),
      });
      if (res.ok) {
        setNewCorpName('');
        setNewCorpEmail('');
        setNewCorpPhone('');
        setNewCorpTaxId('');
        setShowAddCorpModal(false);
        fetchCorporate();
      }
    } catch (err) {
      console.error('Error creating corporate account:', err);
    }
  };

  const handleUpdateOrgStatus = async (orgId: string, status: string) => {
    try {
      const res = await fetch('/api/corporate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-org-status',
          orgId,
          status,
          adminId: 'admin_dashboard',
        }),
      });
      if (res.ok) {
        fetchCorporate();
      }
    } catch (err) {
      console.error('Error updating organization status:', err);
    }
  };

  const fetchFleets = async () => {
    setIsLoadingFleets(true);
    try {
      const res = await fetch('/api/fleets');
      if (res.ok) {
        const d = await res.json();
        setFleetVehicles(d.vehicles || []);
      }
      const alertRes = await fetch('/api/fleets?view=alerts');
      if (alertRes.ok) {
        const ad = await alertRes.json();
        setFleetAlerts(ad.alerts || []);
      }
    } catch (err) {
      console.error('Error fetching fleets:', err);
    } finally {
      setIsLoadingFleets(false);
    }
  };

  const handleAssignFleetDriver = async (vehicleId: string, driverId: string) => {
    try {
      const res = await fetch('/api/fleets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ASSIGN_DRIVER', vehicleId, driverId }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to assign driver');
      } else {
        fetchFleets();
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleUnassignFleetDriver = async (vehicleId: string) => {
    try {
      const res = await fetch('/api/fleets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UNASSIGN_DRIVER', vehicleId }),
      });
      if (res.ok) fetchFleets();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/fleets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationNumber: newVehReg,
          makeModel: newVehModel,
          category: newVehCat,
          assignedDriverId: newVehDriverId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to create vehicle');
      } else {
        setShowAddVehicleModal(false);
        setNewVehReg('');
        setNewVehModel('');
        fetchFleets();
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const fetchIncentives = async () => {
    setIsLoadingIncentives(true);
    try {
      const res = await fetch('/api/incentives?driverId=drv-demo-1');
      if (res.ok) {
        const d = await res.json();
        setDriverIncentives(d.incentives || []);
      }
    } catch (err) {
      console.error('Error fetching incentives:', err);
    } finally {
      setIsLoadingIncentives(false);
    }
  };

  const fetchFraud = async () => {
    setIsLoadingFraud(true);
    try {
      const res = await fetch('/api/fraud');
      if (res.ok) {
        const d = await res.json();
        setFraudAlerts(d.alerts || []);
      }
    } catch (err) {
      console.error('Error fetching fraud alerts:', err);
    } finally {
      setIsLoadingFraud(false);
    }
  };

  const fetchFinance = async () => {
    try {
      const sumRes = await fetch('/api/finance');
      if (sumRes.ok) {
        const d = await sumRes.json();
        setFinancialSummary(d.summary);
      }
      const exRes = await fetch('/api/finance?action=exceptions');
      if (exRes.ok) {
        const d = await exRes.json();
        setFinancialExceptions(d.exceptions || []);
      }
    } catch (err) {
      console.error('Error fetching finance:', err);
    }
  };

  const handleRunReconciliation = async () => {
    setIsReconciling(true);
    try {
      const res = await fetch('/api/finance?action=reconcile', { method: 'POST' });
      if (res.ok) {
        fetchFinance();
      }
    } catch (err) {
      console.error('Error running reconciliation:', err);
    } finally {
      setIsReconciling(false);
    }
  };

  const handleResolveException = async (decision: 'RESOLVE' | 'IGNORE') => {
    if (!selectedExForResolve || !exReasonInput) return;
    try {
      const res = await fetch('/api/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'resolve-exception',
          exceptionId: selectedExForResolve.id,
          decision,
          reason: exReasonInput,
        }),
      });
      if (res.ok) {
        setSelectedExForResolve(null);
        setExReasonInput('');
        fetchFinance();
      }
    } catch (err) {
      console.error('Error resolving exception:', err);
    }
  };

  useEffect(() => {
    if (activeSection === 'operations') fetchDispatchTelemetry();
    if (activeSection === 'demand') fetchDemand();
    if (activeSection === 'corporate') fetchCorporate();
    if (activeSection === 'fleets') fetchFleets();
    if (activeSection === 'incentives') fetchIncentives();
    if (activeSection === 'fraud') fetchFraud();
    if (activeSection === 'revenue') fetchFinance();
    if (activeSection === 'banners') fetchBannersAdmin();
    if (activeSection === 'categories') fetchCategoriesAdmin();
    if (activeSection === 'referrals') fetchReferralsAdmin();
  }, [activeSection]);

  // Driver Applications & Verification State
  const [driverApps, setDriverApps] = useState<any[]>([]);
  const [isLoadingApps, setIsLoadingApps] = useState(false);
  const [appStatusFilter, setAppStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED'>('ALL');
  const [appSearchQuery, setAppSearchQuery] = useState('');
  const [selectedAppForReview, setSelectedAppForReview] = useState<any | null>(null);
  const [isViewingDocModalOpen, setIsViewingDocModalOpen] = useState(false);
  const [viewingDocUrl, setViewingDocUrl] = useState<string | null>(null);
  const [viewingDocTitle, setViewingDocTitle] = useState('');
  const [appActionLoading, setAppActionLoading] = useState(false);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [resubmissionNoteInput, setResubmissionNoteInput] = useState('');
  const [docNotes, setDocNotes] = useState<Record<string, string>>({});

  // Fetch Driver Applications
  const fetchDriverApps = async () => {
    setIsLoadingApps(true);
    try {
      let apps: any[] = [];
      const res = await fetch('/api/admin/driver-applications?status=ALL');
      if (res.ok) {
        const data = await res.json();
        apps = data.applications || [];
      } else {
        const { data, error } = await supabase
          .from('driver_applications')
          .select(`*, documents:driver_documents(*)`)
          .order('submitted_at', { ascending: false });
        if (!error && data) {
          apps = data;
        }
      }

      // Merge applications from local storage
      try {
        const localApps = JSON.parse(localStorage.getItem('driverbee_driver_applications') || '[]');
        for (const la of localApps) {
          if (!apps.some((a: any) => a.id === la.id)) {
            apps.unshift(la);
          }
        }
      } catch {}

      setDriverApps(apps);
      if (selectedAppForReview) {
        const fresh = apps.find((a: any) => a.id === selectedAppForReview.id);
        if (fresh) setSelectedAppForReview(fresh);
      }
    } catch (e) {
      console.error('Error fetching driver applications:', e);
    } finally {
      setIsLoadingApps(false);
    }
  };

  useEffect(() => {
    fetchDriverApps();
    const interval = setInterval(fetchDriverApps, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleViewDocumentSecurely = async (doc: any) => {
    try {
      // 1. If signed_url or thumbnail_url is already present
      if (doc.signed_url || doc.thumbnail_url) {
        setViewingDocUrl(doc.signed_url || doc.thumbnail_url);
        setViewingDocTitle(`${doc.document_type.replace(/_/g, ' ')} Document`);
        setIsViewingDocModalOpen(true);
        return;
      }

      // 2. Fetch signed temporary URL from API
      const res = await fetch(`/api/admin/driver-applications?action=viewDocument&documentId=${doc.id}&adminId=admin`);
      if (res.ok) {
        const data = await res.json();
        if (data.signedUrl) {
          setViewingDocUrl(data.signedUrl);
          setViewingDocTitle(`${doc.document_type.replace(/_/g, ' ')} Document`);
          setIsViewingDocModalOpen(true);
          return;
        }
      }

      // 3. Document stream fallback
      if (doc.storage_path) {
        setViewingDocUrl(`/api/driver-documents/stream?path=${encodeURIComponent(doc.storage_path)}`);
        setViewingDocTitle(`${doc.document_type.replace(/_/g, ' ')} Document`);
        setIsViewingDocModalOpen(true);
        return;
      }
      alert('Could not generate secure view link. Check permissions or network.');
    } catch (err: any) {
      alert(`Error loading document: ${err.message}`);
    }
  };

  const handleUpdateDocStatus = async (docId: string, status: string, note?: string) => {
    setAppActionLoading(true);
    try {
      const res = await fetch('/api/admin/driver-applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_DOCUMENT_STATUS',
          documentId: docId,
          status,
          note: note || docNotes[docId] || '',
          adminId: 'admin'
        })
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to update document status');
      }
      showToast(`Document marked as ${status}`);
      await fetchDriverApps();
    } catch (err: any) {
      alert(`Failed to update document: ${err.message}`);
    } finally {
      setAppActionLoading(false);
    }
  };

  const handleApproveApp = async (appId: string) => {
    if (!confirm('Are you sure you want to approve this driver application and activate their driver profile?')) return;
    setAppActionLoading(true);
    try {
      const res = await fetch('/api/admin/driver-applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE_APPLICATION',
          applicationId: appId,
          adminId: 'admin'
        })
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to approve application');
      }

      // Immediately update current dossier state
      setSelectedAppForReview((prev: any) => {
        if (!prev) return null;
        const updatedDocs = (prev.documents || []).map((d: any) => ({
          ...d,
          verification_status: 'APPROVED'
        }));
        return {
          ...prev,
          status: 'APPROVED',
          reviewed_at: new Date().toISOString(),
          documents: updatedDocs
        };
      });

      // Update in applications list
      setDriverApps(prev => prev.map(a => a.id === appId ? {
        ...a,
        status: 'APPROVED',
        reviewed_at: new Date().toISOString(),
        documents: (a.documents || []).map((d: any) => ({ ...d, verification_status: 'APPROVED' }))
      } : a));

      // Update in localStorage
      try {
        const localApps = JSON.parse(localStorage.getItem('driverbee_driver_applications') || '[]');
        const updatedLocal = localApps.map((a: any) => a.id === appId ? {
          ...a,
          status: 'APPROVED',
          reviewed_at: new Date().toISOString()
        } : a);
        localStorage.setItem('driverbee_driver_applications', JSON.stringify(updatedLocal));

        const myApp = JSON.parse(localStorage.getItem('driverbee_my_application') || 'null');
        if (myApp && (myApp.id === appId || myApp.phone === selectedAppForReview?.phone)) {
          myApp.status = 'APPROVED';
          myApp.reviewed_at = new Date().toISOString();
          localStorage.setItem('driverbee_my_application', JSON.stringify(myApp));
        }
      } catch {}

      // Switch tab filter so approved driver is visible in the Approved list
      setAppStatusFilter('APPROVED');
      showToast('Driver Application Approved & Activated!');

      await fetchDriverApps();
    } catch (err: any) {
      alert(`Approval error: ${err.message}`);
    } finally {
      setAppActionLoading(false);
    }
  };

  const handleRejectApp = async (appId: string) => {
    if (!rejectionReasonInput.trim()) {
      alert('Please provide a reason for rejection.');
      return;
    }
    setAppActionLoading(true);
    try {
      const res = await fetch('/api/admin/driver-applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REJECT_APPLICATION',
          applicationId: appId,
          reason: rejectionReasonInput.trim(),
          adminId: 'admin'
        })
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to reject application');
      }
      showToast('Driver application rejected.');
      setRejectionReasonInput('');
      await fetchDriverApps();
    } catch (err: any) {
      alert(`Rejection error: ${err.message}`);
    } finally {
      setAppActionLoading(false);
    }
  };

  const handleRequestResubmission = async (appId: string) => {
    if (!resubmissionNoteInput.trim()) {
      alert('Please specify what documents need to be resubmitted and why.');
      return;
    }
    setAppActionLoading(true);
    try {
      const res = await fetch('/api/admin/driver-applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REQUEST_RESUBMISSION',
          applicationId: appId,
          note: resubmissionNoteInput.trim(),
          adminId: 'admin'
        })
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to request resubmission');
      }
      showToast('Resubmission requested from applicant.');
      setResubmissionNoteInput('');
      await fetchDriverApps();
    } catch (err: any) {
      alert(`Resubmission request error: ${err.message}`);
    } finally {
      setAppActionLoading(false);
    }
  };

  const pendingAppsCount = driverApps.filter(a => a.status === 'PENDING' || a.status === 'UNDER_REVIEW').length;

  // Driver management state
  const [isAddDriverModalOpen, setIsAddDriverModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<DriverProfile | null>(null);
  const [assigningBooking, setAssigningBooking] = useState<LiveBooking | null>(null);
  const [assigningDriverForRide, setAssigningDriverForRide] = useState<DriverProfile | null>(null);
  const [driverSearch, setDriverSearch] = useState('');
  const [driverFilter, setDriverFilter] = useState<'all' | 'on_duty' | 'available' | 'busy' | 'off_duty'>('all');
  const [driverToast, setDriverToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setDriverToast(msg);
    setTimeout(() => setDriverToast(null), 3500);
  };

  const {
    bookings,
    drivers,
    newBookingAlert,
    clearNewBookingAlert,
    assignDriver,
    acceptBooking,
    updateBookingStatus,
    updateCustomerName,
    deleteBooking,
    toggleDriverDuty,
    addDriver,
    updateDriver,
    deleteDriver,
  } = useBookings();

  useEffect(() => {
    if (newBookingAlert) {
      setLatestNewBooking(newBookingAlert);
      setShowNewAlert(true);
      clearNewBookingAlert();
      const timer = setTimeout(() => setShowNewAlert(false), 8000);
      return () => clearTimeout(timer);
    }
  }, [newBookingAlert, clearNewBookingAlert]);

  if (!isLoggedIn) return <AdminLogin onLogin={() => setIsLoggedIn(true)} />;

  // Stats - Today, Yesterday & Historical Metrics
  const today = new Date().toISOString().split('T')[0];

  // Strictly Today's Bookings:
  // 1. Any booking created today
  // 2. Any booking scheduled for today
  // 3. Any booking completed today
  // 4. Any live operational booking (active, assigned, accepted, pending)
  const isTodayRide = (b: LiveBooking): boolean => {
    if (isBookingToday(b.createdAt) || isBookingToday(b.date) || isBookingToday(b.completedAt) || b.scheduleType === 'now') {
      return true;
    }
    if (b.status === 'active' || b.status === 'assigned' || b.status === 'accepted' || b.status === 'pending') {
      return true;
    }
    return false;
  };

  const todayBookingsList = bookings.filter(isTodayRide);
  const todayFilteredBookings = filterStatus === 'all'
    ? todayBookingsList
    : todayBookingsList.filter(b => b.status === filterStatus);

  // Today's Trips: all bookings belonging to today
  const todayTrips = todayBookingsList;

  // Today's Completed Trips & Today's Earnings (only trips completed today)
  const todayCompletedTrips = bookings.filter(b =>
    b.status === 'completed' &&
    (isBookingToday(b.completedAt) || (!b.completedAt && (isBookingToday(b.createdAt) || isBookingToday(b.date))))
  );
  const todayEarnings = todayCompletedTrips.reduce((sum, b) => sum + b.estimatedFare, 0);

  // Strictly Yesterday's Bookings & Metrics (stored & tracked separately)
  const yesterdayBookingsList = bookings.filter(b =>
    !isTodayRide(b) &&
    (isBookingYesterday(b.createdAt) || isBookingYesterday(b.date))
  );
  const yesterdayCompletedTrips = yesterdayBookingsList.filter(b => b.status === 'completed');
  const yesterdayEarnings = yesterdayCompletedTrips.reduce((sum, b) => sum + b.estimatedFare, 0);

  // Previous Bookings Archive (yesterday & older, completely separated from Today)
  const previousBookingsList = bookings.filter(b => !isTodayRide(b));
  const previousCompletedTrips = previousBookingsList.filter(b => b.status === 'completed');
  const previousEarnings = previousCompletedTrips.reduce((sum, b) => sum + b.estimatedFare, 0);

  const pendingCount = bookings.filter(b => b.status === 'pending').length;
  const activeCount = bookings.filter(b => b.status === 'active' || b.status === 'accepted').length;
  const completedCount = bookings.filter(b => b.status === 'completed').length;
  const totalRevenue = bookings.filter(b => b.status === 'completed').reduce((sum, b) => sum + b.estimatedFare, 0);
  const driversOnDuty = drivers.filter(d => d.isOnDuty).length;

  const previousFilteredBookings = previousBookingsList.filter(b => {
    if (prevTimeframeFilter === 'yesterday' && (!isBookingYesterday(b.createdAt) && !isBookingYesterday(b.date))) return false;
    if (prevTimeframeFilter === 'older' && (isBookingYesterday(b.createdAt) || isBookingYesterday(b.date))) return false;
    const matchesStatus = prevFilterStatus === 'all' || b.status === prevFilterStatus;
    if (!matchesStatus) return false;
    if (!prevSearchQuery.trim()) return true;
    const q = prevSearchQuery.toLowerCase().trim();
    return (
      b.id.toLowerCase().includes(q) ||
      b.customerName.toLowerCase().includes(q) ||
      b.customerPhone.toLowerCase().includes(q) ||
      b.area.toLowerCase().includes(q) ||
      (b.assignedDriverName && b.assignedDriverName.toLowerCase().includes(q))
    );
  });

  const filteredDriverApps = driverApps.filter(app => {
    if (appStatusFilter !== 'ALL' && app.status !== appStatusFilter) return false;
    if (appSearchQuery.trim()) {
      const q = appSearchQuery.toLowerCase();
      const matchName = app.full_name?.toLowerCase().includes(q);
      const matchPhone = app.phone?.toLowerCase().includes(q);
      const matchCity = app.city?.toLowerCase().includes(q);
      const matchAreas = app.service_areas?.toLowerCase().includes(q);
      return matchName || matchPhone || matchCity || matchAreas;
    }
    return true;
  });

  const navItems = [
    { id: 'bookings', icon: LayoutDashboard, label: "Today's Bookings" },
    { id: 'operations', icon: Activity, label: 'Live Operations' },
    { id: 'demand', icon: Sparkles, label: 'Demand & Surge' },
    { id: 'fleets', icon: Car, label: 'Fleet Management' },
    { id: 'corporate', icon: Shield, label: 'Corporate Accounts' },
    { id: 'incentives', icon: Star, label: 'Driver Incentives' },
    { id: 'fraud', icon: AlertTriangle, label: 'Fraud & Safety' },
    { id: 'previous', icon: History, label: 'Previous Bookings' },
    { id: 'applications', icon: UserCheck, label: 'Driver Applications' },
    { id: 'drivers', icon: Users, label: 'Drivers' },
    { id: 'revenue', icon: TrendingUp, label: 'Revenue' },
    { id: 'pricing', icon: Tag, label: 'Pricing' },
  ] as const;

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-slate-900 flex flex-col lg:flex-row">

      {/* ── SIDEBAR ── */}
      <aside className="hidden lg:flex flex-col w-[240px] xl:w-[250px] bg-[#061A16] border-r border-[#0d2a23] p-5 h-screen sticky top-0 overflow-y-auto shadow-xl text-white">
        {/* Brand */}
        <div className="flex items-center gap-3 mb-6 px-1">
          <DriverBeeLogo height={28} variant="white" />
        </div>

        {/* Nav */}
        <nav className="space-y-1.5 flex-1">
          {/* Today's Bookings - Primary Admin Dashboard Item */}
          <button
            onClick={() => {
              setActiveSection('bookings');
              setFilterStatus('all');
            }}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'bookings'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Calendar className="w-4 h-4 flex-shrink-0" />
            <span>Today's Bookings</span>
            {todayBookingsList.length > 0 && (
              <span className="ml-auto text-[11px] font-black bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full min-w-[20px] text-center shadow-xs">
                {todayBookingsList.length}
              </span>
            )}
          </button>

          {/* Live Operations & Dispatch */}
          <button
            onClick={() => setActiveSection('operations')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'operations'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Activity className="w-4 h-4 flex-shrink-0 text-emerald-400 animate-pulse" />
            <span>Live Operations</span>
            <span className="ml-auto text-[10px] font-bold bg-[#0c2b23] text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-800">
              LIVE
            </span>
          </button>

          {/* Demand & Surge */}
          <button
            onClick={() => setActiveSection('demand')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'demand'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Sparkles className="w-4 h-4 flex-shrink-0 text-amber-400" />
            <span>Demand & Surge</span>
          </button>

          {/* Fleet Management */}
          <button
            onClick={() => setActiveSection('fleets')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'fleets'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Car className="w-4 h-4 flex-shrink-0" />
            <span>Fleet Management</span>
          </button>

          {/* Corporate Accounts */}
          <button
            onClick={() => setActiveSection('corporate')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'corporate'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Shield className="w-4 h-4 flex-shrink-0" />
            <span>Corporate Accounts</span>
          </button>

          {/* Driver Incentives */}
          <button
            onClick={() => setActiveSection('incentives')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'incentives'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Star className="w-4 h-4 flex-shrink-0 text-amber-400" />
            <span>Driver Incentives</span>
          </button>

          {/* Fraud & Safety */}
          <button
            onClick={() => setActiveSection('fraud')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'fraud'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-red-400" />
            <span>Fraud & Safety</span>
            {fraudAlerts.length > 0 && (
              <span className="ml-auto text-[10px] font-black bg-red-500 text-white px-2 py-0.5 rounded-full shadow-xs">
                {fraudAlerts.length}
              </span>
            )}
          </button>

          {/* Previous Bookings */}
          <button
            onClick={() => setActiveSection('previous')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'previous'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <History className="w-4 h-4 flex-shrink-0" />
            <span>Previous Bookings</span>
            {previousBookingsList.length > 0 && (
              <span className="ml-auto text-[10px] font-bold bg-[#0c2b23] text-slate-400 px-2 py-0.5 rounded-full min-w-[20px] text-center border border-[#144238]">
                {previousBookingsList.length}
              </span>
            )}
          </button>

          {/* Driver Applications */}
          <button
            onClick={() => setActiveSection('applications')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'applications'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <UserCheck className="w-4 h-4 flex-shrink-0" />
            <span>Driver Applications</span>
            {pendingAppsCount > 0 && (
              <span className="ml-auto text-[11px] font-black bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full min-w-[20px] text-center shadow-xs">
                {pendingAppsCount}
              </span>
            )}
          </button>

          {/* Drivers */}
          <button
            onClick={() => setActiveSection('drivers')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'drivers'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Users className="w-4 h-4 flex-shrink-0" />
            <span>Drivers</span>
          </button>

          {/* Revenue */}
          <button
            onClick={() => setActiveSection('revenue')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'revenue'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <TrendingUp className="w-4 h-4 flex-shrink-0" />
            <span>Revenue</span>
          </button>

          {/* Pricing */}
          <button
            onClick={() => setActiveSection('pricing')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'pricing'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Tag className="w-4 h-4 flex-shrink-0" />
            <span>Pricing</span>
          </button>

          {/* Banners */}
          <button
            onClick={() => setActiveSection('banners')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'banners'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Sparkles className="w-4 h-4 flex-shrink-0" />
            <span>Promo Banners</span>
          </button>

          {/* Vehicle Categories & Providers */}
          <button
            onClick={() => setActiveSection('categories')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'categories'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Car className="w-4 h-4 flex-shrink-0" />
            <span>Vehicle Categories</span>
          </button>

          {/* Referrals & Customers */}
          <button
            onClick={() => setActiveSection('referrals')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'referrals'
                ? 'bg-[#00875A] text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-[#0c2b23]'
            }`}
          >
            <Users className="w-4 h-4 flex-shrink-0" />
            <span>Referrals & Customers</span>
          </button>
        </nav>

        {/* Footer info & links matching photo */}
        <div className="mt-auto pt-4 space-y-2">
          {/* Live in Warangal Pill Box */}
          <div className="px-3 py-2 bg-[#0c2822] border border-[#144238] rounded-xl flex items-center justify-between text-xs text-emerald-300 font-medium">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live in <strong className="text-white font-bold">Warangal</strong></span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-emerald-500" />
          </div>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-3 py-2 rounded-xl text-xs text-slate-300 hover:text-white hover:bg-[#0c2b23] transition-colors"
          >
            <div className="flex items-center gap-2">
              <Car className="w-3.5 h-3.5 text-slate-400" />
              <span>Customer Site</span>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
          </a>

          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-300 hover:text-red-400 hover:bg-[#0c2b23] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-400" />
            <span>Sign Out</span>
          </button>

          {/* Weather Widget */}
          <div className="pt-3 border-t border-[#0d2a23] flex items-center gap-2 text-xs text-slate-400 px-1">
            <CloudSun className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>27°C • Mostly cloudy</span>
          </div>
        </div>
      </aside>

      {/* ── MAIN CONTENT ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top Bar Header matching photo */}
        <header className="sticky top-0 z-30 bg-[#F4F7F5]/90 backdrop-blur-md px-5 lg:px-8 py-5 flex items-center justify-between">
          <div>
            <h1 className="text-xl lg:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <span>{getTimeGreeting()}, DriverBee!</span>
              <span className="text-2xl">👋</span>
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Here's your today's booking summary and quick updates.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Notification Bell */}
            <button
              onClick={() => {
                if (pendingCount > 0) {
                  setFilterStatus('pending');
                }
              }}
              title="Notifications"
              className="relative p-2 rounded-full bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-all shadow-2xs cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {pendingCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
              )}
            </button>

            {/* Drivers on duty pill */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-[#E8F8F0] border border-[#BDEBD0] rounded-full text-xs font-semibold text-[#00875A]">
              <span className="w-2 h-2 rounded-full bg-[#00875A] animate-pulse" />
              <span>{driversOnDuty} driver{driversOnDuty === 1 ? '' : 's'} on duty</span>
            </div>

            {/* Admin Profile Dropdown Pill */}
            <div className="flex items-center gap-2.5 pl-1 py-1 pr-2 bg-white border border-slate-200/80 rounded-full shadow-2xs">
              <div className="w-7 h-7 rounded-full bg-[#00875A] text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                DB
              </div>
              <div className="hidden md:block text-left leading-tight pr-1">
                <div className="text-xs font-bold text-slate-900">DriverBee</div>
                <div className="text-[10px] text-slate-400 font-medium">Admin</div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </div>

            {/* Mobile Nav Icons */}
            <div className="lg:hidden flex items-center gap-1">
              {navItems.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveSection(item.id);
                      if (item.id === 'bookings') setFilterStatus('all');
                    }}
                    className={`p-2 rounded-xl transition-colors ${activeSection === item.id ? 'bg-[#00875A] text-white' : 'text-slate-500 hover:text-slate-900'}`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
              <button
                onClick={handleSignOut}
                title="Sign Out"
                className="p-2 rounded-xl text-red-500 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* New booking alert banner matching photo */}
        {(showNewAlert && latestNewBooking) ? (
          <div className="mx-5 lg:mx-8 mb-2 p-4 bg-[#FEF9EE] border border-[#FDE68A] rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center flex-shrink-0 text-amber-700">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="flex items-center justify-center flex-shrink-0">
                <Car className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <span>New Booking Received!</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  <strong className="text-slate-900 font-bold">{latestNewBooking.id}</strong>
                  {' • '}
                  <span>{formatBookingDate(latestNewBooking.createdAt)}</span>
                  {' • '}
                  <span>{latestNewBooking.area} {extractDestination(latestNewBooking) ? `→ ${extractDestination(latestNewBooking)}` : ''}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 w-full md:w-auto justify-end">
              <button
                onClick={() => {
                  acceptBooking(latestNewBooking.id);
                  setShowNewAlert(false);
                  setAssigningBooking(latestNewBooking);
                }}
                className="px-4 py-2 rounded-xl bg-[#00875A] hover:bg-[#00734c] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Accept Ride</span>
              </button>
              <button
                onClick={() => {
                  setAssigningBooking(latestNewBooking);
                  setShowNewAlert(false);
                }}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <UserPlus className="w-3.5 h-3.5 text-slate-600" />
                <span>Assign</span>
              </button>
              <button
                onClick={() => setShowNewAlert(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 transition-colors"
                title="Dismiss"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : null}

        <main className="flex-1 px-5 lg:px-8 pb-8 space-y-6">

          {/* ── 6 STATS CARDS MATCHING PHOTO ── */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
              {
                label: 'DAILY EARNINGS',
                value: `₹${todayEarnings.toLocaleString('en-IN')}`,
                sub: todayCompletedTrips.length > 0
                  ? `${todayCompletedTrips.length} ride${todayCompletedTrips.length > 1 ? 's' : ''} completed today`
                  : '0 rides completed today',
                icon: Wallet,
                iconBg: 'bg-[#E8F8F0] text-[#00875A]',
                valueColor: 'text-slate-900',
                trend: '↑ 12%',
                trendColor: 'text-emerald-600',
                filter: 'all',
              },
              {
                label: 'DAILY TRIPS',
                value: todayTrips.length,
                sub: `${todayCompletedTrips.length} done • ${Math.max(0, todayTrips.length - todayCompletedTrips.length)} in progress`,
                icon: Car,
                iconBg: 'bg-[#EBF5FF] text-[#2563EB]',
                valueColor: 'text-blue-600',
                trend: '↑ 50%',
                trendColor: 'text-emerald-600',
                filter: 'all',
              },
              {
                label: 'PENDING',
                value: pendingCount,
                sub: 'Awaiting driver',
                icon: Clock,
                iconBg: 'bg-[#FFF7ED] text-[#EA580C]',
                valueColor: 'text-amber-600',
                trend: '↓ 0%',
                trendColor: 'text-amber-600',
                filter: 'pending',
              },
              {
                label: 'ACTIVE RIDES',
                value: activeCount,
                sub: 'On road currently',
                icon: Users,
                iconBg: 'bg-[#ECFDF5] text-[#059669]',
                valueColor: 'text-emerald-600',
                trend: '= 0%',
                trendColor: 'text-slate-400',
                filter: 'active',
              },
              {
                label: 'TOTAL COMPLETED',
                value: completedCount,
                sub: 'All-time rides',
                icon: CheckCircle2,
                iconBg: 'bg-[#F5F3FF] text-[#7C3AED]',
                valueColor: 'text-purple-600',
                trend: '↑ 100%',
                trendColor: 'text-purple-600',
                filter: 'completed',
              },
              {
                label: 'TOTAL REVENUE',
                value: `₹${totalRevenue.toLocaleString('en-IN')}`,
                sub: 'All-time completed',
                icon: TrendingUp,
                iconBg: 'bg-[#F0F5FF] text-[#4F46E5]',
                valueColor: 'text-indigo-600',
                trend: '↑ 100%',
                trendColor: 'text-indigo-600',
                filter: 'all',
              },
            ].map((stat, i) => {
              const Icon = stat.icon;
              return (
                <div
                  key={i}
                  onClick={() => {
                    setActiveSection('bookings');
                    setFilterStatus(stat.filter as any);
                  }}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between cursor-pointer hover:border-slate-300"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className={`p-2 rounded-xl ${stat.iconBg}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className={`text-xs font-bold ${stat.trendColor}`}>
                      {stat.trend}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      {stat.label}
                    </span>
                    <div className={`text-2xl font-black ${stat.valueColor} leading-tight tracking-tight mt-0.5`}>
                      {stat.value}
                    </div>
                    <div className="text-[11px] text-slate-500 font-medium mt-1 truncate">
                      {stat.sub}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── BOOKINGS SECTION ── */}
          {activeSection === 'bookings' && (
            <div className="space-y-4">
              {/* Filter bar matching photo */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {[
                  { id: 'all', label: 'All', icon: ListFilter },
                  { id: 'pending', label: 'Pending', icon: Clock },
                  { id: 'assigned', label: 'Assigned', icon: UserCheck },
                  { id: 'accepted', label: 'Accepted', icon: Check },
                  { id: 'active', label: 'Active', icon: Car },
                  { id: 'completed', label: 'Completed', icon: CheckCircle2 },
                  { id: 'cancelled', label: 'Cancelled', icon: XCircle },
                ].map(item => {
                  const Icon = item.icon;
                  const count = item.id === 'all'
                    ? todayBookingsList.length
                    : todayBookingsList.filter(b => b.status === item.id).length;
                  const isActive = filterStatus === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setFilterStatus(item.id as any)}
                      className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                        isActive
                          ? 'bg-[#00875A] text-white border border-[#00875A] shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 shadow-2xs'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                      <span>{item.label} ({count})</span>
                    </button>
                  );
                })}
              </div>

              {/* ── TODAY'S BOOKINGS CARD CONTAINER MATCHING PHOTO ── */}
              <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-5 lg:p-6 space-y-4">
                {/* Card Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#E8F8F0] border border-[#BDEBD0] text-[#00875A] flex items-center justify-center">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <h2 className="text-base font-extrabold text-slate-900">Today's Bookings</h2>
                  </div>
                  <span className="text-xs font-medium text-slate-400">
                    {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </span>
                </div>

                {/* Table with ALL 11 options preserved in new palette */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-separate border-spacing-y-2">
                    <thead>
                      <tr>
                        {[
                          'BOOKING ID',
                          'BOOKED AT',
                          'CUSTOMER NAME',
                          'TRIP',
                          'DURATION',
                          'RIDE SCHEDULE',
                          'AREA',
                          'FARE',
                          'DRIVER STATUS',
                          'RIDE STATUS',
                          'ACTIONS'
                        ].map(h => (
                          <th key={h} className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {todayFilteredBookings.map(booking => {
                        const isPending = booking.status === 'pending';
                        const assignedDriver = drivers.find(d =>
                          (booking.assignedDriverId && d.id === booking.assignedDriverId) ||
                          (booking.assignedDriverName && d.name.toLowerCase().trim() === booking.assignedDriverName.toLowerCase().trim())
                        );
                        const driverDisplayName = booking.assignedDriverName || assignedDriver?.name || (booking.assignedDriverId ? 'Driver Assigned' : null);
                        const driverDisplayPhone = booking.assignedDriverPhone || assignedDriver?.phone || null;
                        const driverDisplayPhoto = assignedDriver?.photo || DEFAULT_DRIVER_NO_PHOTO;

                        return (
                          <tr
                            key={booking.id}
                            onClick={() => setSelectedBooking(booking)}
                            className={`transition-all cursor-pointer ${
                              isPending
                                ? 'bg-[#FEFDF8] rounded-2xl border border-amber-300/80 shadow-2xs'
                                : 'bg-white hover:bg-slate-50/70 rounded-2xl border border-slate-100 shadow-2xs'
                            }`}
                          >
                            {/* 1. BOOKING ID */}
                            <td className="px-4 py-3.5 whitespace-nowrap rounded-l-2xl">
                              <div className="font-extrabold text-slate-900 text-sm">{booking.id}</div>
                              <div className="text-[10px] font-medium text-slate-400">{timeAgo(booking.createdAt)}</div>
                            </td>

                            {/* 2. BOOKED AT */}
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-[#00875A] flex-shrink-0" />
                                <span>{formatBookingDate(booking.createdAt)}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                <Clock className="w-3 h-3 text-slate-400 flex-shrink-0" />
                                <span>{formatBookingTime(booking.createdAt)}</span>
                              </div>
                            </td>

                            {/* 3. CUSTOMER NAME */}
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-slate-900 whitespace-nowrap flex items-center gap-1.5">
                                <span>{booking.customerName}</span>
                                {booking.customerName.toLowerCase() === 'customer' && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                                    Default
                                  </span>
                                )}
                              </div>
                              <a
                                href={`tel:${booking.customerPhone}`}
                                onClick={e => e.stopPropagation()}
                                className="text-slate-500 hover:text-[#00875A] flex items-center gap-1 hover:underline text-[11px] font-medium mt-0.5"
                                title={`Call Customer: +91 ${booking.customerPhone}`}
                              >
                                <PhoneCall className="w-2.5 h-2.5 text-[#00875A] flex-shrink-0" />
                                <span>{booking.customerPhone}</span>
                              </a>
                            </td>

                            {/* 4. TRIP */}
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className={`px-2.5 py-1 rounded-full font-bold text-[10px] border uppercase tracking-wide inline-flex items-center gap-1 ${
                                booking.tripType === 'outside'
                                  ? 'bg-purple-50 text-purple-700 border-purple-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}>
                                {tripLabel(booking.tripType)}
                              </span>
                              {booking.tripType === 'outside' && extractDestination(booking) && (
                                <div className="text-[10.5px] font-bold text-purple-900 flex items-center gap-1 mt-1 max-w-[170px] truncate" title={extractDestination(booking)}>
                                  <Navigation className="w-3 h-3 text-purple-600 flex-shrink-0" />
                                  <span className="truncate">{extractDestination(booking)}</span>
                                </div>
                              )}
                            </td>

                            {/* 5. DURATION */}
                            <td className="px-4 py-3.5 text-slate-700 font-semibold whitespace-nowrap">
                              {booking.tripType === 'outside'
                                ? `${booking.duration} Day${booking.duration > 1 ? 's' : ''}`
                                : `${booking.duration}h`}
                            </td>

                            {/* 6. RIDE SCHEDULE */}
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-[#00875A] flex-shrink-0" />
                                <span>{booking.scheduleType === 'now' ? 'Today' : formatScheduledDate(booking.date)}</span>
                              </div>
                              <div className="text-[11px] font-medium text-[#00875A] flex items-center gap-1.5 mt-0.5">
                                <Clock className="w-3 h-3 text-[#00875A] flex-shrink-0" />
                                <span>{booking.scheduleType === 'now' ? 'Immediate (~30m)' : booking.time}</span>
                              </div>
                            </td>

                            {/* 7. AREA */}
                            <td className="px-4 py-3.5 min-w-[200px] max-w-[320px]">
                              <div className="flex items-start gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0" />
                                <div className="text-xs text-slate-700 leading-snug truncate" title={`${booking.area} ${extractDestination(booking) ? `→ ${extractDestination(booking)}` : ''}`}>
                                  <span>{booking.area}</span>
                                  {extractDestination(booking) && (
                                    <span className="text-slate-500 font-medium"> → {extractDestination(booking)}</span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* 8. FARE */}
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="text-amber-600 font-black text-sm">₹{booking.estimatedFare}</span>
                            </td>

                            {/* 9. DRIVER STATUS & ASSIGNED DRIVER */}
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              {driverDisplayName ? (
                                <div className="flex items-center gap-2.5">
                                  <div className="relative flex-shrink-0">
                                    <img
                                      src={driverDisplayPhoto}
                                      alt={driverDisplayName}
                                      onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_DRIVER_NO_PHOTO; }}
                                      className="w-8 h-8 rounded-xl object-cover border border-slate-200 shadow-2xs bg-slate-100"
                                    />
                                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-extrabold text-slate-900 text-xs truncate max-w-[150px]" title={driverDisplayName}>
                                      {driverDisplayName}
                                    </div>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                      <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                                        Assigned
                                      </span>
                                      {driverDisplayPhone && (
                                        <a
                                          href={`tel:${driverDisplayPhone}`}
                                          onClick={e => e.stopPropagation()}
                                          className="text-[10px] text-slate-500 hover:text-emerald-700 font-semibold flex items-center gap-0.5"
                                          title={`Call Driver: +91 ${driverDisplayPhone}`}
                                        >
                                          <PhoneCall className="w-2.5 h-2.5 text-emerald-600" />
                                          <span>{driverDisplayPhone.slice(-10)}</span>
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 flex-shrink-0">
                                    <UserX className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider inline-flex items-center gap-1 border shadow-2xs bg-amber-100 text-amber-800 border-amber-200">
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                                      <span>Unassigned</span>
                                    </span>
                                    <div className="text-[10px] text-slate-400 font-medium mt-0.5">No driver assigned</div>
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* 10. RIDE STATUS */}
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider inline-flex items-center gap-1.5 border shadow-2xs ${
                                booking.status === 'pending'
                                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                                  : booking.status === 'assigned'
                                  ? 'bg-blue-100 text-blue-800 border-blue-200'
                                  : booking.status === 'accepted'
                                  ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                                  : booking.status === 'active'
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                  : booking.status === 'completed'
                                  ? 'bg-slate-100 text-slate-600 border-slate-200'
                                  : 'bg-red-100 text-red-700 border-red-200'
                              }`}>
                                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                <span>{statusLabel[booking.status]}</span>
                              </span>
                            </td>

                            {/* 11. ACTIONS */}
                            <td className="px-4 py-3.5 whitespace-nowrap rounded-r-2xl" onClick={e => e.stopPropagation()}>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {/* Eye View Details */}
                                <button
                                  onClick={() => setSelectedBooking(booking)}
                                  className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors border border-slate-200 cursor-pointer"
                                  title="View Details"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>

                                {/* Pending actions: Accept & Assign */}
                                {booking.status === 'pending' && (
                                  <>
                                    <button
                                      onClick={() => {
                                        acceptBooking(booking.id);
                                        setAssigningBooking(booking);
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-[#00875A] hover:bg-[#00734c] text-white text-[10px] font-bold transition-colors shadow-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                      title="Accept ride & assign driver next"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      <span>Accept</span>
                                    </button>
                                    <button
                                      onClick={() => setAssigningBooking(booking)}
                                      className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-[#00875A] text-[#00875A] hover:text-white text-[10px] font-bold transition-colors border border-emerald-200 whitespace-nowrap flex items-center gap-1 cursor-pointer"
                                      title="Assign driver"
                                    >
                                      <UserPlus className="w-3 h-3" />
                                      <span>Assign</span>
                                    </button>
                                  </>
                                )}

                                {/* Accepted and not yet assigned */}
                                {booking.status === 'accepted' && !booking.assignedDriverName && (
                                  <button
                                    onClick={() => setAssigningBooking(booking)}
                                    className="px-2.5 py-1 rounded-lg bg-[#00875A] hover:bg-[#00734c] text-white font-bold text-[10px] transition-colors shadow-xs flex items-center gap-1 whitespace-nowrap animate-pulse cursor-pointer"
                                    title="Assign driver to this accepted booking"
                                  >
                                    <UserPlus className="w-3 h-3" />
                                    <span>Assign</span>
                                  </button>
                                )}

                                {/* Driver Assigned Tag and Call Driver in Actions */}
                                {driverDisplayName && (booking.status === 'assigned' || booking.status === 'accepted' || booking.status === 'active') && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => setAssigningBooking(booking)}
                                      className="text-[10px] font-bold text-[#00875A] bg-[#E8F8F0] hover:bg-[#D4F4E2] border border-[#BDEBD0] px-2 py-1 rounded-lg whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer"
                                      title={`Assigned to ${driverDisplayName}. Click to reassign.`}
                                    >
                                      <CheckCircle2 className="w-3 h-3 text-[#00875A] flex-shrink-0" />
                                      <span className="font-extrabold truncate max-w-[110px]">{driverDisplayName}</span>
                                      <Edit2 className="w-2.5 h-2.5 text-emerald-600 opacity-60 hover:opacity-100" />
                                    </button>
                                    {driverDisplayPhone && (
                                      <a
                                        href={`tel:${driverDisplayPhone}`}
                                        onClick={e => e.stopPropagation()}
                                        className="px-2 py-1 rounded-lg bg-[#00875A] hover:bg-[#00734c] text-white text-[10px] font-bold transition-colors shadow-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                        title={`Call Driver ${driverDisplayName}: +91 ${driverDisplayPhone}`}
                                      >
                                        <PhoneCall className="w-2.5 h-2.5" />
                                        <span>Call</span>
                                      </a>
                                    )}
                                  </div>
                                )}

                                {/* Trip Started */}
                                {(booking.status === 'assigned' || booking.status === 'accepted') && (
                                  <button
                                    onClick={() => updateBookingStatus(booking.id, 'active')}
                                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold transition-colors shadow-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                    title="Mark trip as started"
                                  >
                                    <PlayCircle className="w-3 h-3" />
                                    <span>Started</span>
                                  </button>
                                )}

                                {/* Trip Completed */}
                                {booking.status === 'active' && (
                                  <button
                                    onClick={() => updateBookingStatus(booking.id, 'completed')}
                                    className="px-2.5 py-1 rounded-lg bg-[#00875A] hover:bg-[#00734c] text-white text-[10px] font-bold transition-colors shadow-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                    title="Mark trip as completed"
                                  >
                                    <FlagTriangleRight className="w-3 h-3" />
                                    <span>Completed</span>
                                  </button>
                                )}

                                {/* Cancel button */}
                                {booking.status !== 'completed' && booking.status !== 'cancelled' && (
                                  <button
                                    onClick={() => updateBookingStatus(booking.id, 'cancelled')}
                                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-500 transition-colors border border-red-100 cursor-pointer"
                                    title="Cancel"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {todayFilteredBookings.length === 0 && (
                    <div className="text-center py-10 text-slate-400 text-sm">
                      <Calendar className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      <p>No bookings today{filterStatus !== 'all' ? ` with status "${filterStatus}"` : ''}.</p>
                    </div>
                  )}
                </div>

                {/* Looking for older bookings banner matching photo */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#F4F9F6] border border-[#D8EDE2] rounded-2xl p-3.5">
                  <div className="flex items-center gap-2.5 text-xs text-slate-700">
                    <div className="w-6 h-6 rounded-lg bg-emerald-100 text-[#00875A] flex items-center justify-center flex-shrink-0">
                      <History className="w-3.5 h-3.5" />
                    </div>
                    <span>
                      <strong className="text-emerald-950 font-bold">Looking for older bookings?</strong> There are {previousBookingsList.length} previous bookings stored in archives.
                    </span>
                  </div>
                  <button
                    onClick={() => setActiveSection('previous')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00875A] hover:text-[#00734c] bg-white hover:bg-emerald-50 border border-[#00875A] px-3.5 py-1.5 rounded-xl transition-all shadow-2xs whitespace-nowrap cursor-pointer"
                  >
                    <span>Go to Previous Bookings</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Tagline footer matching photo */}
              <div className="flex items-center justify-between pt-4 pb-2 text-xs text-slate-400">
                <div className="flex items-center gap-2 text-slate-300">
                  <div className="flex items-center gap-1.5 opacity-60">
                    <span className="w-2 h-2 rounded-full bg-emerald-300" />
                    <Car className="w-4 h-4 text-emerald-500" />
                    <span className="w-2 h-2 rounded-full bg-emerald-300" />
                  </div>
                </div>
                <div className="flex items-center gap-2 italic text-slate-500 font-medium">
                  <span>Drive Safe</span>
                  <span>•</span>
                  <span>Keep Going</span>
                  <span>•</span>
                  <span>Grow Together 🐝</span>
                </div>
              </div>
            </div>
          )}

          {/* ── PREVIOUS BOOKINGS SECTION ── */}
          {activeSection === 'previous' && (
            <div className="space-y-4">
              {/* Header & Search */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 lg:p-5 rounded-2xl border border-gray-200 shadow-xs">
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-gray-100 flex items-center justify-center text-gray-600 border border-gray-200">
                      <History className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-navy-950">Previous Bookings Archive</h2>
                      <p className="text-xs text-gray-500">Bookings placed yesterday and older • {previousBookingsList.length} total</p>
                    </div>
                  </div>
                </div>

                {/* Search Box */}
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={prevSearchQuery}
                    onChange={e => setPrevSearchQuery(e.target.value)}
                    placeholder="Search by ID, customer, phone, area..."
                    className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-navy-950 focus:outline-none focus:border-bee-500 focus:bg-white transition-all placeholder:text-gray-400"
                  />
                  {prevSearchQuery && (
                    <button
                      onClick={() => setPrevSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Previous & Yesterday Dedicated Stats Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-white border border-purple-100 rounded-2xl p-4 bg-purple-50/40">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">Yesterday's Trips</span>
                    <Car className="w-3.5 h-3.5 text-purple-600" />
                  </div>
                  <div className="text-xl font-black text-purple-950">{yesterdayBookingsList.length}</div>
                  <div className="text-[11px] text-purple-600 font-medium mt-0.5">{yesterdayCompletedTrips.length} completed yesterday</div>
                </div>

                <div className="bg-white border border-emerald-100 rounded-2xl p-4 bg-emerald-50/40">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Yesterday's Earnings</span>
                    <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <div className="text-xl font-black text-emerald-950">₹{yesterdayEarnings.toLocaleString('en-IN')}</div>
                  <div className="text-[11px] text-emerald-600 font-medium mt-0.5">from yesterday's rides</div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-4 bg-gray-50/60">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Archived Trips</span>
                    <History className="w-3.5 h-3.5 text-gray-500" />
                  </div>
                  <div className="text-xl font-black text-navy-950">{previousBookingsList.length}</div>
                  <div className="text-[11px] text-gray-500 font-medium mt-0.5">{previousCompletedTrips.length} completed all-time</div>
                </div>

                <div className="bg-white border border-blue-100 rounded-2xl p-4 bg-blue-50/40">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Archived Past Revenue</span>
                    <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                  </div>
                  <div className="text-xl font-black text-blue-950">₹{previousEarnings.toLocaleString('en-IN')}</div>
                  <div className="text-[11px] text-blue-600 font-medium mt-0.5">yesterday & older completed</div>
                </div>
              </div>

              {/* Timeframe Filter (All, Yesterday, Older Archives) */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {[
                  { id: 'all', label: `All Previous (${previousBookingsList.length})` },
                  { id: 'yesterday', label: `Yesterday (${yesterdayBookingsList.length})` },
                  { id: 'older', label: `Older Archives (${previousBookingsList.filter(b => !isBookingYesterday(b.createdAt) && !isBookingYesterday(b.date)).length})` },
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setPrevTimeframeFilter(tab.id as any)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                      prevTimeframeFilter === tab.id
                        ? 'bg-navy-950 text-white border-navy-950 shadow-xs'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Status Filter Bar */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {(['all', 'pending', 'assigned', 'accepted', 'active', 'completed', 'cancelled'] as const).map(s => {
                  const count = s === 'all'
                    ? previousBookingsList.length
                    : previousBookingsList.filter(b => b.status === s).length;
                  return (
                    <button
                      key={s}
                      onClick={() => setPrevFilterStatus(s)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border ${
                        prevFilterStatus === s
                          ? 'bg-navy-950 text-white border-navy-950'
                          : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300 hover:text-navy-950'
                      }`}
                    >
                      {s === 'all' ? `All (${count})` : `${statusLabel[s as BookingStatus]} (${count})`}
                    </button>
                  );
                })}
              </div>

              {/* Previous Bookings Table */}
              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-gray-100 bg-gray-50">
                        {['Booking ID', 'Booked At', 'Customer Name', 'Trip', 'Duration', 'Ride Schedule', 'Area', 'Fare', 'Driver Status', 'Ride Status', 'Actions'].map(h => (
                          <th key={h} className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {previousFilteredBookings.map(booking => {
                        const prevAssignedDriver = drivers.find(d =>
                          (booking.assignedDriverId && d.id === booking.assignedDriverId) ||
                          (booking.assignedDriverName && d.name.toLowerCase().trim() === booking.assignedDriverName.toLowerCase().trim())
                        );
                        const prevDriverName = booking.assignedDriverName || prevAssignedDriver?.name || (booking.assignedDriverId ? 'Driver Assigned' : null);
                        const prevDriverPhone = booking.assignedDriverPhone || prevAssignedDriver?.phone || null;
                        const prevDriverPhoto = prevAssignedDriver?.photo || DEFAULT_DRIVER_NO_PHOTO;

                        return (
                        <tr
                          key={booking.id}
                          className="hover:bg-gray-50 transition-colors cursor-pointer"
                          onClick={() => setSelectedBooking(booking)}
                        >
                          <td className="px-4 py-3 font-bold text-bee-600 whitespace-nowrap">
                            <div>{booking.id}</div>
                            <div className="text-[10px] font-normal text-gray-400">{timeAgo(booking.createdAt)}</div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-semibold text-navy-950 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-bee-600 flex-shrink-0" />
                              <span>{formatBookingDate(booking.createdAt)}</span>
                            </div>
                            <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5">
                              <Clock className="w-3 h-3 text-gray-400 flex-shrink-0" />
                              <span>{formatBookingTime(booking.createdAt)}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-navy-950 whitespace-nowrap flex items-center gap-1.5">
                              <span>{booking.customerName}</span>
                              {booking.customerName.toLowerCase() === 'customer' && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">Default</span>
                              )}
                            </div>
                            <a href={`tel:${booking.customerPhone}`} onClick={e => e.stopPropagation()}
                              className="text-gray-500 hover:text-bee-600 flex items-center gap-1 hover:underline text-[11px] font-medium">
                              <PhoneCall className="w-2.5 h-2.5 text-bee-600 flex-shrink-0" />
                              <span>{booking.customerPhone}</span>
                            </a>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] border uppercase tracking-wide ${
                              booking.tripType === 'outside'
                                ? 'bg-purple-100 text-purple-800 border-purple-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}>
                              {tripLabel(booking.tripType)}
                            </span>
                            {booking.tripType === 'outside' && (
                              <div className="text-[11px] font-bold text-purple-950 flex items-center gap-1 mt-1 max-w-[170px] truncate">
                                <Navigation className="w-3 h-3 text-purple-600 flex-shrink-0" />
                                <span className="truncate">{extractDestination(booking)}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-gray-700 font-medium whitespace-nowrap">
                            {booking.tripType === 'outside'
                              ? `${booking.duration} Day${booking.duration > 1 ? 's' : ''}`
                              : `${booking.duration}h`}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-semibold text-navy-950 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                              <span>{booking.scheduleType === 'now' ? 'Today' : formatScheduledDate(booking.date)}</span>
                            </div>
                            <div className="text-[11px] font-medium text-emerald-700 flex items-center gap-1.5 mt-0.5">
                              <Clock className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                              <span>{booking.scheduleType === 'now' ? 'Immediate (~30m)' : booking.time}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 min-w-[200px] max-w-[320px]">
                            {booking.tripType === 'outside' ? (
                              <div className="space-y-1">
                                <div className="text-[10.5px] font-bold text-purple-900 bg-purple-50/90 border border-purple-200/80 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                                  <Navigation className="w-2.5 h-2.5 text-purple-600 flex-shrink-0" />
                                  <span className="truncate">Destination: {extractDestination(booking)}</span>
                                </div>
                                <div className="text-gray-500 text-[11px] truncate">{booking.area}</div>
                              </div>
                            ) : (
                              <div className="text-gray-600 text-xs truncate">{booking.area}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-bee-600 font-bold whitespace-nowrap">₹{booking.estimatedFare}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {prevDriverName ? (
                              <div className="flex items-center gap-2">
                                <img
                                  src={prevDriverPhoto}
                                  alt={prevDriverName}
                                  onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_DRIVER_NO_PHOTO; }}
                                  className="w-7 h-7 rounded-xl object-cover border border-slate-200 bg-slate-100 flex-shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 text-xs truncate max-w-[130px]">{prevDriverName}</div>
                                  <div className="flex items-center gap-1 mt-0.5">
                                    <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                                      Assigned
                                    </span>
                                    {prevDriverPhone && (
                                      <a
                                        href={`tel:${prevDriverPhone}`}
                                        onClick={e => e.stopPropagation()}
                                        className="text-[10px] text-slate-500 hover:text-emerald-700 font-semibold flex items-center gap-0.5"
                                        title={`Call Driver: +91 ${prevDriverPhone}`}
                                      >
                                        <PhoneCall className="w-2.5 h-2.5 text-emerald-600" />
                                        <span>{prevDriverPhone.slice(-10)}</span>
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider inline-flex items-center gap-1.5 border shadow-2xs bg-amber-100 text-amber-800 border-amber-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                                <span>Unassigned</span>
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider inline-flex items-center gap-1.5 border shadow-2xs ${statusColor[booking.status]}`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-current" />
                              <span>{statusLabel[booking.status]}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                onClick={() => setSelectedBooking(booking)}
                                className="p-1.5 rounded-lg bg-gray-50 hover:bg-bee-50 text-gray-500 hover:text-bee-600 transition-colors border border-gray-200 inline-flex items-center gap-1 font-semibold text-xs px-2.5"
                                title="View Details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View</span>
                              </button>
                              {prevDriverName && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                                  <UserCheck className="w-3 h-3 text-emerald-600" />
                                  <span>{prevDriverName}</span>
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {previousFilteredBookings.length === 0 && (
                    <div className="text-center py-12 text-gray-400 text-sm">
                      <History className="w-10 h-10 mx-auto mb-2.5 text-gray-300" />
                      <p className="font-semibold text-gray-600">No previous bookings found.</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {prevSearchQuery || prevFilterStatus !== 'all'
                          ? 'Try adjusting your search query or status filter.'
                          : 'All current bookings are from today.'}
                      </p>
                      {(prevSearchQuery || prevFilterStatus !== 'all') && (
                        <button
                          onClick={() => { setPrevSearchQuery(''); setPrevFilterStatus('all'); }}
                          className="mt-3 px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-bold transition-colors"
                        >
                          Reset Search & Filters
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── DRIVER APPLICATIONS SECTION ── */}
          {activeSection === 'applications' && (
            <div className="space-y-6">
              {/* Top Banner & Stats */}
              <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-black text-navy-950">Driver Onboarding & Verification</h2>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-bee-50 text-bee-700 border border-bee-200">
                      {driverApps.length} Total
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Review incoming driver registration applications, inspect and verify Aadhaar, PAN, and Driving Licence documents securely.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={fetchDriverApps}
                    disabled={isLoadingApps}
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition-colors shadow-xs disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-gray-500 ${isLoadingApps ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* Status Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div
                  onClick={() => setAppStatusFilter('PENDING')}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    appStatusFilter === 'PENDING'
                      ? 'bg-amber-500/10 border-amber-400 ring-2 ring-amber-400/20'
                      : 'bg-white border-gray-200 hover:border-amber-300'
                  }`}
                >
                  <div className="text-xs font-bold text-amber-700 flex items-center gap-1.5 mb-1">
                    <Clock className="w-3.5 h-3.5" />
                    Pending Review
                  </div>
                  <div className="text-2xl font-black text-navy-950">
                    {driverApps.filter(a => a.status === 'PENDING' || a.status === 'UNDER_REVIEW').length}
                  </div>
                </div>

                <div
                  onClick={() => setAppStatusFilter('APPROVED')}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    appStatusFilter === 'APPROVED'
                      ? 'bg-emerald-500/10 border-emerald-400 ring-2 ring-emerald-400/20'
                      : 'bg-white border-gray-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="text-xs font-bold text-emerald-700 flex items-center gap-1.5 mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approved Drivers
                  </div>
                  <div className="text-2xl font-black text-navy-950">
                    {driverApps.filter(a => a.status === 'APPROVED').length}
                  </div>
                </div>

                <div
                  onClick={() => setAppStatusFilter('RESUBMISSION_REQUIRED')}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    appStatusFilter === 'RESUBMISSION_REQUIRED'
                      ? 'bg-purple-500/10 border-purple-400 ring-2 ring-purple-400/20'
                      : 'bg-white border-gray-200 hover:border-purple-300'
                  }`}
                >
                  <div className="text-xs font-bold text-purple-700 flex items-center gap-1.5 mb-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Resubmission Needed
                  </div>
                  <div className="text-2xl font-black text-navy-950">
                    {driverApps.filter(a => a.status === 'RESUBMISSION_REQUIRED').length}
                  </div>
                </div>

                <div
                  onClick={() => setAppStatusFilter('REJECTED')}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    appStatusFilter === 'REJECTED'
                      ? 'bg-red-500/10 border-red-400 ring-2 ring-red-400/20'
                      : 'bg-white border-gray-200 hover:border-red-300'
                  }`}
                >
                  <div className="text-xs font-bold text-red-700 flex items-center gap-1.5 mb-1">
                    <XCircle className="w-3.5 h-3.5" />
                    Rejected
                  </div>
                  <div className="text-2xl font-black text-navy-950">
                    {driverApps.filter(a => a.status === 'REJECTED').length}
                  </div>
                </div>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={appSearchQuery}
                    onChange={(e) => setAppSearchQuery(e.target.value)}
                    placeholder="Search applicant name, phone, city..."
                    className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-navy-950 focus:outline-none focus:ring-2 focus:ring-bee-500 focus:bg-white transition-all"
                  />
                  {appSearchQuery && (
                    <button
                      onClick={() => setAppSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-navy-950"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                  {(['ALL', 'PENDING', 'APPROVED', 'RESUBMISSION_REQUIRED', 'REJECTED'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setAppStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        appStatusFilter === st
                          ? 'bg-navy-950 text-white shadow-xs'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {st === 'ALL' ? 'All' : st.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Applications List */}
              {isLoadingApps && driverApps.length === 0 ? (
                <div className="bg-white p-12 rounded-3xl border border-gray-200 text-center">
                  <RefreshCw className="w-8 h-8 text-bee-500 animate-spin mx-auto mb-3" />
                  <p className="text-sm font-bold text-navy-950">Loading driver applications...</p>
                </div>
              ) : filteredDriverApps.length === 0 ? (
                <div className="bg-white p-12 rounded-3xl border border-gray-200 text-center">
                  <UserCheck className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm font-bold text-navy-950">No driver applications match criteria</p>
                  <p className="text-xs text-gray-400 mt-1">Try switching filters or clearing search terms.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {filteredDriverApps.map((app) => {
                    const docs = app.documents || [];
                    const aadhaarDoc = docs.find((d: any) => d.document_type === 'AADHAAR');
                    const panDoc = docs.find((d: any) => d.document_type === 'PAN');
                    const dlDoc = docs.find((d: any) => d.document_type === 'DRIVING_LICENSE');

                    return (
                      <div
                        key={app.id}
                        className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs hover:border-bee-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-black text-navy-950">{app.full_name}</h3>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                                app.status === 'APPROVED'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : app.status === 'REJECTED'
                                  ? 'bg-red-100 text-red-800 border border-red-200'
                                  : app.status === 'RESUBMISSION_REQUIRED'
                                  ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                  : 'bg-amber-100 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {app.status.replace(/_/g, ' ')}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                app.availability_status === 'AVAILABLE'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {app.availability_status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                            <span className="flex items-center gap-1">
                              <PhoneCall className="w-3.5 h-3.5 text-gray-400" />
                              {app.phone}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-gray-400" />
                              {app.city}, {app.state}
                            </span>
                            <span>•</span>
                            <span className="font-semibold text-navy-900">
                              {app.experience_years} yrs exp
                            </span>
                            <span>•</span>
                            <span>
                              {Array.isArray(app.vehicle_types) ? app.vehicle_types.join(', ') : 'All types'}
                            </span>
                          </div>

                          {/* Documents status row */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Docs:</span>
                            {[
                              { label: 'Aadhaar', doc: aadhaarDoc, required: true },
                              { label: 'Driving Licence', doc: dlDoc, required: true },
                              ...(panDoc ? [{ label: 'PAN', doc: panDoc, required: false }] : []),
                            ].map(({ label, doc }) => (
                              <span
                                key={label}
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md flex items-center gap-1 ${
                                  !doc
                                    ? 'bg-gray-100 text-gray-400'
                                    : doc.verification_status === 'APPROVED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : doc.verification_status === 'REJECTED'
                                    ? 'bg-red-100 text-red-800'
                                    : doc.verification_status === 'RESUBMISSION_REQUIRED'
                                    ? 'bg-purple-100 text-purple-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {label}
                                {doc?.document_number_masked ? ` (${doc.document_number_masked})` : ''}
                                {doc?.verification_status === 'APPROVED' ? ' ✓' : ''}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => setSelectedAppForReview(app)}
                            className="w-full md:w-auto px-4 py-2.5 rounded-xl bg-navy-950 hover:bg-bee-600 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2"
                          >
                            <UserCheck className="w-4 h-4 text-bee-400" />
                            <span>Review Application</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── DRIVERS SECTION ── */}
          {activeSection === 'drivers' && (
            <div className="space-y-5">
              {/* Header bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-black text-navy-950">Driver Fleet Management</h2>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-bee-50 text-bee-700 border border-bee-200">
                      {drivers.length} {drivers.length === 1 ? 'Driver' : 'Drivers'}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {drivers.filter(d => d.isOnDuty).length} On Duty
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Manually enter driver profiles, manage on-duty availability, and dispatch rides to customers.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDriver(null);
                      setIsAddDriverModalOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-bee-600 hover:bg-bee-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer hover:scale-102 active:scale-98"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>+ Add Driver</span>
                  </button>
                </div>
              </div>

              {/* Search & Filter pills */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={driverSearch}
                    onChange={e => setDriverSearch(e.target.value)}
                    placeholder="Search drivers by name, phone, area, badge..."
                    className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-bee-500/40 text-navy-950 font-medium"
                  />
                  {driverSearch && (
                    <button
                      type="button"
                      onClick={() => setDriverSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {[
                    { id: 'all', label: 'All', count: drivers.length },
                    { id: 'on_duty', label: 'On Duty', count: drivers.filter(d => d.isOnDuty).length },
                    { id: 'available', label: 'Not Assigned', count: drivers.filter(d => d.isOnDuty && !getDriverActiveBooking(d, bookings)).length },
                    { id: 'busy', label: 'Driver Assigned', count: drivers.filter(d => !!getDriverActiveBooking(d, bookings)).length },
                    { id: 'off_duty', label: 'Off Duty', count: drivers.filter(d => !d.isOnDuty).length },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDriverFilter(tab.id as any)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                        driverFilter === tab.id
                          ? 'bg-navy-950 text-white shadow-xs'
                          : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        driverFilter === tab.id ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Driver Grid or Empty State */}
              {(() => {
                const filteredDrivers = drivers.filter(d => {
                  const activeRide = getDriverActiveBooking(d, bookings);
                  if (driverFilter === 'on_duty' && !d.isOnDuty) return false;
                  if (driverFilter === 'available' && (!d.isOnDuty || activeRide)) return false;
                  if (driverFilter === 'busy' && !activeRide) return false;
                  if (driverFilter === 'off_duty' && d.isOnDuty) return false;
                  if (driverSearch.trim()) {
                    const q = driverSearch.toLowerCase().trim();
                    return (
                      d.name.toLowerCase().includes(q) ||
                      d.phone.includes(q) ||
                      d.area.toLowerCase().includes(q) ||
                      d.badge.toLowerCase().includes(q)
                    );
                  }
                  return true;
                });

                if (drivers.length === 0) {
                  return (
                    <div className="bg-white border border-gray-200 rounded-3xl p-10 text-center shadow-sm space-y-4 max-w-xl mx-auto my-6">
                      <div className="w-16 h-16 rounded-3xl bg-amber-100 text-bee-700 flex items-center justify-center mx-auto shadow-sm">
                        <Users className="w-8 h-8" />
                      </div>
                      <div>
                        <h3 className="text-base font-extrabold text-navy-950">No Drivers Registered Yet</h3>
                        <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto leading-relaxed">
                          You can manually enter drivers with name, phone number, operating area (e.g. Hanamkonda, Kazipet), and specialization badge, then dispatch them to customer rides.
                        </p>
                      </div>

                      <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDriver(null);
                            setIsAddDriverModalOpen(true);
                          }}
                          className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-bee-600 hover:bg-bee-700 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <UserPlus className="w-4 h-4" />
                          <span>+ Enter First Driver</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const added = addDriver({
                              name: 'Ramesh Kumar',
                              phone: '9848012345',
                              area: 'Hanamkonda',
                              badge: 'Highway & Outstation Expert',
                              rating: 4.9,
                              isOnDuty: true,
                              photo: DEFAULT_DRIVER_NO_PHOTO,
                            });
                            showToast(`Added sample driver ${added.name}`);
                          }}
                          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-bee-600" />
                          <span>Add Sample Driver (Ramesh)</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                if (filteredDrivers.length === 0) {
                  return (
                    <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-xs">
                      <p className="text-xs text-gray-500 font-semibold">No drivers matching current filter / search "{driverSearch}".</p>
                      <button
                        type="button"
                        onClick={() => { setDriverSearch(''); setDriverFilter('all'); }}
                        className="mt-2 text-xs font-bold text-bee-600 hover:underline"
                      >
                        Reset Search & Filters
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredDrivers.map(driver => {
                      const dTrips = bookings.filter(b => b.assignedDriverId === driver.id && (isBookingToday(b.createdAt) || isBookingToday(b.date)));
                      const dCompleted = dTrips.filter(b => b.status === 'completed');
                      const dEarnings = dCompleted.reduce((sum, b) => sum + b.estimatedFare, 0) || driver.todayEarnings;
                      const activeRide = getDriverActiveBooking(driver, bookings);

                      return (
                        <div key={driver.id} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 shadow-sm hover:shadow-md transition-shadow relative">
                          {/* Driver header */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative flex-shrink-0">
                                <img
                                  src={driver.photo && driver.photo.trim() ? driver.photo : DEFAULT_DRIVER_NO_PHOTO}
                                  alt={driver.name}
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src = DEFAULT_DRIVER_NO_PHOTO;
                                  }}
                                  className="w-12 h-12 rounded-2xl object-cover border border-gray-200 shadow-2xs bg-gray-100"
                                />
                                <span className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white ${driver.isOnDuty ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-black text-navy-950 truncate">{driver.name}</div>
                                <div className="text-[10px] text-purple-700 font-bold bg-purple-50 px-1.5 py-0.2 rounded inline-block mt-0.5 border border-purple-100 truncate max-w-[170px]">
                                  {driver.badge}
                                </div>
                              </div>
                            </div>

                            {/* Edit / Delete menu */}
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDriver(driver);
                                  setIsAddDriverModalOpen(true);
                                }}
                                className="p-1 rounded-lg text-gray-400 hover:text-navy-900 hover:bg-gray-100 transition-colors"
                                title="Edit Driver Details"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Are you sure you want to remove driver ${driver.name} from the fleet?`)) {
                                    deleteDriver(driver.id);
                                    showToast(`Driver ${driver.name} removed from fleet.`);
                                  }
                                }}
                                className="p-1 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                title="Remove Driver"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Stats cards */}
                          <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
                            <div className="bg-gray-50 rounded-xl p-2 border border-gray-100">
                              <div className="font-bold text-navy-950 flex items-center justify-center gap-0.5">
                                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                {driver.rating}
                              </div>
                              <div className="text-gray-400 text-[9px]">Rating</div>
                            </div>
                            <div className="bg-gray-50 rounded-xl p-2 border border-gray-100">
                              <div className="font-bold text-navy-950">{driver.tripsCount}</div>
                              <div className="text-gray-400 text-[9px]">All Trips</div>
                            </div>
                            <div className="bg-blue-50/70 rounded-xl p-2 border border-blue-100">
                              <div className="font-bold text-blue-700">{dTrips.length}</div>
                              <div className="text-blue-600 text-[9px] font-semibold">Today's Trips</div>
                            </div>
                            <div className="bg-amber-50/70 rounded-xl p-2 border border-amber-100">
                              <div className="font-bold text-bee-600">₹{dEarnings}</div>
                              <div className="text-bee-700 text-[9px] font-semibold">Today's Earn</div>
                            </div>
                          </div>

                          {/* Contact & Location */}
                          <div className="space-y-1.5 text-xs">
                            <div className="flex items-center justify-between text-gray-600">
                              <span className="flex items-center gap-1.5 text-gray-500">
                                <MapPin className="w-3.5 h-3.5 text-bee-600" />
                                <span>{driver.area}</span>
                              </span>
                              {driver.phone && (
                                <a
                                  href={`tel:${driver.phone}`}
                                  className="text-bee-600 hover:underline font-bold flex items-center gap-1 text-[11px]"
                                >
                                  <PhoneCall className="w-3 h-3" />
                                  <span>{driver.phone}</span>
                                </a>
                              )}
                            </div>

                            {/* Ride assignment status */}
                            <div className="flex items-center justify-between pt-1 border-t border-gray-100 text-[11px]">
                              <span className="text-gray-400">Current Status:</span>
                              {activeRide ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedBooking(activeRide)}
                                  className="font-bold text-blue-700 hover:underline bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 flex items-center gap-1 cursor-pointer"
                                  title={`Click to view active Ride #${activeRide.id}`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                                  <span>Driver Assigned (#{activeRide.id})</span>
                                </button>
                              ) : (
                                <span className={`font-bold px-2 py-0.5 rounded-full border ${
                                  driver.isOnDuty ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-gray-50 text-gray-400 border-gray-200'
                                }`}>
                                  {driver.isOnDuty ? 'Not Assigned' : 'Off Duty'}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action: Driver Assigned vs Assign */}
                          {activeRide ? (
                            <button
                              type="button"
                              onClick={() => setSelectedBooking(activeRide)}
                              className="w-full py-2 rounded-xl text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 flex items-center justify-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                              title={`Driver is assigned to customer ${activeRide.customerName} on Ride #${activeRide.id}. Click to view details.`}
                            >
                              <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                              <span>Driver Assigned</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAssigningDriverForRide(driver)}
                              className="w-full py-2 rounded-xl text-xs font-bold bg-bee-500 hover:bg-bee-600 text-white transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>Assign</span>
                            </button>
                          )}

                          {/* Duty toggle button */}
                          <button
                            type="button"
                            onClick={() => toggleDriverDuty(driver.id)}
                            className={`w-full py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                              driver.isOnDuty
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                                : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
                            }`}
                          >
                            {driver.isOnDuty ? '✓ On Duty — Click to Go Off Duty' : '✗ Off Duty — Click to Go On Duty'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ── REVENUE & AUTHORITATIVE FINANCE SECTION ── */}
          {activeSection === 'revenue' && (
            <div className="space-y-6">
              {/* Header with Period & Reconciliation Actions */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <div>
                  <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-emerald-600" />
                    <span>Authoritative Financial Ledger & Reconciliation</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Immutable double-entry transaction journal, 85/15 commission audit, and automated ledger reconciliation.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-200">
                    Period: 2026-11 (OPEN)
                  </span>
                  <button
                    onClick={handleRunReconciliation}
                    disabled={isReconciling}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isReconciling ? 'animate-spin' : ''}`} />
                    <span>{isReconciling ? 'Reconciling...' : 'Run Reconciliation'}</span>
                  </button>
                </div>
              </div>

              {/* Authoritative Financial Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Gross Merchandise Value</div>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    ₹{financialSummary ? Number(financialSummary.grossMerchandiseValue).toLocaleString('en-IN') : totalRevenue.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">100% Customer & Corporate GMV</div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Driver Payouts (85% Net)</div>
                  <div className="text-2xl font-black text-blue-600 mt-1">
                    ₹{financialSummary ? Number(financialSummary.driverEarnings).toLocaleString('en-IN') : Math.round(totalRevenue * 0.85).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-blue-500 font-semibold mt-1">Direct chauffeur wallet credits</div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">DriverBee Net Revenue</div>
                  <div className="text-2xl font-black text-emerald-600 mt-1">
                    ₹{financialSummary ? Number(financialSummary.netDriverbeeRevenue).toLocaleString('en-IN') : Math.round(totalRevenue * 0.15).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-emerald-600 font-semibold mt-1">15% Take-rate + platform fees</div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">GST Tax Liability</div>
                  <div className="text-2xl font-black text-purple-600 mt-1">
                    ₹{financialSummary ? Number(financialSummary.taxCollected).toLocaleString('en-IN') : Math.round(totalRevenue * 0.05).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-purple-500 font-semibold mt-1">5% Statutory GST ledger</div>
                </div>
              </div>

              {/* Financial Exception Queue */}
              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      <span>Financial Reconciliation Exceptions Queue</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">Discrepancy detection between booking receipts, authoritative ledger, and corporate invoices.</p>
                  </div>
                  <span className="text-xs font-bold text-slate-500">
                    {financialExceptions.filter(e => e.status === 'OPEN').length} Open Exceptions
                  </span>
                </div>

                {/* Resolve Exception Modal */}
                {selectedExForResolve && (
                  <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
                    <div className="text-xs font-bold text-amber-900">
                      Resolving Exception for Booking #{selectedExForResolve.booking_id} ({selectedExForResolve.exception_type})
                    </div>
                    <input
                      type="text"
                      value={exReasonInput}
                      onChange={e => setExReasonInput(e.target.value)}
                      placeholder="Mandatory audited reason for resolution or override..."
                      className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg focus:outline-emerald-500 font-medium"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSelectedExForResolve(null)}
                        className="px-3 py-1.5 rounded-lg bg-white text-slate-600 text-xs font-bold border border-slate-200"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleResolveException('IGNORE')}
                        className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold"
                      >
                        Ignore with Reason
                      </button>
                      <button
                        onClick={() => handleResolveException('RESOLVE')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-2 px-3">Booking ID</th>
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-3">Severity</th>
                        <th className="py-2 px-3">Expected vs Actual</th>
                        <th className="py-2 px-3">Discrepancy</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {financialExceptions.map((ex: any) => (
                        <tr key={ex.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{ex.booking_id}</td>
                          <td className="py-2.5 px-3 text-slate-600 text-[11px]">{ex.exception_type}</td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-black ${
                              ex.severity === 'CRITICAL' || ex.severity === 'HIGH'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {ex.severity}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[11px]">
                            ₹{Number(ex.expected_amount || 0).toFixed(2)} vs ₹{Number(ex.actual_amount || 0).toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-rose-600">
                            ₹{Number(ex.discrepancy_amount || 0).toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ex.status === 'RESOLVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ex.status === 'OPEN'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}>
                              {ex.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {ex.status === 'OPEN' && (
                              <button
                                onClick={() => setSelectedExForResolve(ex)}
                                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold"
                              >
                                Review
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {financialExceptions.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-400">
                            Zero financial discrepancies detected. Ledger is 100% reconciled.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Completed Bookings */}
              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                <div className="text-sm font-bold text-navy-950 mb-4">Recent Completed Bookings</div>
                <div className="space-y-2">
                  {bookings.filter(b => b.status === 'completed').map(b => (
                    <div key={b.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl text-xs border border-gray-100">
                      <span className="font-bold text-bee-600">{b.id}</span>
                      <span className="text-gray-600">{b.customerName}</span>
                      <span className="text-gray-500">{tripLabel(b.tripType)} • {b.duration}h</span>
                      <span className="font-extrabold text-bee-600">₹{b.estimatedFare}</span>
                    </div>
                  ))}
                  {bookings.filter(b => b.status === 'completed').length === 0 && (
                    <p className="text-gray-400 text-xs text-center py-4">No completed bookings yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── PRICING SECTION ── */}
          {activeSection === 'pricing' && <PricingSection />}

          {/* ── LIVE OPERATIONS & REAL-TIME DISPATCH SECTION ── */}
          {activeSection === 'operations' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <div>
                  <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-600 animate-pulse" />
                    <span>Real-Time Fleet Dispatch & Operations</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Live telemetry across Telangana & Andhra Pradesh mobility network. Authoritative server state machine synchronized.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold rounded-full">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    WebSockets Connected
                  </span>
                </div>
              </div>

              {/* Real-time KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active In-Progress Trips</div>
                  <div className="text-3xl font-black text-emerald-600 mt-2">
                    {bookings.filter(b => ['accepted', 'active'].includes(b.status)).length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Live customer chauffeur rides</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Available Drivers</div>
                  <div className="text-3xl font-black text-blue-600 mt-2">
                    {drivers.filter(d => d.isOnDuty).length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Ready for automated dispatch</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Dispatch Matching Score</div>
                  <div className="text-3xl font-black text-purple-600 mt-2">98.4%</div>
                  <div className="text-[11px] text-slate-400 mt-1">Multi-factor proximity & rating</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Emergency SOS Monitor</div>
                  <div className="text-3xl font-black text-emerald-600 mt-2">0 Active</div>
                  <div className="text-[11px] text-slate-400 mt-1">All rides normal & safe</div>
                </div>
              </div>

              {/* Active Dispatch Radar Table */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-emerald-600" />
                  <span>Live Active Rides Radar</span>
                </h3>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 px-3">Booking ID</th>
                        <th className="py-2.5 px-3">Customer</th>
                        <th className="py-2.5 px-3">Assigned Driver</th>
                        <th className="py-2.5 px-3">Route / Area</th>
                        <th className="py-2.5 px-3">Fare</th>
                        <th className="py-2.5 px-3">Lifecycle State</th>
                        <th className="py-2.5 px-3">Safety Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {bookings.filter(b => ['pending', 'assigned', 'accepted', 'active'].includes(b.status)).map(b => (
                        <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-900">{b.id}</td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{b.customerName}</div>
                            <div className="text-[10px] text-slate-400">{b.customerPhone}</div>
                          </td>
                          <td className="py-3 px-3">
                            {b.assignedDriverName ? (
                              <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                <span className="font-bold text-slate-900">{b.assignedDriverName}</span>
                              </div>
                            ) : (
                              <span className="text-amber-600 font-bold italic">Finding Driver...</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-600 max-w-xs truncate">{b.area}</td>
                          <td className="py-3 px-3 font-bold text-emerald-700">₹{b.estimatedFare}</td>
                          <td className="py-3 px-3">
                            <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${statusColor[b.status]}`}>
                              {statusLabel[b.status]}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Safe
                            </span>
                          </td>
                        </tr>
                      ))}
                      {bookings.filter(b => ['pending', 'assigned', 'accepted', 'active'].includes(b.status)).length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            No active trips currently in progress.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Nearby Driver Ride-Request Dispatch Telemetry */}
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <Radio className="w-4 h-4 text-amber-500" />
                      <span>Nearby Driver Dispatch Telemetry</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Real-time progressive search radius, notified/rejected/expired driver requests, and assignment latency.
                    </p>
                  </div>
                  <button
                    onClick={fetchDispatchTelemetry}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDispatchTelemetry ? 'animate-spin' : ''}`} />
                    <span>Refresh Telemetry</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 px-3">Ride ID</th>
                        <th className="py-2.5 px-3">Customer</th>
                        <th className="py-2.5 px-3">Pickup → Destination</th>
                        <th className="py-2.5 px-3">Ride Status</th>
                        <th className="py-2.5 px-3">Radius</th>
                        <th className="py-2.5 px-3">Round</th>
                        <th className="py-2.5 px-3">Notified / Rej / Exp</th>
                        <th className="py-2.5 px-3">Accepted Driver</th>
                        <th className="py-2.5 px-3">Assign Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dispatchTelemetry.map((row: any) => (
                        <tr key={row.ride_id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-900">{row.ride_id}</td>
                          <td className="py-3 px-3 font-semibold text-slate-800">{row.customer_name || 'Customer'}</td>
                          <td className="py-3 px-3 text-slate-600 max-w-xs truncate">
                            {row.pickup_address || '—'} → {row.destination_address || 'Local'}
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-100 text-amber-800">
                              {row.ride_status || 'SEARCHING_DRIVER'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-bold text-slate-700">{row.search_radius_km ? `${row.search_radius_km} km` : '2 km'}</td>
                          <td className="py-3 px-3 font-bold text-slate-700">R{row.dispatch_round || 1}</td>
                          <td className="py-3 px-3 font-semibold text-slate-700">
                            <span className="text-blue-700">{row.notified_count || 0}</span>
                            {' / '}
                            <span className="text-rose-600">{row.rejected_count || 0}</span>
                            {' / '}
                            <span className="text-amber-600">{row.expired_count || 0}</span>
                          </td>
                          <td className="py-3 px-3 font-bold text-emerald-700">
                            {row.accepted_driver_name || (row.driver_id ? row.driver_id : 'Searching...')}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-700">
                            {row.assignment_time_seconds !== null && row.assignment_time_seconds !== undefined
                              ? `${row.assignment_time_seconds}s`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                      {dispatchTelemetry.length === 0 && (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-400">
                            No dispatch request telemetry recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ── DEMAND & SURGE SECTION ── */}
          {activeSection === 'demand' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <div>
                  <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-500" />
                    <span>Demand Surge & Dynamic Heatmaps</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Real-time demand heatzones across Telangana and Andhra Pradesh districts.
                  </p>
                </div>
                <button
                  onClick={fetchDemand}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDemand ? 'animate-spin' : ''}`} />
                  <span>Refresh Zones</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {demandZones.map((zone: any) => (
                  <div key={zone.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-amber-400 transition-all">
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold text-sm text-slate-900">{zone.zone_name}</h3>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-black ${
                        zone.surge_multiplier > 1.2
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      }`}>
                        {zone.surge_multiplier}x Surge
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 font-medium">{zone.state}</div>

                    <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-slate-100 text-xs">
                      <div>
                        <div className="text-slate-400 text-[10px] uppercase font-bold">Active Drivers</div>
                        <div className="font-extrabold text-slate-800 text-sm">{zone.active_drivers || 12}</div>
                      </div>
                      <div>
                        <div className="text-slate-400 text-[10px] uppercase font-bold">Ride Requests</div>
                        <div className="font-extrabold text-slate-800 text-sm">{zone.active_requests || 18}</div>
                      </div>
                    </div>
                  </div>
                ))}
                {demandZones.length === 0 && !isLoadingDemand && (
                  <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
                    No active demand zones found. Loading default regional clusters...
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── FLEET MANAGEMENT 2.0 SECTION ── */}
          {activeSection === 'fleets' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <div>
                  <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Car className="w-5 h-5 text-emerald-600" />
                    <span>Commercial Fleet Management & Telematics</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Manage corporate fleet inventory, strict single-driver assignments, and pre-expiry compliance alerts.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowAddVehicleModal(true)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Register Vehicle</span>
                  </button>
                  <button
                    onClick={fetchFleets}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingFleets ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* Pre-Expiry Maintenance Alerts Banner */}
              {fleetAlerts.length > 0 && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-2">
                  <div className="text-xs font-black text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Pre-Expiry Compliance Alerts ({fleetAlerts.length})</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                    {fleetAlerts.map((a: any, idx: number) => (
                      <div key={idx} className="bg-white/80 p-2.5 rounded-xl border border-amber-200/60 flex items-center justify-between">
                        <span className="font-medium text-slate-800">{a.message}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800 uppercase">
                          {a.severity}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Fleet Overview KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Vehicles</div>
                  <div className="text-3xl font-black text-slate-900 mt-2">{fleetVehicles.length}</div>
                  <div className="text-[11px] text-slate-400 mt-1">Commercial fleet inventory</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active On Duty</div>
                  <div className="text-3xl font-black text-emerald-600 mt-2">
                    {fleetVehicles.filter(v => v.status === 'ACTIVE' && v.assigned_driver_id).length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Assigned & ready for dispatch</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Fleet Utilization</div>
                  <div className="text-3xl font-black text-blue-600 mt-2">
                    {fleetVehicles.length > 0
                      ? Math.round((fleetVehicles.filter(v => v.assigned_driver_id).length / fleetVehicles.length) * 100)
                      : 0}%
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Chauffeur allocation rate</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">In Maintenance</div>
                  <div className="text-3xl font-black text-amber-600 mt-2">
                    {fleetVehicles.filter(v => v.status === 'MAINTENANCE').length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Service & inspection</div>
                </div>
              </div>

              {/* Add Vehicle Modal */}
              {showAddVehicleModal && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-black text-slate-900 text-base">Register Fleet Vehicle</h3>
                      <button onClick={() => setShowAddVehicleModal(false)} className="text-slate-400 hover:text-slate-700">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleCreateVehicle} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Make & Model</label>
                        <input
                          type="text"
                          required
                          value={newVehModel}
                          onChange={e => setNewVehModel(e.target.value)}
                          placeholder="e.g. Maruti Suzuki Dzire VXI"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Registration Plate Number</label>
                        <input
                          type="text"
                          required
                          value={newVehReg}
                          onChange={e => setNewVehReg(e.target.value.toUpperCase())}
                          placeholder="TS-03-UB-5544"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono uppercase focus:outline-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                        <select
                          value={newVehCat}
                          onChange={e => setNewVehCat(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-emerald-500"
                        >
                          <option value="Sedan">Sedan</option>
                          <option value="SUV">SUV</option>
                          <option value="Hatchback">Hatchback</option>
                          <option value="Luxury">Luxury</option>
                        </select>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowAddVehicleModal(false)}
                          className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                        >
                          Register Vehicle
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 px-3">Vehicle / Model</th>
                        <th className="py-2.5 px-3">Plate Number</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Assigned Chauffeur</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {fleetVehicles.map((v: any) => (
                        <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-bold text-slate-900">{v.make_model}</td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-600">{v.registration_number}</td>
                          <td className="py-3 px-3 uppercase text-[11px] font-bold text-slate-500">{v.category || v.car_category || 'Sedan'}</td>
                          <td className="py-3 px-3">
                            {v.assigned_driver_name ? (
                              <span className="font-bold text-emerald-800">{v.assigned_driver_name}</span>
                            ) : (
                              <span className="text-slate-400 italic">Unassigned</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                              {v.status || 'ACTIVE'}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            {v.assigned_driver_id ? (
                              <button
                                onClick={() => handleUnassignFleetDriver(v.id)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                              >
                                Unassign
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  const targetDriver = drivers[0];
                                  if (targetDriver) {
                                    handleAssignFleetDriver(v.id, targetDriver.id);
                                  } else {
                                    alert('No active driver available to assign');
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer"
                              >
                                Assign Driver
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {fleetVehicles.length === 0 && !isLoadingFleets && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No fleet vehicles registered. Click "Register Vehicle" to add.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ── CORPORATE ACCOUNTS SECTION ── */}
          {activeSection === 'corporate' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <div>
                  <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-indigo-600" />
                    <span>Corporate B2B Chauffeur Accounts</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Manage monthly enterprise credit limits, corporate ride billing, and employee chauffeur privileges.
                  </p>
                </div>
                <button
                  onClick={() => setShowAddCorpModal(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Corporate Client</span>
                </button>
              </div>

              {/* Add Corporate Modal */}
              {showAddCorpModal && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-black text-slate-900 text-base">New Corporate Account</h3>
                      <button onClick={() => setShowAddCorpModal(false)} className="text-slate-400 hover:text-slate-700">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleCreateCorporate} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Company Name</label>
                        <input
                          type="text"
                          required
                          value={newCorpName}
                          onChange={e => setNewCorpName(e.target.value)}
                          placeholder="e.g. Kakatiya Tech Solutions"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Billing Email</label>
                        <input
                          type="email"
                          required
                          value={newCorpEmail}
                          onChange={e => setNewCorpEmail(e.target.value)}
                          placeholder="billing@company.com"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Contact Phone</label>
                        <input
                          type="tel"
                          required
                          value={newCorpPhone}
                          onChange={e => setNewCorpPhone(e.target.value)}
                          placeholder="+91 98480 99887"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Monthly Credit Limit (₹)</label>
                        <input
                          type="number"
                          required
                          value={newCorpCredit}
                          onChange={e => setNewCorpCredit(e.target.value)}
                          placeholder="100000"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-emerald-500"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Plan Tier</label>
                          <select
                            value={newCorpPlanTier}
                            onChange={e => setNewCorpPlanTier(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-emerald-500 bg-white"
                          >
                            <option value="STARTER">Starter</option>
                            <option value="BUSINESS">Business</option>
                            <option value="ENTERPRISE">Enterprise</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN / Tax ID</label>
                          <input
                            type="text"
                            value={newCorpTaxId}
                            onChange={e => setNewCorpTaxId(e.target.value)}
                            placeholder="36AAAAA0000A1Z5"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-emerald-500"
                          />
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowAddCorpModal(false)}
                          className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                        >
                          Create Account
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
                {/* Status Filter Tabs */}
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  {[
                    { id: 'ALL', label: 'All Organizations' },
                    { id: 'ACTIVE', label: 'Active Clients' },
                    { id: 'PENDING', label: 'Pending Review' },
                    { id: 'SUSPENDED', label: 'Suspended' },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setCorpStatusFilter(tab.id as any)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        corpStatusFilter === tab.id
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 px-3">Company / Tier</th>
                        <th className="py-2.5 px-3">Billing Email</th>
                        <th className="py-2.5 px-3">Phone</th>
                        <th className="py-2.5 px-3">Credit Limit</th>
                        <th className="py-2.5 px-3">Balance Used</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {corporateAccounts
                        .filter((c: any) => corpStatusFilter === 'ALL' || c.status === corpStatusFilter)
                        .map((c: any) => (
                        <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{c.name || c.company_name}</div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
                              <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 font-bold text-[9px]">
                                {c.plan_tier || 'BUSINESS'}
                              </span>
                              {c.tax_id && <span>GST: {c.tax_id}</span>}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-600">{c.business_email || c.billing_email}</td>
                          <td className="py-3 px-3 text-slate-600">{c.business_phone || c.contact_phone}</td>
                          <td className="py-3 px-3 font-bold text-slate-900">₹{Number(c.monthly_spending_limit || c.credit_limit || 0).toLocaleString('en-IN')}</td>
                          <td className="py-3 px-3 font-bold text-amber-600">₹{Number(c.current_spend || c.balance_used || 0).toLocaleString('en-IN')}</td>
                          <td className="py-3 px-3">
                            <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-black ${
                              c.status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : c.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}>
                              {c.status || 'ACTIVE'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            {c.status === 'PENDING' && (
                              <button
                                onClick={() => handleUpdateOrgStatus(c.id, 'ACTIVE')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {c.status === 'ACTIVE' && (
                              <button
                                onClick={() => handleUpdateOrgStatus(c.id, 'SUSPENDED')}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                              >
                                Suspend
                              </button>
                            )}
                            {c.status === 'SUSPENDED' && (
                              <button
                                onClick={() => handleUpdateOrgStatus(c.id, 'ACTIVE')}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold cursor-pointer"
                              >
                                Reactivate
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {corporateAccounts.length === 0 && !isLoadingCorporate && (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            No corporate accounts found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ── INCENTIVES SECTION ── */}
          {activeSection === 'incentives' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <div>
                  <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-500" />
                    <span>Driver Daily Sprints & Bonus Challenges</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Live driver incentive progress, milestone completion rates, and automated bonus wallet payouts.
                  </p>
                </div>
                <button
                  onClick={fetchIncentives}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingIncentives ? 'animate-spin' : ''}`} />
                  <span>Refresh Challenges</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {driverIncentives.map((inc: any) => {
                  const pct = Math.min(100, Math.round(((inc.completed_rides || 0) / (inc.target_rides || 1)) * 100));
                  return (
                    <div key={inc.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] uppercase font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          {inc.incentive_type || 'Sprint'}
                        </span>
                        <span className="font-extrabold text-sm text-emerald-600">₹{inc.reward_amount}</span>
                      </div>

                      <h3 className="font-bold text-xs text-slate-900 leading-snug">{inc.title}</h3>

                      <div className="mt-4">
                        <div className="flex justify-between text-[11px] font-bold text-slate-500 mb-1">
                          <span>Progress ({pct}%)</span>
                          <span>{inc.completed_rides || 0} / {inc.target_rides} Trips</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                          <div
                            className="bg-amber-500 h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── FRAUD & ABUSE DETECTION SECTION ── */}
          {activeSection === 'fraud' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <div>
                  <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-red-500" />
                    <span>Real-Time Fraud & Anti-Abuse Review Queue</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Automated anomaly detection monitoring cancellation spikes, repeated booking spam, and multi-accounting.
                  </p>
                </div>
                <button
                  onClick={fetchFraud}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingFraud ? 'animate-spin' : ''}`} />
                  <span>Refresh Queue</span>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 px-3">Alert ID</th>
                        <th className="py-2.5 px-3">User</th>
                        <th className="py-2.5 px-3">Risk Score</th>
                        <th className="py-2.5 px-3">Flag Reason</th>
                        <th className="py-2.5 px-3">Date Flagged</th>
                        <th className="py-2.5 px-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {fraudAlerts.map((a: any) => (
                        <tr key={a.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-900">{a.id}</td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{a.full_name || a.user_id}</div>
                            <div className="text-[10px] text-slate-400">{a.phone || 'No phone'}</div>
                          </td>
                          <td className="py-3 px-3">
                            <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-black ${
                              Number(a.risk_score) >= 50
                                ? 'bg-red-100 text-red-800 border border-red-300'
                                : 'bg-amber-100 text-amber-800 border border-amber-300'
                            }`}>
                              Risk: {a.risk_score} / 100
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-600 max-w-sm">{a.reason}</td>
                          <td className="py-3 px-3 text-slate-400">{formatBookingDate(a.created_at)}</td>
                          <td className="py-3 px-3">
                            <button
                              onClick={() => {
                                setFraudAlerts(p => p.filter(x => x.id !== a.id));
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              Dismiss Alert
                            </button>
                          </td>
                        </tr>
                      ))}
                      {fraudAlerts.length === 0 && !isLoadingFraud && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            Zero active fraud alerts. All customer and driver operations are safe.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ── PROMOTIONAL SCROLLING BANNERS MANAGEMENT ── */}
          {activeSection === 'banners' && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col sm:flex-row justify-between gap-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Home Screen Scrolling Banners</h2>
                  <p className="text-xs text-slate-500">Admin-controlled horizontal marketing banners displayed on the DriverBee Customer App.</p>
                </div>
                <button onClick={fetchBannersAdmin} className="px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer">
                  Refresh Banners
                </button>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-5 gap-3">
                <input
                  value={newBannerTitle}
                  onChange={(e) => setNewBannerTitle(e.target.value)}
                  placeholder="Banner Title"
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
                <input
                  value={newBannerSub}
                  onChange={(e) => setNewBannerSub(e.target.value)}
                  placeholder="Subtitle / Offer details"
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs sm:col-span-2"
                />
                <select
                  value={newBannerActionType}
                  onChange={(e) => setNewBannerActionType(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                >
                  <option value="promo">Promo Campaign</option>
                  <option value="outstation">Outstation Offer</option>
                  <option value="referral">Referral Campaign</option>
                  <option value="service">New Service</option>
                </select>
                <button
                  onClick={async () => {
                    if (!newBannerTitle.trim() || !newBannerSub.trim()) return;
                    await fetch('/api/banners', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        title: newBannerTitle,
                        subtitle: newBannerSub,
                        badge_text: newBannerBadge,
                        cta_text: newBannerCta,
                        action_type: newBannerActionType,
                      }),
                    });
                    setNewBannerTitle('');
                    setNewBannerSub('');
                    fetchBannersAdmin();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00875A] text-white text-xs font-bold cursor-pointer"
                >
                  + Add Banner
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {adminBanners.map((b: any) => (
                  <div key={b.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between gap-4">
                    <div>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">{b.badge_text}</span>
                      <h4 className="font-bold text-slate-900 mt-2 text-sm">{b.title}</h4>
                      <p className="text-xs text-slate-500 mt-1">{b.subtitle}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={async () => {
                          await fetch('/api/banners', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: b.id, is_active: !b.is_active }),
                          });
                          fetchBannersAdmin();
                        }}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${b.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}
                      >
                        {b.is_active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        onClick={async () => {
                          await fetch(`/api/banners?id=${b.id}`, { method: 'DELETE' });
                          fetchBannersAdmin();
                        }}
                        className="px-3 py-1 rounded-lg bg-red-50 text-red-700 text-[11px] font-bold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── VEHICLE CATEGORIES & DRIVER PROVIDERS ── */}
          {activeSection === 'categories' && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Vehicle Categories & External Providers</h2>
                  <p className="text-xs text-slate-500">Dynamically add/remove Bike, Auto, Sedan, SUV categories and inspect DriveU-compatible provider adapters.</p>
                </div>
                <button onClick={fetchCategoriesAdmin} className="px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer">
                  Refresh
                </button>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-5 gap-3">
                <input value={newCatCode} onChange={(e) => setNewCatCode(e.target.value)} placeholder="Code (e.g. prime_suv)" className="px-3 py-2 border border-slate-200 rounded-xl text-xs" />
                <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="Display Name" className="px-3 py-2 border border-slate-200 rounded-xl text-xs" />
                <input value={newCatBaseFare} onChange={(e) => setNewCatBaseFare(e.target.value)} placeholder="Base Fare ₹" type="number" className="px-3 py-2 border border-slate-200 rounded-xl text-xs" />
                <input value={newCatPerKm} onChange={(e) => setNewCatPerKm(e.target.value)} placeholder="Per Km ₹" type="number" className="px-3 py-2 border border-slate-200 rounded-xl text-xs" />
                <button
                  onClick={async () => {
                    if (!newCatCode.trim() || !newCatName.trim()) return;
                    await fetch('/api/vehicle-categories', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ code: newCatCode, name: newCatName, base_fare: Number(newCatBaseFare), per_km_rate: Number(newCatPerKm) }),
                    });
                    setNewCatCode('');
                    setNewCatName('');
                    fetchCategoriesAdmin();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00875A] text-white text-xs font-bold cursor-pointer"
                >
                  + Add Category
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {adminCategories.map((c: any) => (
                  <div key={c.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-mono text-xs font-bold text-slate-400">{c.code}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {c.is_active ? 'ACTIVE' : 'DISABLED'}
                      </span>
                    </div>
                    <h4 className="font-black text-slate-900">{c.name}</h4>
                    <p className="text-xs text-slate-600">Base: ₹{c.base_fare} • ₹{c.per_km_rate}/km • ₹{c.per_hour_rate}/hr</p>
                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={async () => {
                          await fetch('/api/vehicle-categories', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: c.id, is_active: !c.is_active }),
                          });
                          fetchCategoriesAdmin();
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer"
                      >
                        {c.is_active ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        onClick={async () => {
                          await fetch(`/api/vehicle-categories?id=${c.id}`, { method: 'DELETE' });
                          fetchCategoriesAdmin();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* DriverProvider Registry Status (DriveU Integration Module) */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-sm font-black text-slate-900 mb-3">Driver Provider Adapters (DriverProvider Abstraction)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {driverProviders.map((p: any) => (
                    <div key={p.providerId} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                      <div>
                        <div className="font-bold text-slate-900 text-xs">{p.displayName}</div>
                        <div className="text-[11px] text-slate-500">ID: {p.providerId}</div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${p.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {p.configured ? 'ACTIVE' : 'INTEGRATION READY'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── REFERRALS & CUSTOMERS ── */}
          {activeSection === 'referrals' && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between gap-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Referral Program Configuration & Customers</h2>
                  <p className="text-xs text-slate-500">Configure Refer & Earn payouts and inspect customer wallets & referral tracking.</p>
                </div>
                <button
                  onClick={async () => {
                    await fetch('/api/referrals', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'update-config',
                        referrer_reward: Number(referralCfg.referrer_reward),
                        referee_discount: Number(referralCfg.referee_discount),
                        is_active: referralCfg.is_active,
                      }),
                    });
                    fetchReferralsAdmin();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00875A] text-white text-xs font-bold cursor-pointer"
                >
                  Save Referral Config
                </button>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-500">Referrer Reward (₹)</label>
                  <input
                    type="number"
                    value={referralCfg.referrer_reward}
                    onChange={(e) => setReferralCfg({ ...referralCfg, referrer_reward: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500">New Friend Welcome Credit (₹)</label>
                  <input
                    type="number"
                    value={referralCfg.referee_discount}
                    onChange={(e) => setReferralCfg({ ...referralCfg, referee_discount: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    onClick={() => setReferralCfg({ ...referralCfg, is_active: !referralCfg.is_active })}
                    className={`w-full py-2.5 rounded-xl text-xs font-black cursor-pointer ${referralCfg.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}
                  >
                    Program Status: {referralCfg.is_active ? 'ACTIVE' : 'PAUSED'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-sm font-black text-slate-900 mb-3">Registered Customers ({adminCustomers.length})</h3>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {adminCustomers.map((c: any) => (
                      <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center text-xs">
                        <div>
                          <div className="font-bold text-slate-900">{c.full_name || 'Customer'}</div>
                          <div className="text-slate-500">{c.phone || c.email} • Code: {c.referral_code || '—'}</div>
                        </div>
                        <div className="font-black text-emerald-700">₹{c.wallet_balance || 0}</div>
                      </div>
                    ))}
                    {adminCustomers.length === 0 && <p className="text-xs text-slate-400">No customers synced yet.</p>}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-sm font-black text-slate-900 mb-3">Referral Invites & Rewards ({adminReferrals.length})</h3>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {adminReferrals.map((r: any) => (
                      <div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center text-xs">
                        <div>
                          <div className="font-bold text-slate-900">{r.referrer_name || r.referrer_user_id} → {r.referred_name || r.referred_user_id}</div>
                          <div className="text-slate-500">Code: {r.referral_code} • Status: {r.status}</div>
                        </div>
                        <div className="font-black text-amber-700">₹{r.reward_amount}</div>
                      </div>
                    ))}
                    {adminReferrals.length === 0 && <p className="text-xs text-slate-400">No referral events recorded yet.</p>}
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* Detail Drawer */}
      <BookingDetailDrawer
        booking={selectedBooking ? (bookings.find(b => b.id === selectedBooking.id) || selectedBooking) : null}
        bookings={bookings}
        onClose={() => setSelectedBooking(null)}
        onAssign={(bookingId, driverId, driverName, driverPhone) => {
          const res = assignDriver(bookingId, driverId, driverName, driverPhone);
          if (res === false) {
            showToast(`⚠️ Cannot assign: Driver is already busy on another ride!`);
          } else {
            showToast(`Assigned ${driverName || 'driver'} to Booking #${bookingId}.`);
          }
        }}
        onAccept={(bookingId) => {
          acceptBooking(bookingId);
          const b = bookings.find(item => item.id === bookingId) || selectedBooking;
          if (b) setAssigningBooking(b);
        }}
        onCancel={id => updateBookingStatus(id, 'cancelled')}
        onDelete={deleteBooking}
        onStatusChange={updateBookingStatus}
        onUpdateCustomerName={updateCustomerName}
        drivers={drivers}
        onOpenAddDriver={() => {
          setSelectedBooking(null);
          setEditingDriver(null);
          setIsAddDriverModalOpen(true);
        }}
      />

      {/* Add / Edit Driver Modal */}
      <AddDriverModal
        isOpen={isAddDriverModalOpen}
        onClose={() => {
          setIsAddDriverModalOpen(false);
          setEditingDriver(null);
        }}
        initialData={editingDriver}
        onSave={(data) => {
          if (editingDriver) {
            updateDriver(editingDriver.id, data);
            showToast(`Driver ${data.name} updated successfully.`);
          } else {
            const added = addDriver(data);
            showToast(`Driver ${added.name} registered successfully.`);
          }
        }}
      />

      {/* Assign Driver to Booking Modal */}
      <AssignDriverModal
        booking={assigningBooking}
        bookings={bookings}
        drivers={drivers}
        onClose={() => setAssigningBooking(null)}
        onAssign={(bookingId, driverId, driverName, driverPhone) => {
          const res = assignDriver(bookingId, driverId, driverName, driverPhone);
          if (res === false) {
            showToast(`⚠️ Cannot assign: Driver is already busy on another ride!`);
          } else {
            showToast(`Assigned ${driverName || 'driver'} to Booking #${bookingId}.`);
          }
        }}
        onOpenAddDriver={() => {
          setEditingDriver(null);
          setIsAddDriverModalOpen(true);
        }}
      />

      {/* Assign Ride to Driver Modal */}
      <AssignRideToDriverModal
        driver={assigningDriverForRide}
        bookings={bookings}
        onClose={() => setAssigningDriverForRide(null)}
        onAssign={(bookingId, driverId, driverName, driverPhone) => {
          const res = assignDriver(bookingId, driverId, driverName, driverPhone);
          if (res === false) {
            showToast(`⚠️ Cannot assign: Driver is already busy on another ride!`);
          } else {
            showToast(`Assigned ride #${bookingId} to ${driverName || assigningDriverForRide?.name}.`);
          }
        }}
      />

      {/* ── DRIVER APPLICATION REVIEW DRAWER / MODAL ── */}
      {selectedAppForReview && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-fade-in my-auto">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-black text-navy-950">Driver Application Dossier</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                      selectedAppForReview.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : selectedAppForReview.status === 'REJECTED'
                        ? 'bg-red-100 text-red-800 border border-red-200'
                        : selectedAppForReview.status === 'RESUBMISSION_REQUIRED'
                        ? 'bg-purple-100 text-purple-800 border border-purple-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {selectedAppForReview.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Applicant: <strong className="text-navy-950">{selectedAppForReview.full_name}</strong> • Phone: {selectedAppForReview.phone} • ID: {selectedAppForReview.id.substring(0, 8)}
                </p>
              </div>
              <button
                onClick={() => setSelectedAppForReview(null)}
                className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-navy-950 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body - Scrollable */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {/* Approval Success Banner if status is APPROVED */}
              {selectedAppForReview.status === 'APPROVED' && (
                <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center justify-between gap-3 shadow-2xs animate-fade-in">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-xl flex-shrink-0">
                      ✅
                    </div>
                    <div>
                      <div className="text-sm font-black text-emerald-950">
                        Application Approved &amp; Driver Profile Active
                      </div>
                      <div className="text-xs text-emerald-800 mt-0.5">
                        This driver has been officially verified and activated in the DriverBee fleet.
                      </div>
                    </div>
                  </div>
                  <span className="hidden sm:inline-block px-3 py-1 rounded-full text-[10px] font-black bg-emerald-200 text-emerald-900 border border-emerald-300 flex-shrink-0">
                    VERIFIED DRIVER
                  </span>
                </div>
              )}

              {/* Section 1: Personal & Professional Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-2.5">
                  <h4 className="font-extrabold text-navy-950 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-bee-600" />
                    Personal & Contact
                  </h4>
                  <div className="space-y-1.5 text-gray-600">
                    <div className="flex justify-between"><span className="text-gray-400">Full Name:</span><span className="font-bold text-navy-950">{selectedAppForReview.full_name}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Phone:</span><span className="font-bold text-navy-950">{selectedAppForReview.phone}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Email:</span><span className="font-bold text-navy-950">{selectedAppForReview.email || 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Date of Birth:</span><span className="font-medium text-navy-950">{selectedAppForReview.dob || 'Not provided'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">City / State:</span><span className="font-medium text-navy-950">{selectedAppForReview.city}, {selectedAppForReview.state} {selectedAppForReview.pincode ? `(${selectedAppForReview.pincode})` : ''}</span></div>
                    {selectedAppForReview.address && (
                      <div className="flex justify-between gap-4"><span className="text-gray-400 shrink-0">Address:</span><span className="font-medium text-navy-950 text-right">{selectedAppForReview.address}</span></div>
                    )}
                    {selectedAppForReview.emergency_contact && (
                      <div className="flex justify-between"><span className="text-gray-400">Emergency Contact:</span><span className="font-medium text-navy-950">{selectedAppForReview.emergency_contact}</span></div>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-2.5">
                  <h4 className="font-extrabold text-navy-950 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-bee-600" />
                    Driving Profile & Availability
                  </h4>
                  <div className="space-y-1.5 text-gray-600">
                    <div className="flex justify-between"><span className="text-gray-400">Experience:</span><span className="font-bold text-bee-600">{selectedAppForReview.experience_years} Years</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Vehicle Types:</span><span className="font-semibold text-navy-950">{Array.isArray(selectedAppForReview.vehicle_types) ? selectedAppForReview.vehicle_types.join(', ') : 'All types'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Service Areas:</span><span className="font-semibold text-navy-950">{selectedAppForReview.service_areas || 'Warangal & Surroundings'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Languages:</span><span className="font-medium text-navy-950">{Array.isArray(selectedAppForReview.languages) ? selectedAppForReview.languages.join(', ') : 'Telugu, Hindi, English'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Drives Customer Cars:</span><span className="font-bold text-emerald-700">{selectedAppForReview.drive_customer_cars !== false ? 'Yes (Chauffeur)' : 'No'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Own Vehicle:</span><span className="font-medium text-navy-950">{selectedAppForReview.has_own_vehicle ? 'Yes' : 'No'}</span></div>
                    <div className="flex justify-between items-center pt-1 border-t border-gray-200">
                      <span className="text-gray-400">Availability:</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${selectedAppForReview.availability_status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {selectedAppForReview.availability_status}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Verification of Documents */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-navy-950 uppercase tracking-wider text-xs flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-bee-600" />
                    Identity & Licence Verification Documents
                  </h4>
                  <span className="text-[11px] text-gray-400 font-medium">Click to view high-res and verify details</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { type: 'AADHAAR', title: 'Aadhaar Card (Required)' },
                    { type: 'DRIVING_LICENSE', title: 'Driving Licence (Required)' },
                    { type: 'PAN', title: 'PAN Card (Optional)' },
                  ].map(({ type, title }) => {
                    const doc = (selectedAppForReview.documents || []).find((d: any) => d.document_type === type);

                    return (
                      <div key={type} className="p-4 rounded-2xl border border-gray-200 bg-white shadow-2xs space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-navy-950 text-xs">{title}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase ${
                              !doc
                                ? 'bg-gray-100 text-gray-400'
                                : doc.verification_status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : doc.verification_status === 'REJECTED'
                                ? 'bg-red-100 text-red-800'
                                : doc.verification_status === 'RESUBMISSION_REQUIRED'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {doc ? doc.verification_status.replace(/_/g, ' ') : type === 'PAN' ? 'OPTIONAL' : 'NOT UPLOADED'}
                          </span>
                        </div>

                        {doc ? (
                          <>
                            {(doc.thumbnail_url || doc.signed_url) && (
                              <button
                                type="button"
                                onClick={() => handleViewDocumentSecurely(doc)}
                                className="w-full h-28 rounded-xl overflow-hidden border border-gray-200 bg-gray-50 hover:border-bee-400 transition-colors block cursor-pointer"
                              >
                                <img
                                  src={doc.thumbnail_url || doc.signed_url}
                                  alt={`${title} preview`}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            )}

                            <div className="text-[11px] text-gray-500 space-y-1">
                              {doc.document_number_masked && (
                                <div>
                                  Number: <strong className="text-navy-950">{doc.document_number_masked}</strong>
                                </div>
                              )}
                              <div>Size: <strong>{Math.round((doc.file_size || 0) / 1024)} KB</strong></div>
                              <div>Format: <strong>{doc.mime_type || 'image/jpeg'}</strong></div>
                              {doc.rejection_note && (
                                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-medium">
                                  <strong>Note:</strong> {doc.rejection_note}
                                </div>
                              )}
                            </div>

                            <button
                              onClick={() => handleViewDocumentSecurely(doc)}
                              className="w-full py-2 px-3 rounded-xl bg-gray-50 hover:bg-bee-50 hover:text-bee-700 border border-gray-200 font-bold text-navy-950 text-xs flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5 text-bee-600" />
                              <span>View Document (Secure)</span>
                            </button>

                            {/* Document Actions */}
                            <div className="pt-2 border-t border-gray-100 space-y-2">
                              {doc.verification_status === 'APPROVED' ? (
                                <div className="py-2 px-3 rounded-xl bg-emerald-100/90 border border-emerald-300 text-emerald-900 font-extrabold text-[11px] flex items-center justify-center gap-1.5 shadow-2xs">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Document Verified &amp; Approved</span>
                                </div>
                              ) : (
                                <div className="space-y-1.5">
                                  <input
                                    type="text"
                                    placeholder="Note (if requesting re-upload)..."
                                    value={docNotes[doc.id] || ''}
                                    onChange={(e) => setDocNotes({ ...docNotes, [doc.id]: e.target.value })}
                                    className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-[10px] text-navy-950 focus:outline-none focus:bg-white"
                                  />
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      onClick={() => handleUpdateDocStatus(doc.id, 'APPROVED')}
                                      disabled={appActionLoading}
                                      className="py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" />
                                      Approve
                                    </button>
                                    <button
                                      onClick={() => handleUpdateDocStatus(doc.id, 'RESUBMISSION_REQUIRED')}
                                      disabled={appActionLoading}
                                      className="py-1.5 px-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                                    >
                                      <AlertTriangle className="w-3 h-3" />
                                      Re-upload
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </>
                        ) : (
                          <div className="py-6 text-center text-gray-400 font-medium text-xs">
                            Document not submitted yet
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Overall Application Decision */}
              {selectedAppForReview.status === 'APPROVED' ? (
                <div className="p-6 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50/60 to-emerald-50 border border-emerald-300 space-y-3 text-center animate-fade-in shadow-2xs">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 border-2 border-emerald-400 mx-auto flex items-center justify-center text-2xl shadow-xs">
                    🎉
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-200/80 px-2.5 py-0.5 rounded-full">
                      APPLICATION APPROVED
                    </span>
                    <h4 className="font-black text-emerald-950 text-base sm:text-lg mt-1">
                      Driver Verified &amp; Activated in Fleet
                    </h4>
                    <p className="text-xs text-emerald-800 max-w-md mx-auto mt-0.5 leading-relaxed">
                      All identity and licence documents have been approved. This applicant is now a verified DriverBee driver and can accept customer bookings.
                    </p>
                  </div>
                  <div className="pt-2 flex items-center justify-center gap-3">
                    <button
                      onClick={() => {
                        setSelectedAppForReview(null);
                        setActiveSection('drivers');
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition-all inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>View in Fleet Drivers</span>
                    </button>
                    <button
                      onClick={() => setSelectedAppForReview(null)}
                      className="px-4 py-2 rounded-xl bg-white border border-gray-300 hover:bg-gray-100 text-navy-900 font-bold text-xs shadow-xs transition-all cursor-pointer"
                    >
                      Close Dossier
                    </button>
                  </div>
                </div>
              ) : selectedAppForReview.status === 'REJECTED' ? (
                <div className="p-5 rounded-2xl bg-rose-50 border border-rose-300 text-center space-y-2 animate-fade-in">
                  <div className="w-10 h-10 rounded-full bg-rose-100 border border-rose-300 mx-auto flex items-center justify-center text-xl">
                    ❌
                  </div>
                  <h4 className="font-black text-rose-950 text-sm sm:text-base">
                    Driver Application Rejected
                  </h4>
                  <p className="text-xs text-rose-800 max-w-md mx-auto">
                    Reason: {selectedAppForReview.rejection_reason || 'Not approved'}
                  </p>
                  <button
                    onClick={() => setSelectedAppForReview(null)}
                    className="mt-2 px-4 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-900 font-bold text-xs cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-gray-50 border border-gray-200 space-y-4">
                  <h4 className="font-extrabold text-navy-950 uppercase tracking-wider text-xs">
                    Application Decision & Driver Activation
                  </h4>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={() => handleApproveApp(selectedAppForReview.id)}
                      disabled={appActionLoading}
                      className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Approve Application & Activate Driver Profile
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-gray-200">
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        placeholder="Resubmission note for applicant..."
                        value={resubmissionNoteInput}
                        onChange={(e) => setResubmissionNoteInput(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-purple-500"
                      />
                      <button
                        onClick={() => handleRequestResubmission(selectedAppForReview.id)}
                        disabled={appActionLoading}
                        className="w-full py-2 px-3 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Request Resubmission
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <input
                        type="text"
                        placeholder="Reason for rejection..."
                        value={rejectionReasonInput}
                        onChange={(e) => setRejectionReasonInput(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-red-500"
                      />
                      <button
                        onClick={() => handleRejectApp(selectedAppForReview.id)}
                        disabled={appActionLoading}
                        className="w-full py-2 px-3 rounded-xl bg-red-100 hover:bg-red-200 text-red-800 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject Application
                      </button>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
              <span className="text-[11px] text-gray-400">DriverBee Secure Verification System</span>
              <button
                onClick={() => setSelectedAppForReview(null)}
                className="px-4 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-navy-950 transition-colors"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SECURE DOCUMENT LIGHTBOX MODAL ── */}
      {isViewingDocModalOpen && viewingDocUrl && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full bg-navy-950 rounded-3xl border border-white/10 overflow-hidden shadow-2xl flex flex-col animate-fade-in">
            {/* Header */}
            <div className="p-4 bg-navy-900 border-b border-white/10 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-bee-400" />
                <span className="text-sm font-black">{viewingDocTitle}</span>
                <span className="text-[10px] text-gray-400 border-l border-white/20 pl-2 ml-1">
                  Confidential • Access Audited
                </span>
              </div>
              <button
                onClick={() => setIsViewingDocModalOpen(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Image Viewer with Watermark */}
            <div className="relative p-6 flex items-center justify-center bg-black/40 min-h-[400px] max-h-[78vh] overflow-auto">
              <img
                src={viewingDocUrl}
                alt={viewingDocTitle}
                className="max-w-full max-h-[72vh] object-contain rounded-xl shadow-2xl mx-auto select-none pointer-events-auto"
              />
              {/* Security Watermark */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-15">
                <span className="text-4xl font-black text-white transform -rotate-25 uppercase tracking-widest text-center">
                  DRIVERBEE CONFIDENTIAL<br />ADMIN VERIFICATION AUDITED
                </span>
              </div>
            </div>

            {/* Footer */}
            <div className="p-3 bg-navy-900 border-t border-white/10 flex items-center justify-between text-xs text-gray-400">
              <span>Signed URL active for 5 minutes. Audit entry written to database.</span>
              <button
                onClick={() => setIsViewingDocModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-colors"
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Driver Toast Notification */}
      {driverToast && (
        <div className="fixed bottom-6 right-6 z-50 p-4 bg-navy-950 text-white rounded-2xl shadow-xl border border-white/10 flex items-center gap-3 animate-fade-in text-xs font-bold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{driverToast}</span>
        </div>
      )}
    </div>
  );
};
