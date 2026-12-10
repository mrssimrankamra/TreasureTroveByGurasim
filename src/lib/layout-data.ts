import { unstable_cache } from 'next/cache';
import prisma from '@/lib/db';
import { buildBannerMessages } from '@/lib/banner-messages';

/**
 * The few things every store page needs in its header: the categories for the Shop menu and the announcement bar text.
 * They used to be fetched by the browser on every page load (two extra server calls per visit). Now the server reads them
 * once a minute and hands them to the page, so a visit costs no extra calls for them.
 */

export interface NavCategory {
  id: string;
  name: string;
  slug: string;
  subcategories: { id: string; name: string; slug: string }[];
}

export const getNavCategories = unstable_cache(
  async (): Promise<NavCategory[]> => {
    try {
      return await prisma.category.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true, slug: true, subcategories: { select: { id: true, name: true, slug: true }, orderBy: { name: 'asc' } } },
      });
    } catch (error) {
      console.error('Menu categories failed to load:', error);
      return [];
    }
  },
  ['nav-categories'],
  { revalidate: 60 }
);

export const getBannerMessages = unstable_cache(
  async (): Promise<string[]> => {
    try {
      return await buildBannerMessages();
    } catch (error) {
      console.error('Announcement bar failed to load:', error);
      return [];
    }
  },
  ['banner-messages'],
  { revalidate: 60 }
);
