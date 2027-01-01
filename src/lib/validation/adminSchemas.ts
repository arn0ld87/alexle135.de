import { z } from 'astro/zod';

// Zentrale Zod-Schemas für die Admin-API-Route (messages).
// Bildet die real erlaubten Felder/Statuswerte aus src/lib/db/repositories.ts ab
// (ContactMessageStatus) — keine eigene Business-Logik, nur Form- und
// Wertebereichsprüfung.

// Zod v4: der `error`-Parameter deckt sowohl fehlende Felder als auch falsche
// Typen ab (`required_error`/`invalid_type_error` aus v3 existieren nicht mehr).
export const uuidSchema = z.uuid({ error: 'Ungültige ID.' });

export const contactMessageStatusSchema = z.enum(['open', 'answered', 'spam', 'follow_up'], {
  message: 'Ungültiger Status.',
});

export const patchMessageSchema = z.object({
  id: uuidSchema,
  handled: z.boolean().optional(),
  status: contactMessageStatusSchema.optional(),
});

export type PatchMessageInput = z.infer<typeof patchMessageSchema>;
