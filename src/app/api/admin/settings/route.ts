import { z } from 'zod';
import { NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { deleteRemovedMedia } from '@/lib/media-server';

const settingsSchema = z.object({
  settings: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
});

export async function GET() {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const siteSettings = await prisma.siteSettings.findMany();
    const settings = siteSettings.reduce((acc, curr) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {} as Record<string, string>);

    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const result = settingsSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ error: 'Invalid settings object' }, { status: 400 });
    }
    const { settings } = result.data;

    // Photo lists that can shrink: remember them, so photos taken off are removed from the bucket afterwards
    const PHOTO_KEYS = ['hero_banners', 'testimonial_images'].filter((k) => k in settings);
    const before = PHOTO_KEYS.length ? await prisma.siteSettings.findMany({ where: { key: { in: PHOTO_KEYS } } }) : [];

    // Upsert each key-value pair
    for (const [key, value] of Object.entries(settings)) {
      await prisma.siteSettings.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) },
      });
    }

    if (before.length > 0) after(() => deleteRemovedMedia(before.map((r) => r.value), PHOTO_KEYS.map((k) => String(settings[k]))));

    revalidatePath('/');
    revalidatePath('/checkout');
    revalidatePath('/shop');
    revalidatePath('/cart');
    revalidatePath('/faq');
    revalidatePath('/product/[slug]', 'page');

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
