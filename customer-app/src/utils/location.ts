import { Platform } from 'react-native';
import * as Location from 'expo-location';

// Telangana Center Coordinates (Hanumakonda / Warangal / Hyderabad)
export const WARANGAL_CENTER = {
  lat: 17.9689,
  lon: 79.5941,
  radiusKm: 60,
};

// Known Telangana Cities, Towns & Localities
export const TELANGANA_KEYWORDS = [
  'telangana',
  'ts',
  // Hyderabad & Cyberabad Region
  'hyderabad',
  'secunderabad',
  'cyberabad',
  'gachibowli',
  'hitec city',
  'hiteccity',
  'madhapur',
  'kukatpally',
  'banjara hills',
  'jubilee hills',
  'dilsukhnagar',
  'lb nagar',
  'begumpet',
  'uppal',
  'charminar',
  'miyapur',
  'kondapur',
  'mehdipatnam',
  'shamshabad',
  'ameerpet',
  'koti',
  'somajiguda',
  'panjagutta',
  'malakpet',
  'toli chowki',
  'manikonda',
  'kompally',
  'alwal',
  'bowenpally',
  // Warangal Tri-City & Localities
  'warangal',
  'hanamkonda',
  'hanumakonda',
  'kazipet',
  'subedari',
  'nakkalagutta',
  'hunter road',
  'ramnagar',
  'balasamudram',
  'pochamma maidan',
  'waddepally',
  'kishanpura',
  'kakatiya university',
  'mandi bazar',
  'adalath circle',
  'bheemaram',
  'madikonda',
  'fatima nagar',
  'alankar',
  'lashkar bazar',
  'deshaipet',
  'mulugu road',
  'narsampet road',
  'rampally',
  'hasanparthy',
  'peddammagadda',
  'somidi',
  'shambunipet',
  'under bridge',
  'ku cross road',
  'ashoknagar',
  'bapuji nagar',
  'reddy colony',
  'vishnupuri',
  'railway gate',
  'diesel colony',
  'mamnoor',
  'dharmasagar',
  'inamguda',
  'girmajipet',
  'thimmapur',
  'urukonda',
  'rangampet',
  'geesugonda',
  'athmakur',
  'shayampet',
  // Other Telangana Districts & Towns
  'karimnagar',
  'ramagundam',
  'godavarikhani',
  'huzurabad',
  'choppadandi',
  'khammam',
  'kothagudem',
  'bhadrachalam',
  'palwancha',
  'sathupally',
  'yellandu',
  'nizamabad',
  'bodhan',
  'armoor',
  'banswada',
  'kamareddy',
  'yellareddy',
  'mahbubnagar',
  'mahabubnagar',
  'jadcherla',
  'shadnagar',
  'badepally',
  'bhutpur',
  'nalgonda',
  'miryalaguda',
  'suryapet',
  'kodad',
  'devarakonda',
  'nakrekal',
  'huzurnagar',
  'siddipet',
  'gajwel',
  'dubbak',
  'husnabad',
  'medak',
  'sangareddy',
  'zaheerabad',
  'patancheru',
  'narsapur',
  'sadasivpet',
  'vikarabad',
  'tandur',
  'pargi',
  'adilabad',
  'mancherial',
  'bellampalli',
  'mandamarri',
  'asifabad',
  'nirmal',
  'bhainsa',
  'jagtial',
  'korutla',
  'metpally',
  'dharmapuri',
  'peddapalli',
  'sultanabad',
  'manthani',
  'rajanna sircilla',
  'sircilla',
  'vemulawada',
  'jayashankar bhupalpally',
  'bhupalpally',
  'parkal',
  'kataram',
  'mulugu',
  'eturnagaram',
  'medaram',
  'pasra',
  'mahabubabad',
  'thorrur',
  'kesamudram',
  'dornakal',
  'maripeda',
  'jangaon',
  'station ghanpur',
  'palakurthi',
  'bachannapet',
  'wanaparthy',
  'nagarkurnool',
  'achampet',
  'kollapur',
  'kalwakurthy',
  'gadwal',
  'jogulamba gadwal',
  'alampur',
  'narayanpet',
  'makthal',
];

