
import { getGeneralStats, getStudentProgressReports } from "./actions";
import { GeneralStatsDashboard, StudentProgressReports } from "./client-page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart3, Users } from 'lucide-react';
import { TeacherShell } from "@/components/teacher-shell";

export default async function TeacherStatsPage() {
  const generalStats = await getGeneralStats();
  const studentReportsResult = await getStudentProgressReports();

  return (
    <TeacherShell
      title="İstatistikler ve Raporlar"
      subtitle="Sınıf dağılımını, öğrenci kayıt grafiklerini ve bireysel ilerleme raporlarını inceleyin."
      icon={<BarChart3 className="h-5 w-5" />}
    >
       <Tabs defaultValue="general" className="w-full">
          <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2 bg-white border border-slate-200 p-1 rounded-xl h-auto">
            <TabsTrigger value="general" className="rounded-lg data-[state=active]:bg-indigo-600 data-[state=active]:text-white"><BarChart3 className="mr-2 h-4 w-4"/> Genel İstatistikler</TabsTrigger>
            <TabsTrigger value="progress-reports" className="rounded-lg data-[state=active]:bg-indigo-600 data-[state=active]:text-white"><Users className="mr-2 h-4 w-4"/> Öğrenci İlerleme Raporları</TabsTrigger>
          </TabsList>
          <TabsContent value="general" className="mt-6">
            <GeneralStatsDashboard {...generalStats} />
          </TabsContent>
          <TabsContent value="progress-reports" className="mt-6">
            <StudentProgressReports studentReports={studentReportsResult.data || []} />
          </TabsContent>
        </Tabs>
    </TeacherShell>
  )
}
