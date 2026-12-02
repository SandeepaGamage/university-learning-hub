import { Route, Routes } from 'react-router-dom'
import { AppShell } from '@/layout/AppShell'
import { UnitLayout } from '@/layout/UnitLayout'
import { HubDashboard } from '@/pages/HubDashboard'
import { UnitHome } from '@/pages/UnitHome'
import { WeekPage } from '@/pages/WeekPage'
import { LessonPage } from '@/pages/LessonPage'
import { NotFound } from '@/pages/NotFound'
import { Account } from '@/pages/Account'
import { Install } from '@/pages/Install'
import { Focus } from '@/pages/Focus'
import { Settings } from '@/pages/Settings'
import { Unsubscribe } from '@/pages/Unsubscribe'
import { DueToday } from '@/pages/review/DueToday'
import { Decks } from '@/pages/review/Decks'
import { Notes } from '@/pages/Notes'
import { Planner } from '@/pages/Planner'
import { MyProgress } from '@/pages/MyProgress'
import { Library } from '@/pages/Library'
import { BreakDaily, BreakGame, BreakRoom } from '@/pages/BreakRoom'
import { PlayLobby, PlayRoom } from '@/pages/PlayFriend'
import { AdminGate, AdminHome, AdminRelease } from '@/pages/admin/Admin'
import { AuthProvider } from '@/features/auth/auth'
import { RequireSignIn } from '@/features/auth/RequireSignIn'
import { QuizHub } from '@/pages/unit/QuizHub'
import { PracticeSession } from '@/pages/unit/PracticeSession'
import { Flashcards } from '@/pages/unit/Flashcards'
import { Comparisons, Coverage, Formulas, Glossary, Revision } from '@/pages/unit/Reference'
import { Search } from '@/pages/unit/Search'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="account" element={<Account />} />
          <Route path="install" element={<Install />} />
          <Route path="unsubscribe" element={<Unsubscribe />} />
          <Route element={<RequireSignIn />}>
            <Route index element={<HubDashboard />} />
            <Route path="focus" element={<Focus />} />
            <Route path="settings" element={<Settings />} />
            <Route path="review" element={<DueToday />} />
            <Route path="review/decks" element={<Decks />} />
            <Route path="notes" element={<Notes />} />
            <Route path="planner" element={<Planner />} />
            <Route path="progress" element={<MyProgress />} />
            <Route path="library" element={<Library />} />
            <Route path="break" element={<BreakRoom />} />
            <Route path="break/daily/:kind" element={<BreakDaily />} />
            <Route path="break/play" element={<PlayLobby />} />
            <Route path="break/play/:code" element={<PlayRoom />} />
            <Route path="break/:game" element={<BreakGame />} />
            <Route path="admin" element={<AdminGate />}>
              <Route index element={<AdminHome />} />
              <Route path="releases/:id" element={<AdminRelease />} />
            </Route>
            <Route path="units/:slug" element={<UnitLayout />}>
              <Route index element={<UnitHome />} />
              <Route path="weeks/:number" element={<WeekPage />} />
              <Route path="lessons/:lessonKey" element={<LessonPage />} />
              <Route path="quiz" element={<QuizHub />} />
              <Route path="practice" element={<PracticeSession />} />
              <Route path="flashcards" element={<Flashcards />} />
              <Route path="glossary" element={<Glossary />} />
              <Route path="formulas" element={<Formulas />} />
              <Route path="compare" element={<Comparisons />} />
              <Route path="revision" element={<Revision />} />
              <Route path="search" element={<Search />} />
              <Route path="coverage" element={<Coverage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
