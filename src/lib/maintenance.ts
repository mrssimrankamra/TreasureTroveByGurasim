import prisma from '@/lib/db';
import { DEFAULT_MAINTENANCE_TITLE, DEFAULT_MAINTENANCE_MESSAGE } from '@/lib/maintenance-defaults';

/**
 * Maintenance mode, switched on and off in Admin → Maintenance.
 * Stored as plain text in SiteSettings, so no migration is needed.
 */
export interface MaintenanceSettings {
  enabled: boolean;
  title: string;
  message: string;
  /** free text shown to customers, e.g. "around 6 PM today" (optional) */
  backAt: string;
}

export { DEFAULT_MAINTENANCE_TITLE, DEFAULT_MAINTENANCE_MESSAGE };

const KEYS = ['maintenance_enabled', 'maintenance_title', 'maintenance_message', 'maintenance_back_at'] as const;

// Every page request asks "is the store closed?", so the answer is remembered for a few seconds.
// Switching it on or off therefore takes effect within about 10 seconds.
const CACHE_MS = 10_000;
let cache: { at: number; value: MaintenanceSettings } | null = null;

function fromRows(rows: { key: string; value: string }[]): MaintenanceSettings {
  const v: Record<string, string> = {};
  for (const r of rows) v[r.key] = r.value;
  return {
    enabled: v.maintenance_enabled === 'true',
    title: v.maintenance_title?.trim() || DEFAULT_MAINTENANCE_TITLE,
    message: v.maintenance_message?.trim() || DEFAULT_MAINTENANCE_MESSAGE,
    backAt: v.maintenance_back_at?.trim() || '',
  };
}

export async function getMaintenance({ fresh = false }: { fresh?: boolean } = {}): Promise<MaintenanceSettings> {
  if (!fresh && cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  try {
    const rows = await prisma.siteSettings.findMany({ where: { key: { in: [...KEYS] } } });
    const value = fromRows(rows);
    cache = { at: Date.now(), value };
    return value;
  } catch (error) {
    // If the database can't be reached the store should behave as normal, not show a maintenance page
    console.error('Maintenance settings lookup failed:', error);
    return cache?.value ?? fromRows([]);
  }
}

export async function saveMaintenance(input: MaintenanceSettings): Promise<MaintenanceSettings> {
  const entries: Record<(typeof KEYS)[number], string> = {
    maintenance_enabled: input.enabled ? 'true' : 'false',
    maintenance_title: input.title.trim(),
    maintenance_message: input.message.trim(),
    maintenance_back_at: input.backAt.trim(),
  };
  for (const [key, value] of Object.entries(entries)) {
    await prisma.siteSettings.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  cache = null;
  return getMaintenance({ fresh: true });
}
