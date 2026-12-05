import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { welcomeFallback } from './welcome';

export const welcomeMessage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ timezone: z.string().min(1).max(100) }))
  .handler(async ({ context, data }) => {
    try {
      const { generateWelcome } = await import('./welcome.server');
      return await generateWelcome(context.userId, data.timezone);
    } catch {
      return { message: welcomeFallback, pending: false };
    }
  });