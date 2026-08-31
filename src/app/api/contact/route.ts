import { NextResponse } from 'next/server';
import { sendContactEmail } from '@/lib/email';

import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';

const contactSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
  message: z.string().min(10).max(5000),
});

export async function POST(req: Request) {
  try {
    try {
      // Must use NextRequest if we want headers easily, but Request has headers too
      await checkRateLimit(req as any, 5, 'contact');
    } catch (e) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const body = await req.json();
    const result = contactSchema.safeParse(body);
    
    if (!result.success) {
      return NextResponse.json({ error: 'Invalid input data' }, { status: 400 });
    }
    
    const { name, email, message } = result.data;

    await sendContactEmail(name, email, message);

    return NextResponse.json({ success: true, message: 'Message sent successfully' });
  } catch (error) {
    console.error('Contact API Error:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
