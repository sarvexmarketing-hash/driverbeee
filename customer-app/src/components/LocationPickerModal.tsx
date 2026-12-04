import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {
  X,
  Search,
  MapPin,
  Navigation,
  Home,
  Briefcase,
  Clock,
  Bookmark,
  Check,
} from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { SavedPlaceItem } from '../types';
import { apiRequest } from '../services/apiClient';
import { detectAccurateLocation, reverseGeocodeExact } from '../utils/location';
import { RouteMapPreview } from './RouteMapPreview';

interface LocationPickerModalProps {
  isOpen: boolean;
  initialFocus?: 'pickup' | 'drop';
  userId?: string;
  pickupAddress: string;
  pickupCoords: { lat: number; lng: number };
  dropAddress: string;
  dropCoords: { lat: number; lng: number };
  onConfirmLocations: (result: {
    pickupAddress: string;
    pickupLat: number;
    pickupLng: number;
    dropAddress: string;
    dropLat: number;
    dropLng: number;
  }) => void;
  onClose: () => void;
}

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  isOpen,
  initialFocus = 'drop',
  userId = 'cust-demo-1',
  pickupAddress: initPickup,
  pickupCoords: initPickupCoords,
  dropAddress: initDrop,
  dropCoords: initDropCoords,
  onConfirmLocations,
  onClose,
}) => {
  const [activeField, setActiveField] = useState<'pickup' | 'drop'>(initialFocus);
  const [pickup, setPickup] = useState(initPickup);
  const [pCoords, setPCoords] = useState(initPickupCoords);
  const [drop, setDrop] = useState(initDrop);
  const [dCoords, setDCoords] = useState(initDropCoords);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlaceItem[]>([]);
  const [recentLocations, setRecentLocations] = useState<any[]>([]);
  const [isLocating, setIsLocating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveField(initialFocus);
    setPickup(initPickup);
    setPCoords(initPickupCoords);
    setDrop(initDrop);
    setDCoords(initDropCoords);
    setSearchQuery('');
    loadPlaces();
  }, [isOpen]);

  const loadPlaces = async () => {
    try {
      const { ok, data } = await apiRequest(`/api/locations?userId=${encodeURIComponent(userId)}`);
      if (ok && data?.success) {
        setSavedPlaces(data.savedPlaces || []);
        setRecentLocations(data.recentLocations || []);
        setSearchResults(data.suggestions || []);
      }
    } catch {}
  };

  const handleSearch = async (text: string) => {
    setSearchQuery(text);
    if (activeField === 'pickup') setPickup(text);
    else setDrop(text);

    let list: any[] = [];
    try {
      const { ok, data } = await apiRequest(`/api/locations?action=search&q=${encodeURIComponent(text)}`);
      if (ok && data?.success && Array.isArray(data.locations)) {
        list = data.locations;
      }
    } catch {}

    // Direct OpenStreetMap fallback for every town/village/street in AP & Telangana
    const q = text.trim();
    if (q.length >= 3 && list.length < 3) {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&countrycodes=in&viewbox=76.7,20.0,84.9,12.6&bounded=1&addressdetails=1&limit=6`,
          { headers: { 'User-Agent': 'DriverBeeCustomer/1.0' } }
        );
        if (res.ok) {
          const rows: any[] = await res.json();
          const extra = rows
            .filter((r) => {
              const st = String(r.address?.state || '').toLowerCase();
              return !st || st.includes('telangana') || st.includes('andhra');
            })
            .map((r) => ({
              name: String(r.display_name || '').split(',').slice(0, 3).join(',').trim(),
              city: r.address?.state || 'Andhra Pradesh / Telangana',
              lat: Number(r.lat),
              lng: Number(r.lon),
            }));
          list = [...list, ...extra];
        }
      } catch {}
    }

    setSearchResults(list);
  };

  const handleUseGps = async () => {
    setIsLocating(true);
    try {
      const res = await detectAccurateLocation();
      if (!res.gpsFixed) return;
      const label = res.formattedAddress || res.cityName;
      if (activeField === 'pickup') {
        setPickup(label);
        setPCoords({ lat: res.coords.lat, lng: res.coords.lon });
      } else {
        setDrop(label);
        setDCoords({ lat: res.coords.lat, lng: res.coords.lon });
      }
    } finally {
      setIsLocating(false);
    }
  };

  const handleSelectSuggestion = (loc: { name?: string; address?: string; lat?: number; lng?: number; latitude?: number; longitude?: number }) => {
    const label = loc.name || loc.address || '';
    const lat = Number(loc.lat ?? loc.latitude ?? (activeField === 'pickup' ? 17.9689 : 17.9985));
    const lng = Number(loc.lng ?? loc.longitude ?? (activeField === 'pickup' ? 79.5941 : 79.5612));
    if (activeField === 'pickup') {
      setPickup(label);
      setPCoords({ lat, lng });
      setActiveField('drop');
    } else {
      setDrop(label);
      setDCoords({ lat, lng });
    }
    setSearchQuery('');
  };

  const handleSavePlace = async (label: 'Home' | 'Work') => {
    const addr = activeField === 'pickup' ? pickup : drop;
    const coords = activeField === 'pickup' ? pCoords : dCoords;
    if (!addr.trim()) return;
    await apiRequest('/api/locations', {
      method: 'POST',
      body: JSON.stringify({
        userId,
        label,
        address: addr,
        latitude: coords.lat,
        longitude: coords.lng,
      }),
    });
    loadPlaces();
  };

  const handleConfirm = () => {
    onConfirmLocations({
      pickupAddress: pickup.trim() || 'Warangal, Telangana',
      pickupLat: pCoords.lat,
      pickupLng: pCoords.lng,
      dropAddress: drop.trim() || 'Hanamkonda Bus Station, Warangal',
      dropLat: dCoords.lat,
      dropLng: dCoords.lng,
    });
    onClose();
  };

  const homePlace = savedPlaces.find((p) => p.label.toLowerCase() === 'home');
  const workPlace = savedPlaces.find((p) => p.label.toLowerCase() === 'work');

  return (
    <Modal visible={isOpen} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn}>
            <X size={20} color={COLORS.navy[800]} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Select Pickup & Destination</Text>
          <View style={{ width: 34 }} />
        </View>

        {/* Pickup -> Drop Inputs */}
        <View style={styles.inputsCard}>
          <TouchableOpacity
            style={[styles.fieldBox, activeField === 'pickup' && styles.fieldBoxActive]}
            onPress={() => setActiveField('pickup')}
            activeOpacity={0.9}
          >
            <View style={[styles.dot, { backgroundColor: '#059669' }]} />
            <TextInput
              style={styles.input}
              value={pickup}
              onFocus={() => setActiveField('pickup')}
              onChangeText={(t) => {
                setActiveField('pickup');
                handleSearch(t);
              }}
              placeholder="Pickup location"
              placeholderTextColor={COLORS.navy[400]}
            />
          </TouchableOpacity>

          <View style={styles.connectorLine} />

          <TouchableOpacity
            style={[styles.fieldBox, activeField === 'drop' && styles.fieldBoxActive]}
            onPress={() => setActiveField('drop')}
            activeOpacity={0.9}
          >
            <View style={[styles.dot, { backgroundColor: '#7C3AED' }]} />
            <TextInput
              style={styles.input}
              value={drop}
              onFocus={() => setActiveField('drop')}
              onChangeText={(t) => {
                setActiveField('drop');
                handleSearch(t);
              }}
              placeholder="Where are you going?"
              placeholderTextColor={COLORS.navy[400]}
            />
          </TouchableOpacity>
        </View>

        {/* GPS & Saved Home/Work Quick Row */}
        <View style={styles.quickActionsRow}>
          <TouchableOpacity style={styles.gpsChip} onPress={handleUseGps} activeOpacity={0.8}>
            {isLocating ? (
              <ActivityIndicator size="small" color={COLORS.bee[700]} />
            ) : (
              <Navigation size={13} color={COLORS.bee[700]} />
            )}
            <Text style={styles.gpsChipText}>Current GPS</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.savedChip}
            onPress={() => {
              if (homePlace) handleSelectSuggestion(homePlace);
              else handleSavePlace('Home');
            }}
          >
            <Home size={13} color="#2563EB" />
            <Text style={styles.savedChipText}>{homePlace ? 'Home' : '+ Save Home'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.savedChip}
            onPress={() => {
              if (workPlace) handleSelectSuggestion(workPlace);
              else handleSavePlace('Work');
            }}
          >
            <Briefcase size={13} color="#7C3AED" />
            <Text style={styles.savedChipText}>{workPlace ? 'Work' : '+ Save Work'}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          {/* Interactive Map Pin Selector */}
          <Text style={styles.sectionTitle}>TAP MAP TO MOVE {activeField.toUpperCase()} PIN</Text>
          <RouteMapPreview
            pickupLabel={pickup || 'Pickup'}
            dropLabel={drop || undefined}
            pickupLat={pCoords.lat}
            pickupLng={pCoords.lng}
            dropLat={dCoords.lat}
            dropLng={dCoords.lng}
            height={145}
            interactivePinMode={activeField}
            onMapSelectCoords={async ({ lat, lng, label }) => {
              if (activeField === 'pickup') {
                setPCoords({ lat, lng });
                setPickup(label);
                const resolved = await reverseGeocodeExact(lat, lng);
                setPickup(resolved.formattedAddress);
              } else {
                setDCoords({ lat, lng });
                setDrop(label);
                const resolved = await reverseGeocodeExact(lat, lng);
                setDrop(resolved.formattedAddress);
              }
            }}
          />

          {/* Saved Places */}
          {savedPlaces.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>SAVED PLACES</Text>
              {savedPlaces.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={styles.listRow}
                  onPress={() => handleSelectSuggestion(p)}
                >
                  <View style={styles.iconCircle}>
                    <Bookmark size={14} color="#2563EB" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{p.label}</Text>
                    <Text style={styles.rowSub} numberOfLines={1}>{p.address}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}

          {/* Recent Locations */}
          {recentLocations.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>RECENT LOCATIONS</Text>
              {recentLocations.slice(0, 4).map((r) => (
                <TouchableOpacity
                  key={r.id}
                  style={styles.listRow}
                  onPress={() => handleSelectSuggestion(r)}
                >
                  <View style={styles.iconCircle}>
                    <Clock size={14} color={COLORS.navy[600]} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle} numberOfLines={1}>{r.address}</Text>
                    {r.city ? <Text style={styles.rowSub}>{r.city}</Text> : null}
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}

          {/* Search Suggestions */}
          <Text style={styles.sectionTitle}>
            {searchQuery ? 'SEARCH RESULTS' : 'POPULAR LANDMARKS'}
          </Text>
          {searchResults.map((loc, idx) => (
            <TouchableOpacity
              key={`${loc.name}-${idx}`}
              style={styles.listRow}
              onPress={() => handleSelectSuggestion(loc)}
            >
              <View style={styles.iconCircle}>
                <MapPin size={14} color={COLORS.bee[700]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{loc.name}</Text>
                <Text style={styles.rowSub}>{loc.city}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Confirm CTA */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirm} activeOpacity={0.85}>
            <Check size={18} color="#FFFFFF" />
            <Text style={styles.confirmText}>
              Confirm Pickup & Drop
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  inputsCard: {
    margin: 16,
    marginBottom: 10,
    backgroundColor: COLORS.navy[50],
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
  },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  fieldBoxActive: {
    borderColor: COLORS.bee[500],
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  connectorLine: {
    width: 2,
    height: 10,
    backgroundColor: COLORS.navy[300],
    marginLeft: 16,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.navy[950],
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  gpsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[300],
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  gpsChipText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.bee[800],
  },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.navy[100],
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  savedChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.navy[800],
  },
  scrollBody: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.navy[400],
    letterSpacing: 0.7,
    marginTop: 14,
    marginBottom: 8,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  rowSub: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 1,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.navy[100],
    backgroundColor: '#FFFFFF',
  },
  confirmBtn: {
    backgroundColor: COLORS.bee[500],
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
});