// Known Andhra Pradesh Cities, Towns & Localities
export const ANDHRA_PRADESH_KEYWORDS = [
  'andhra',
  'andhra pradesh',
  'ap',
  // Visakhapatnam & Coastal
  'visakhapatnam',
  'vizag',
  'gajuwaka',
  'anakapalle',
  'bheemunipatnam',
  'pendurthi',
  'madhurawada',
  'mvp colony',
  'seethammadhara',
  'siripuram',
  'kurmannapalem',
  // Vijayawada, Guntur & Amaravati Capital Region
  'vijayawada',
  'guntur',
  'amaravati',
  'mangalagiri',
  'tadepalli',
  'tenali',
  'ponnur',
  'bapatla',
  'narasaraopet',
  'sattenapalle',
  'machilipatnam',
  'gudivada',
  'nuzvid',
  'jaggayyapeta',
  'benz circle',
  'governorpet',
  'autonagar',
  'kanuru',
  'poranki',
  'gannavaram',
  // Tirupati & Chittoor Region
  'tirupati',
  'chandragiri',
  'srikalahasti',
  'renigunta',
  'chittoor',
  'madanapalle',
  'punganur',
  'nagari',
  'kuppam',
  'pileru',
  'alipiri',
  // Kurnool & Nandyal
  'kurnool',
  'nandyal',
  'adoni',
  'yemmiganur',
  'dhone',
  'allagadda',
  'nandikotkur',
  'banaganapalle',
  // Nellore
  'nellore',
  'gudur',
  'kavali',
  'sullurpeta',
  'naidupeta',
  'venkatagiri',
  'atmakur nellore',
  // East Godavari & Kakinada / Rajahmundry
  'kakinada',
  'rajahmundry',
  'rajamahendravaram',
  'samalkot',
  'pithapuram',
  'amalapuram',
  'ravulapalem',
  'mandapeta',
  'ramachandrapuram',
  'anaparthi',
  // West Godavari & Eluru
  'eluru',
  'bhimavaram',
  'tadepalligudem',
  'tanuku',
  'palakollu',
  'narasapuram',
  'jangareddygudem',
  // Kadapa & Anantapur
  'kadapa',
  'cuddapah',
  'proddatur',
  'pulivendula',
  'jammalamadugu',
  'badvel',
  'rayachoty',
  'rajampet',
  'anantapur',
  'anantapuramu',
  'hindupur',
  'guntakal',
  'dharmavaram',
  'tadipatri',
  'kadiri',
  'kalyandurg',
  'rayadurg',
  'puttaparthi',
  // Prakasam
  'ongole',
  'chirala',
  'markapur',
  'kandukur',
  'giddalur',
  'podili',
  'kanigiri',
  // Vizianagaram & Srikakulam
  'vizianagaram',
  'bobbili',
  'parvathipuram',
  'salur',
  'srikakulam',
  'amadalavalasa',
  'palasa',
  'ichchapuram',
  'sompeta',
  'rajam',
];

export const WARANGAL_KEYWORDS = TELANGANA_KEYWORDS;

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (x: number) => (x * Math.PI) / 180;
  const R = 6371; // Earth radius in km

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function isWithin60kmOfWarangal(lat: number, lon: number): boolean {
  const dist = haversineDistanceKm(
    lat,
    lon,
    WARANGAL_CENTER.lat,
    WARANGAL_CENTER.lon
  );
  return dist <= WARANGAL_CENTER.radiusKm;
}

export function isWithinAndhraOrTelangana(lat?: number | null, lon?: number | null): boolean {
  if (typeof lat !== 'number' || typeof lon !== 'number' || Number.isNaN(lat) || Number.isNaN(lon)) {
    return false;
  }
  // Bounds covering every district of Telangana & Andhra Pradesh
  return lat >= 12.6 && lat <= 20.0 && lon >= 76.7 && lon <= 84.9;
}

