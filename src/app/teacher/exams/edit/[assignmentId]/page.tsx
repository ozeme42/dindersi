import { redirect } from 'next/navigation';

export default async function EditExamPage({
    params,
}: {
    params: Promise<{ assignmentId: string }>;
}) {
    const { assignmentId } = await params;
    redirect(`/teacher/exam-questions?tab=create&edit=${encodeURIComponent(assignmentId)}`);
}
