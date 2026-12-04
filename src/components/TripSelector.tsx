import React from 'react';
import { Plane } from 'lucide-react';
import { TripType } from '../types';
import { CityIcon, OutsideCityIcon, OneWayIcon } from './CustomTripIcons';

interface TripSelectorProps {
  selectedTrip: TripType;
  onSelectTrip: (trip: TripType) => void;
  activeCount?: string;
}

export const TripSelector: React.FC<TripSelectorProps> = ({
  selectedTrip,
  onSelectTrip,
  activeCount = '1,250+'
}) => {
  const tripOptions = [
    {
      id: 'airport' as TripType,
      title: 'Airport',
      subtitle: 'Pickup & drop transfers',
      Icon: ({ className }: { className?: string }) => (
        <div className={`rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 ${className}`}>
          <Plane className="w-5 h-5" />
        </div>
      ),
    },
    {
      id: 'city' as TripType,
      title: 'In-City',
      subtitle: 'Local rides & errands',
      Icon: CityIcon,
    },
    {
      id: 'outside' as TripType,
      title: 'Outstation',
      subtitle: 'Outstation trips',
      Icon: OutsideCityIcon,
    },
    {
      id: 'oneway' as TripType,
      title: 'Inter-City (1-way)',
      subtitle: 'Single drop-off trip',
      Icon: OneWayIcon,
    }
  ];

  return (
    <div className="space-y-2 sm:space-y-3">
      {/* Header with Title and 1,250+ count on the right */}
      <div className="flex items-baseline justify-between">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-navy-950 tracking-tight">
            Select Your Trip
          </h2>
          <p className="text-xs sm:text-sm text-navy-500 font-normal mt-0.5">
            Choose your destination type.
          </p>
        </div>

        <div className="text-right">
          <span className="text-base sm:text-lg font-bold text-navy-950 tracking-tight">
            {activeCount}
          </span>
        </div>
      </div>

      {/* 4-column Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3.5">
        {tripOptions.map((trip) => {
          const isSelected = selectedTrip === trip.id;
          const { Icon } = trip;

          return (
            <button
              key={trip.id}
              type="button"
              onClick={() => onSelectTrip(trip.id)}
              className={`relative cursor-pointer rounded-2xl p-2.5 sm:p-4 transition-all duration-150 select-none min-h-[72px] flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 text-center sm:text-left w-full ${
                isSelected
                  ? 'bg-white border-2 border-bee-600 shadow-sm'
                  : 'bg-[#F6F4EE] hover:bg-[#EFECE3] border border-transparent'
              }`}
            >
              {/* Custom SVG / PNG Icon */}
              <div className="w-8 h-8 sm:w-11 sm:h-11 flex-shrink-0 flex items-center justify-center">
                <Icon className="w-8 h-8 sm:w-10 sm:h-10" />
              </div>

              {/* Label */}
              <div className="flex-1 min-w-0">
                <div className="text-[11px] sm:text-sm font-bold text-navy-950 leading-tight">
                  {trip.title}
                </div>
                <div className="hidden sm:block text-[11px] text-navy-500 font-normal mt-0.5 truncate">
                  {trip.subtitle}
                </div>
              </div>

              {/* Gold/amber circle indicator when selected */}
              {isSelected && (
                <span className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rounded-full bg-bee-600 flex-shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
