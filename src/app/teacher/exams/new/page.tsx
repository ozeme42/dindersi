import { redirect } from 'next/navigation';

export default function NewExamPage() {
    redirect('/teacher/exam-questions?tab=create');
}
