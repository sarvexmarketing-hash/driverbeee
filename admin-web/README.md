# DriverBee Admin Website

The Admin Website is situated in the main web application root (`/admin`), preserving 100% of existing administrative operations, live dispatch feeds, driver verification queues, pricing management, and WhatsApp notification logs.

## Admin Features
- **Overview & Live Dispatch Board**: Real-time incoming bookings feed, manual driver assignment, status transitions (`pending` → `assigned` → `accepted` → `active` → `completed` → `cancelled`).
- **Driver Verification / KYC Queue**: Review pending applications, examine high-resolution Aadhaar, PAN, and Commercial Driving License documents via secure 300s TTL signed URLs, approve applications (automatically upgrading profile role to `driver`), or request document resubmissions with custom rejection reasons.
- **Fleet Management**: Monitor online/offline driver duty statuses, ratings, contact info, and active assignments.
- **Pricing Management**: Configure hourly base city rates (1h, 2h, 4h, 6h, 8h) and outstation per-kilometer rates.
- **WhatsApp Webhook & Audit Logs**: Monitor WhatsApp Cloud API notifications, payload deliveries, and document access audit records.

## Running the Admin Web Application
From the repository root:
```bash
npm run dev
```
Navigate to: `http://localhost:5173/admin`
Login with admin credentials (`admin@driverbee.in`).