/**
 * Checks whether the location is within Andhra Pradesh or Telangana service areas
 */
export function isOperatingRegion(cityNameOrAddress: string): boolean {
  if (!cityNameOrAddress) return false;
  const lower = cityNameOrAddress.toLowerCase().trim();
  if (lower.includes('telangana') || lower.includes('andhra')) return true;
  // Every postal PIN in Telangana (50xxxx) & Andhra Pradesh (51xxxx-53xxxx)
  if (/\b5[0-3]\d{4}\b/.test(lower)) return true;

  const districtNames = [
    'medchal', 'malkajgiri', 'rangareddy', 'ranga reddy', 'yadadri', 'bhongir', 'ibrahimpatnam',
    'vikarabad', 'medak', 'sangareddy', 'siddipet', 'kamareddy', 'nirmal', 'adilabad',
    'komaram bheem', 'kumuram bheem', 'asifabad', 'mancherial', 'peddapalli', 'jagtial',
    'rajanna sircilla', 'karimnagar', 'hanumakonda', 'hanamkonda', 'warangal', 'mahabubabad',
    'bhupalpally', 'mulugu', 'khammam', 'bhadradri', 'kothagudem', 'suryapet', 'nalgonda',
    'nagarkurnool', 'mahabubnagar', 'wanaparthy', 'jogulamba', 'gadwal', 'narayanpet', 'jangaon',
    'srikakulam', 'parvathipuram', 'manyam', 'vizianagaram', 'visakhapatnam', 'alluri', 'araku', 'paderu',
    'anakapalli', 'kakinada', 'konaseema', 'east godavari', 'west godavari', 'eluru', 'ntr',
    'krishna', 'palnadu', 'guntur', 'bapatla', 'prakasam', 'nellore', 'tirupati', 'chittoor',
    'annamayya', 'ysr', 'kadapa', 'nandyal', 'kurnool', 'anantapur', 'sri sathya sai',
  ];
  if (districtNames.some((d) => lower.includes(d))) return true;

  return (
    TELANGANA_KEYWORDS.some((kw) => lower.includes(kw)) ||
    ANDHRA_PRADESH_KEYWORDS.some((kw) => lower.includes(kw))
  );
}

/**
 * Alias for isOperatingRegion covering Andhra Pradesh & Telangana
 */
export function isWarangalLocation(cityNameOrAddress: string): boolean {
  return isOperatingRegion(cityNameOrAddress);
}

export function getCityDisplayName(cityStr: string): string {
  if (!cityStr) return 'Warangal';
  return cityStr.split(',')[0].trim();
}

export interface AccurateLocationResult {
  cityName: string;
  formattedAddress: string;
  coords: { lat: number; lon: number; accuracy?: number | null };
  gpsFixed: boolean;
  permissionDenied?: boolean;
  isWarangal: boolean;
  isOperating: boolean;
}

function isNoisyPart(val: string): boolean {
  const s = val.trim();
  if (!s) return true;
  // Filter bare house numbers when full street is available, and Plus Codes (e.g. X9M5+7R)
  if (/^\d+[A-Za-z/-]*$/.test(s)) return true;
  if (/^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,}$/i.test(s)) return true;
  if (s.toLowerCase() === 'unnamed road') return true;
  return false;
}

function pushUniquePart(parts: string[], candidate?: string | null): void {
  const clean = String(candidate || '').trim();
  if (!clean || isNoisyPart(clean)) return;
  const lower = clean.toLowerCase();
  const alreadyPresent = parts.some(
    (p) =>
      p.toLowerCase() === lower ||
      p.toLowerCase().includes(lower) ||
      lower.includes(p.toLowerCase())
  );
  if (!alreadyPresent) {
    parts.push(clean);
  } else {
    // Prefer longer, more specific representation (e.g. "562 Bus Stand Road" over "Bus Stand Road")
    const idx = parts.findIndex((p) => lower.includes(p.toLowerCase()) && clean.length > p.length);
    if (idx !== -1) parts[idx] = clean;
  }
}

