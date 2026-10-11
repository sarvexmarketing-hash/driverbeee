import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function backendApiPlugin(): Plugin {
  return {
    name: 'backend-api-plugin',
    configureServer(server) {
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
        } else if (url.startsWith('/api/auth/token')) {
          modulePath = '/api/auth/token.ts';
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
          'vendor-supabase': ['@supabase/supabase-js'],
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
