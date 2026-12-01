import { Route, Routes } from 'react-router-dom'
import { AppShell } from '@/layout/AppShell'
import { UnitLayout } from '@/layout/UnitLayout'
import { HubDashboard } from '@/pages/HubDashboard'
import { UnitHome } from '@/pages/UnitHome'
import { WeekPage } from '@/pages/WeekPage'
import { LessonPage } from '@/pages/LessonPage'
import { NotFound } from '@/pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HubDashboard />} />
        <Route path="units/:slug" element={<UnitLayout />}>
          <Route index element={<UnitHome />} />
          <Route path="weeks/:number" element={<WeekPage />} />
          <Route path="lessons/:lessonKey" element={<LessonPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
