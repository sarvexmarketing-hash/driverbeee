import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { attachRealtimeWebSocketServer } from './src/services/realtimeService.ts';

function backendApiPlugin(): Plugin {
  return {
    name: 'backend-api-plugin',
    configureServer(server) {
      if (server.httpServer) {
        attachRealtimeWebSocketServer(server.httpServer);
      }
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';

        // 1. WhatsApp Webhook
        if (url.startsWith('/webhooks/whatsapp') || url.startsWith('/api/webhooks/whatsapp')) {
          try {
            const { default: handler } = await server.ssrLoadModule('/api/webhooks/whatsapp.ts');
            let rawBody = '';
            req.on('data', (chunk: any) => { rawBody += chunk; });
            req.on('end', async () => {
              try {
                (req as any).body = rawBody ? JSON.parse(rawBody) : {};
              } catch {
                (req as any).body = rawBody;
              }
              (req as any).rawBody = rawBody;
              await handler(req, res);
            });
            return;
          } catch (err) {
            console.error('[Vite Dev API] WhatsApp webhook error:', err);
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
            return;
          }
        }

        // 2. Real-Time SSE Endpoint (Immediate execution, streaming)
        if (url.startsWith('/api/realtime')) {
          try {
            const { default: handler } = await server.ssrLoadModule('/api/realtime.ts');
            await handler(req, res);
            return;
          } catch (err) {
            console.error('[Vite Dev API] Realtime SSE error:', err);
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
            return;
          }
        }

        // 3. Routing map for all other REST APIs
        let modulePath = '';
        if (url.startsWith('/api/notify-booking')) {
          modulePath = '/api/notify-booking.ts';
        } else if (url.startsWith('/api/bookings')) {
          modulePath = '/api/bookings.ts';
        } else if (url.startsWith('/api/drivers')) {
          modulePath = '/api/drivers.ts';
        } else if (url.startsWith('/api/profiles')) {
          modulePath = '/api/profiles.ts';
        } else if (url.startsWith('/api/wallet')) {
          modulePath = '/api/wallet.ts';
        } else if (url.startsWith('/api/family')) {
          modulePath = '/api/family.ts';
        } else if (url.startsWith('/api/driver-applications/upload-document')) {
          modulePath = '/api/driver-applications/upload-document.ts';
        } else if (url.startsWith('/api/driver-applications')) {
          modulePath = '/api/driver-applications/index.ts';
        } else if (url.startsWith('/api/admin/driver-applications')) {
          modulePath = '/api/admin/driver-applications.ts';
        } else if (url.startsWith('/api/driver-documents/stream')) {
          modulePath = '/api/driver-documents/stream.ts';
        } else if (url.startsWith('/api/health')) {
          modulePath = '/api/health.ts';
        } else if (url.startsWith('/api/pricing')) {
          modulePath = '/api/pricing.ts';
        } else if (url.startsWith('/api/payments')) {
          modulePath = '/api/payments.ts';
        } else if (url.startsWith('/api/chat')) {
          modulePath = '/api/chat.ts';
        } else if (url.startsWith('/api/calls')) {
          modulePath = '/api/calls.ts';
        } else if (url.startsWith('/api/auth/phone-otp')) {
          modulePath = '/api/auth/phone-otp.ts';
        } else if (url.startsWith('/api/auth/google')) {
          modulePath = '/api/auth/google.ts';
        } else if (url.startsWith('/api/auth/token')) {
          modulePath = '/api/auth/token.ts';
        } else if (url.startsWith('/api/banners')) {
          modulePath = '/api/banners.ts';
        } else if (url.startsWith('/api/vehicle-categories')) {
          modulePath = '/api/vehicle-categories.ts';
        } else if (url.startsWith('/api/referrals')) {
          modulePath = '/api/referrals.ts';
        } else if (url.startsWith('/api/locations')) {
          modulePath = '/api/locations.ts';
        } else if (url.startsWith('/api/notifications')) {
          modulePath = '/api/notifications.ts';
        } else if (url.startsWith('/api/admin/overview')) {
          modulePath = '/api/admin/overview.ts';
        } else if (url.startsWith('/api/files')) {
          modulePath = '/api/files.ts';
        } else if (url.startsWith('/api/matching')) {
          modulePath = '/api/matching.ts';
        } else if (url.startsWith('/api/scheduled-rides')) {
          modulePath = '/api/scheduled-rides.ts';
        } else if (url.startsWith('/api/safety')) {
          modulePath = '/api/safety.ts';
        } else if (url.startsWith('/api/trip-shares')) {
          modulePath = '/api/trip-shares.ts';
        } else if (url.startsWith('/api/ratings')) {
          modulePath = '/api/ratings.ts';
        } else if (url.startsWith('/api/incentives')) {
          modulePath = '/api/incentives.ts';
        } else if (url.startsWith('/api/demand')) {
          modulePath = '/api/demand.ts';
        } else if (url.startsWith('/api/fleets')) {
          modulePath = '/api/fleets.ts';
        } else if (url.startsWith('/api/corporate')) {
          modulePath = '/api/corporate.ts';
        } else if (url.startsWith('/api/fraud')) {
          modulePath = '/api/fraud.ts';
        } else if (url.startsWith('/api/ai-assistant')) {
          modulePath = '/api/ai-assistant.ts';
        } else if (url.startsWith('/api/driver-kyc')) {
          modulePath = '/api/driver-kyc.ts';
        } else if (url.startsWith('/api/finance')) {
          modulePath = '/api/finance.ts';
        } else if (url.startsWith('/api/dispatch')) {
          modulePath = '/api/dispatch.ts';
        } else if (url.startsWith('/api/rides/') || url.startsWith('/rides/')) {
          modulePath = '/api/rides.ts';
        }

        if (modulePath) {
          try {
            const { default: handler } = await server.ssrLoadModule(modulePath);
            let rawBody = '';
            req.on('data', (chunk: any) => { rawBody += chunk; });
            req.on('end', async () => {
              try {
                (req as any).body = rawBody ? JSON.parse(rawBody) : {};
              } catch {
                (req as any).body = rawBody;
              }
              await handler(req, res);
            });
            return;
          } catch (err) {
            console.error(`[Vite Dev API] Error handling ${url} with ${modulePath}:`, err);
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
            return;
          }
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), backendApiPlugin()],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-icons': ['lucide-react'],
        }
      }
    }
  },
  server: {
    port: 3000,
    open: false,
    host: true
  }
});
