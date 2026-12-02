import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuth } from '@/lib/firebase-admin';

import { SESSION_COOKIE_NAME } from '@/lib/server-auth';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json().catch(() => null);
        const idToken = typeof body?.idToken === 'string' ? body.idToken : '';
        if (!idToken) {
            return NextResponse.json({ ok: false, error: 'Missing idToken' }, { status: 400 });
        }

        const adminAuth = getAdminAuth();
        await adminAuth.verifyIdToken(idToken);

        const res = NextResponse.json({ ok: true });
        res.cookies.set(SESSION_COOKIE_NAME, idToken, {
            httpOnly: true,
            sameSite: 'lax',
            path: '/',
            secure: process.env.NODE_ENV === 'production',
            maxAge: 60 * 60, // 1 saat (onIdTokenChanged ile yenilenir)
        });
        return res;
    } catch (error) {
        console.error('Auth session verification failed:', error);
        return NextResponse.json({ ok: false, error: 'Invalid token' }, { status: 401 });
    }
}

export async function DELETE() {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 0,
    });
    return res;
}
