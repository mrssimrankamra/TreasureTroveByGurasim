import { NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import cloudinary from '@/lib/cloudinary';

// Signs a Cloudinary upload so the admin's browser can send the photo straight to Cloudinary.
// Going through our own server was limited by Vercel to ~4.5 MB per request (and ~10 s to process),
// which is why larger phone photos (especially HEIC) failed.
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json({ success: false, error: 'Image storage is not configured' }, { status: 503 });
    }

    const body = await request.json().catch(() => ({}));
    // Browsers can't display HEIC, so those are stored as JPG
    const convertToJpg = body?.convertToJpg === true;

    const params: Record<string, string | number> = {
      folder: 'treasure_trove',
      // Stored no wider than 2000 px and compressed: a phone photo is often 3 MB and 4000 px wide, far more than the site ever shows
      transformation: 'c_limit,w_2000,q_auto:good',
      timestamp: Math.round(Date.now() / 1000),
      ...(convertToJpg ? { format: 'jpg' } : {}),
    };
    const signature = cloudinary.utils.api_sign_request(params, apiSecret);

    return NextResponse.json({ success: true, cloudName, apiKey, signature, ...params });
  } catch (error) {
    console.error('Upload signature error:', error);
    return NextResponse.json({ success: false, error: 'Failed to prepare upload' }, { status: 500 });
  }
}
