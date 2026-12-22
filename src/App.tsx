import { lazy, Suspense, useEffect } from "react"
import {
  Anchor,
  DirectionProvider,
  Loader,
  MantineProvider,
} from "@mantine/core"
import { DatesProvider } from "@mantine/dates"
import { useColorScheme } from "@mantine/hooks"
import { BrowserRouter as Router, Link, Route, Routes } from "react-router-dom"
import Header from "./components/Header"
import DocumentsPage from "./pages/DocumentsPage"

import { ModalsProvider } from "@mantine/modals"
import "dayjs/locale/he"
import { Notifications } from "@mantine/notifications"
import MigrationStart from "./components/MigrationStart"
import MigrationFinish from "./components/MigrationFinish"
import ErrorBoundary from "./components/ErrorBoundary"
import RenewalNotice from "./components/RenewalNotice"
import { cssVariablesResolver, theme } from "./theme"

// Every page except the main one is loaded only when it is first opened.
const DocumentPage = lazy(() => import("./pages/DocumentPage"))
const SettingsPage = lazy(() => import("./pages/SettingsPage"))
const GuidePage = lazy(() => import("./pages/GuidePage"))
const NewDocumentPage = lazy(() => import("./pages/NewDocumentPage"))
const ReadingsPage = lazy(() => import("./pages/ReadingsPage"))
const ReadingsChaptersPage = lazy(() => import("./pages/ReadingsChaptersPage"))
const ReadingsPracticePage = lazy(() => import("./pages/ReadingsPracticePage"))

// Effects inside a Suspense boundary only run once its content is displayed.
const PageShown = ({ onShown }: { onShown: () => void }) => {
  useEffect(onShown, [])
  return null
}

const App = ({ onPageShown }: { onPageShown: () => void }) => {
  const colorScheme = useColorScheme()

  return (
    <DirectionProvider>
      <DatesProvider
        settings={{
          timezone: "Asia/Jerusalem",
          locale: "he",
          firstDayOfWeek: 0,
          weekendDays: [5, 6],
        }}
      >
        <MantineProvider
          forceColorScheme={colorScheme}
          theme={theme}
          cssVariablesResolver={cssVariablesResolver}
        >
          <Notifications />
          <ErrorBoundary>
            <Router>
              <ModalsProvider>
                <Header />
                <div className="app-content">
                  <MigrationStart />
                  <Suspense fallback={<Loader mt="xl" />}>
                    <Routes>
                      <Route path="/" Component={DocumentsPage} />
                      <Route path="/guide" Component={GuidePage} />
                      <Route
                        path="/finish-migration"
                        Component={MigrationFinish}
                      />
                      <Route path="/documents" Component={DocumentsPage} />
                      <Route
                        path="/documents/:document"
                        Component={DocumentPage}
                      />
                      <Route path="/readings" Component={ReadingsPage} />
                      <Route
                        path="/readings/practice"
                        Component={ReadingsPracticePage}
                      />
                      <Route
                        path="/readings/chapters"
                        Component={ReadingsChaptersPage}
                      />
                      <Route path="/settings" Component={SettingsPage} />
                      <Route
                        path="/documents/new"
                        Component={NewDocumentPage}
                      />
                      <Route
                        path="*"
                        element={
                          <p style={{ marginTop: 40 }}>
                            העמוד הזה לא קיים.{" "}
                            <Anchor component={Link} to="/" fz="inherit">
                              למסמכים
                            </Anchor>
                          </p>
                        }
                      />
                    </Routes>
                    <PageShown onShown={onPageShown} />
                  </Suspense>
                </div>
                <RenewalNotice />
              </ModalsProvider>
            </Router>
          </ErrorBoundary>
        </MantineProvider>
      </DatesProvider>
    </DirectionProvider>
  )
}

export default App
