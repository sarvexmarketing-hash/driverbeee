# DRIVERBEE DISPATCH ANALYTICS & DRIVER ECONOMICS
## Phase 3 — Milestone 3 Operational Intelligence

### 1. Zone Demand/Supply Intelligence
DriverBee monitors geographic demand and driver supply in real-time across Warangal and surrounding regions:
- **Demand Metric**: Active customer booking requests created in the zone within the preceding 60 minutes.
- **Supply Metric**: Verified, on-duty chauffeur partners currently available for assignment.
- **Demand/Supply Ratio**: $\text{Ratio} = \frac{\text{Active Requests}}{\max(1, \text{Available Drivers})}$.

#### Dynamic Repositioning Advisories
When demand outstrips supply, the platform automatically generates chauffeur repositioning advisories:
- **SURGE_WARNING**: Ratio $\ge 2.0$. Advises available drivers in neighboring low-demand zones to reposition.
- **HIGH_DEMAND**: $1.2 \le \text{Ratio} < 2.0$. Driver dispatch preference increases.
- **BALANCED**: $0.6 \le \text{Ratio} < 1.2$. Normal dispatch operations.
- **OVERSUPPLY**: Ratio $< 0.6$. Advises drivers toward commercial transit nodes.

---

### 2. Zone Demand Forecasting
Advisory forecasts across 1-hour, 3-hour, and 24-hour time horizons combine historical booking volume, day-of-week multipliers, and regional events:
- **Advisory Flag**: Explicitly tagged with `is_advisory = true` to maintain regulatory transparency.
- **Expected Trips & Surge Forecast**: Informs platform dynamic pricing models and partner scheduling recommendations.

---

### 3. Driver Economics Intelligence
The **Driver Economics Service** (`driverEconomicsService.ts`) calculates verified operational efficiency:
- **Earnings Per Online Hour**:
  $$\text{Earnings/Hour} = \frac{\text{Net Driver Earnings}}{\max(1.0, \text{Hours Online})}$$
- **Earnings Per Kilometer**:
  $$\text{Earnings/Km} = \frac{\text{Net Driver Earnings}}{\max(1.0, \text{Trip Kilometers Driven})}$$
- **Forward Advisory Forecasts**:
  Generates targeted earnings forecasts with transparent confidence levels ($0.85$ baseline) to incentivize peak-period driver duty without false earning guarantees.
