'use client';

import React from 'react';
import { useAuth } from '@/context/auth-context';
import { TeacherDashboardView } from '@/components/teacher-dashboard-view';

export default function TeacherDashboardPage() {
    const { user } = useAuth();
    return <TeacherDashboardView user={user || {}} />;
}
