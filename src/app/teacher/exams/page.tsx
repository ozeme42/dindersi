import { redirect } from 'next/navigation';

export default function ExamsPage() {
    redirect('/teacher/exam-questions?tab=exams');
}
