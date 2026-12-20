export interface SocialLinkItem {
  id: string;
  label: string;
  handle: string;
  url: string;
}

/**
 * Editable creator metadata & social links used by Credits modal
 * and the one-click "Copy Socials" button in the main menu.
 */
export const CREATOR_CONFIG = {
  name: 'MrNezamestnany',
  roleCs: 'Autor konceptu, level design & produkce',
  roleEn: 'Creator, Level Design & Direction',
  version: '1.4',
  socials: [
    {
      id: 'youtube',
      label: 'YouTube',
      handle: '@MrNezamestnany',
      url: 'https://youtube.com/@MrNezamestnany',
    },
    {
      id: 'tiktok',
      label: 'TikTok',
      handle: '@mrnezamestnany',
      url: 'https://tiktok.com/@mrnezamestnany',
    },
    {
      id: 'instagram',
      label: 'Instagram',
      handle: '@mrnezamestnany',
      url: 'https://instagram.com/mrnezamestnany',
    },
    {
      id: 'discord',
      label: 'Discord',
      handle: 'MrNezamestnany',
      url: 'https://discord.gg/carparking2d',
    },
  ] as SocialLinkItem[],
};

export function getAllSocialsText(): string {
  return CREATOR_CONFIG.socials.map((s) => `${s.label}: ${s.url}`).join('\n');
}

/**
 * Typing any of these codes activates Developer Cheat Mode.
 */
export const DEV_CHEAT_CODES = ['devmode', 'cheat', 'parkpro'];
