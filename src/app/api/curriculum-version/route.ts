import { NextResponse } from 'next/server';
import { ensureContainerCurriculumFresh, readLocalCurriculumVersion } from '@/lib/live-curriculum-sync';

export const dynamic = 'force-dynamic';

export async function GET() {
    await ensureContainerCurriculumFresh();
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
