import { NextRequest, NextResponse } from 'next/server';
import { ensureContainerCurriculumFresh, readLocalCurriculumVersion } from '@/lib/live-curriculum-sync';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    const force = request.nextUrl.searchParams.get('force') === '1';
    await ensureContainerCurriculumFresh(force);
    const version = await readLocalCurriculumVersion();
    return NextResponse.json(
        { version },
        {
            headers: {
                'Cache-Control': 'no-store, must-revalidate',
            },
        }
    );
}
