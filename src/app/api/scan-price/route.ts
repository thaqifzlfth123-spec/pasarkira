import { NextResponse } from 'next/server';
import { callIlmuVision } from '@/lib/ilmu-vision';

export async function POST(request: Request): Promise<NextResponse> {
  // Two accepted input shapes: multipart FormData with a "photo" file
  // (browser), or JSON { photo_base64 } (tests and non-browser clients).
  const contentType = request.headers.get('content-type') ?? '';

  let base64: string | null = null;
  if (contentType.includes('application/json')) {
    let body: { photo_base64?: unknown };
    try {
      body = (await request.json()) as { photo_base64?: unknown };
    } catch {
      return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
    }
    if (typeof body.photo_base64 !== 'string' || body.photo_base64 === '') {
      return NextResponse.json({ error: 'photo_base64 is required' }, { status: 400 });
    }
    base64 = body.photo_base64;
  } else {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json({ error: 'invalid_form' }, { status: 400 });
    }
    const photo = form.get('photo');
    if (photo instanceof Blob && photo.size > 0) {
      base64 = Buffer.from(await photo.arrayBuffer()).toString('base64');
    } else {
      return NextResponse.json({ error: 'photo is required' }, { status: 400 });
    }
  }

  const parsed = await callIlmuVision(base64);

  return NextResponse.json(
    parsed
      ? { parsed, fallback: false }
      : { parsed: null, fallback: true },
  );
}