export async function reverseGeocodeExact(
  latitude: number,
  longitude: number
): Promise<{ cityName: string; formattedAddress: string }> {
  const parts: string[] = [];
  let city = '';
  let region = '';

  // 1. OpenStreetMap Nominatim (highest street/landmark/colony granularity)
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'DriverBeeCustomer/1.0' },
      }
    );
    clearTimeout(t);
    if (res.ok) {
      const json: any = await res.json();
      const addr = json?.address || {};
      const roadLine = [addr.house_number, addr.road || addr.pedestrian || addr.residential || addr.suburb_road]
        .filter(Boolean)
        .join(' ')
        .trim();
      const locality =
        addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || addr.village || addr.town || '';
      city = addr.city || addr.town || addr.state_district || addr.county || '';
      region = addr.state || '';

      pushUniquePart(parts, addr.amenity || addr.building || addr.shop || addr.office);
      pushUniquePart(parts, roadLine);
      pushUniquePart(parts, locality);
      pushUniquePart(parts, city);
      pushUniquePart(parts, region);
      if (parts.length === 0 && json?.display_name) {
        for (const seg of String(json.display_name).split(',').slice(0, 4)) {
          pushUniquePart(parts, seg);
        }
      }
    }
  } catch {
    // Continue to native/BigDataCloud geocoder
  }

  // 2. Native Expo / Android Geocoder enrichment
  try {
    const reverse = await Promise.race([
      Location.reverseGeocodeAsync({ latitude, longitude }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);

    if (reverse && reverse.length > 0) {
      const item = reverse[0];
      const streetLine = [item.streetNumber, item.street].filter(Boolean).join(' ').trim();
      const landmark = item.name && item.name !== item.street && item.name !== streetLine ? item.name : '';
      const area = item.district || item.subregion || '';
      city = city || item.city || item.subregion || item.district || '';
      region = region || item.region || '';

      pushUniquePart(parts, landmark);
      pushUniquePart(parts, streetLine);
      pushUniquePart(parts, area);
      pushUniquePart(parts, city);
      pushUniquePart(parts, region);
      if (item.postalCode && parts.length < 4) pushUniquePart(parts, item.postalCode);
    }
  } catch {
    // Native geocoder unavailable
  }

  // 3. Fast BigDataCloud locality fallback if still sparse
  if (parts.length < 2) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(
        `https://api-bdc.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
        { signal: controller.signal }
      );
      clearTimeout(t);
      if (res.ok) {
        const d: any = await res.json();
        city = city || d.city || d.locality || '';
        region = region || d.principalSubdivision || '';
        pushUniquePart(parts, d.locality || d.neighbourhood || d.cityDistrict);
        pushUniquePart(parts, city);
        pushUniquePart(parts, region);
      }
    } catch {}
  }

  const cityName =
    [city, region].filter(Boolean).join(', ') || `GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
  const formattedAddress =
    parts.length > 0
      ? parts.slice(0, 4).join(', ')
      : `Exact Pin (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`;

  return { cityName, formattedAddress };
}

export async function detectAccurateLocation(): Promise<AccurateLocationResult> {
  try {
    let { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') {
      const req = await Location.requestForegroundPermissionsAsync();
      status = req.status;
    }

    if (status !== 'granted') {
      return {
        cityName: 'Warangal, Telangana',
        formattedAddress: 'Warangal, Telangana',
        coords: { lat: WARANGAL_CENTER.lat, lon: WARANGAL_CENTER.lon, accuracy: null },
        gpsFixed: false,
        permissionDenied: true,
        isWarangal: true,
        isOperating: true,
      };
    }

    // Ensure high-accuracy Android network/fused provider is enabled when available
    if (Platform.OS === 'android') {
      try {
        await Location.enableNetworkProviderAsync();
      } catch {}
    }

    // Run immediate fused GPS query + continuous watcher + balanced fallback concurrently
    let bestLocation: Location.LocationObject | null = null;
    let settled = false;
    let watchSub: Location.LocationSubscription | null = null;

    bestLocation = await new Promise<Location.LocationObject | null>((resolve) => {
      const finish = (loc: Location.LocationObject | null) => {
        if (settled) return;
        settled = true;
        try {
          watchSub?.remove();
        } catch {}
        clearTimeout(maxTimer);
        resolve(loc || bestLocation);
      };

      const maxTimer = setTimeout(() => finish(bestLocation), 7500);

      // 1. Live continuous watcher (handles hardware GPS warm-up)
      Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 500,
          distanceInterval: 0,
        },
        (loc) => {
          if (settled) return;
          if (
            !bestLocation ||
            (loc.coords.accuracy ?? 999) < (bestLocation.coords.accuracy ?? 999)
          ) {
            bestLocation = loc;
          }
          if ((loc.coords.accuracy ?? 999) <= 25) {
            finish(loc);
          }
        }
      )
        .then((sub) => {
          if (settled) {
            sub.remove();
          } else {
            watchSub = sub;
          }
        })
        .catch(() => {});

      // 2. Immediate High-accuracy fused fix
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      })
        .then((immediate) => {
          if (settled || !immediate) return;
          if (
            !bestLocation ||
            (immediate.coords.accuracy ?? 999) <= (bestLocation.coords.accuracy ?? 999)
          ) {
            bestLocation = immediate;
          }
          if ((immediate.coords.accuracy ?? 999) <= 50) {
            finish(immediate);
          }
        })
        .catch(() => {
          // 3. Balanced / Wi-Fi / Cell fallback
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          })
            .then((balanced) => {
              if (!settled && balanced && !bestLocation) {
                bestLocation = balanced;
                finish(balanced);
              }
            })
            .catch(() => {});
        });
    });

    // Last resort: cached location if recent
    if (!bestLocation) {
      bestLocation = await Location.getLastKnownPositionAsync({ maxAge: 300000 }).catch(() => null);
    }

    if (bestLocation) {
      const { latitude, longitude, accuracy } = bestLocation.coords;
      const { cityName, formattedAddress } = await reverseGeocodeExact(latitude, longitude);
      const isOperating =
        isOperatingRegion(cityName) ||
        isOperatingRegion(formattedAddress) ||
        isWithinAndhraOrTelangana(latitude, longitude);

      return {
        cityName,
        formattedAddress,
        coords: {
          lat: Number(latitude.toFixed(6)),
          lon: Number(longitude.toFixed(6)),
          accuracy: accuracy ? Math.round(accuracy) : null,
        },
        gpsFixed: true,
        permissionDenied: false,
        isWarangal: isOperating,
        isOperating,
      };
    }

    // Network/IP fallback if device GPS returned nothing (e.g. Web HTTP / indoor no-GPS emulator)
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 4000);
      const ipRes = await fetch('https://ipwho.is/', { signal: controller.signal });
      clearTimeout(t);
      if (ipRes.ok) {
        const ipData: any = await ipRes.json();
        if (ipData?.success && ipData?.latitude && ipData?.longitude) {
          const lat = Number(ipData.latitude);
          const lon = Number(ipData.longitude);
          const { cityName, formattedAddress } = await reverseGeocodeExact(lat, lon);
          const isOperating =
            isOperatingRegion(cityName) ||
            isOperatingRegion(formattedAddress) ||
            isWithinAndhraOrTelangana(lat, lon);
          return {
            cityName,
            formattedAddress,
            coords: { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)), accuracy: null },
            gpsFixed: true,
            permissionDenied: false,
            isWarangal: isOperating,
            isOperating,
          };
        }
      }
    } catch {}
  } catch (e) {
    console.warn('[DriverBee] Location detection fallback:', e);
  }

  return {
    cityName: 'Warangal, Telangana',
    formattedAddress: 'Warangal, Telangana',
    coords: { lat: WARANGAL_CENTER.lat, lon: WARANGAL_CENTER.lon, accuracy: null },
    gpsFixed: false,
    isWarangal: true,
    isOperating: true,
  };
}
