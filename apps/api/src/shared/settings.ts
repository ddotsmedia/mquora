import { sharedPrisma } from './prisma';

// Settings an admin can change without a deploy. Every key here is read somewhere in the code,
// and the default is what the app did before the setting existed.
export type SettingDef = {
  key: string;
  label: string;
  description: string;
  type: 'boolean' | 'number';
  default: boolean | number;
  min?: number;
  max?: number;
};

export const SETTINGS: SettingDef[] = [
  {
    key: 'registration.requireApproval',
    label: 'New accounts need approval',
    description: 'When on, new sign-ups wait in the Waiting list until an admin approves them. When off, they can log in straight away.',
    type: 'boolean',
    default: true,
  },
  {
    key: 'posts.requireApproval',
    label: 'Every new question needs approval',
    description: 'When on, every question from a regular member waits in the Waiting list until an admin approves it, however many posts they have published. Staff questions publish straight away. When off, the next setting decides.',
    type: 'boolean',
    default: true,
  },
  {
    key: 'posts.autoPublishMinPosts',
    label: 'Published posts before auto-publish',
    description: 'An approved member whose posts have no links gets published instantly after this many published posts. Everyone else is reviewed first.',
    type: 'number',
    default: 3,
    min: 0,
    max: 50,
  },
  {
    key: 'limits.subcategoriesPerDay',
    label: 'New sub-categories per member per day',
    description: 'How many sub-categories a regular member can add in 24 hours. Admins are not limited.',
    type: 'number',
    default: 10,
    min: 0,
    max: 100,
  },
  {
    key: 'security.require2faForStaff',
    label: 'Require two-factor sign-in for staff',
    description: 'When on, admins, super admins and moderators who have not turned on two-factor sign-in are sent to their account settings to set it up before they can use the admin console. Turn it on only after you have set up your own.',
    type: 'boolean',
    default: false,
  },
];

const TTL_MS = 30_000;
const cache = new Map<string, { value: boolean | number; at: number }>();

export function settingDef(key: string) {
  return SETTINGS.find((s) => s.key === key);
}

export async function getSetting<T extends boolean | number>(key: string): Promise<T> {
  const def = settingDef(key);
  if (!def) throw new Error(`Unknown setting ${key}`);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  let value: boolean | number = def.default;
  try {
    const row = await sharedPrisma.systemSetting.findUnique({ where: { key }, select: { value: true } });
    if (row && typeof row.value === def.type) value = row.value as boolean | number;
  } catch {
    // Database hiccup: fall back to the default rather than blocking sign-ups or posts.
  }
  cache.set(key, { value, at: Date.now() });
  return value as T;
}

export async function saveSetting(key: string, value: boolean | number) {
  await sharedPrisma.systemSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  cache.set(key, { value, at: Date.now() });
}
