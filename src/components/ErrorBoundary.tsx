import { Button } from "@mantine/core"
import { Component, ReactNode } from "react"
import { openOldSite } from "../oldSite"
import { downloadStorage, getLocalStorageCopy } from "../utilities"

interface State {
  hasFailed: boolean
}

/**
 * When the site breaks while it is drawn, the screen would stay empty. The
 * saved documents are not touched by that, and the old site still opens them.
 */
class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasFailed: false }

  static getDerivedStateFromError(): State {
    return { hasFailed: true }
  }

  componentDidCatch(error: unknown) {
    console.error("The site failed to draw", error)
  }

  render() {
    if (!this.state.hasFailed) {
      return this.props.children
    }
    return (
      <main className="crash">
        <h1>משהו השתבש</h1>
        <p>
          המסמכים שלכם שמורים. נסו לטעון את העמוד מחדש, ואם זה חוזר אפשר להמשיך
          לעבוד באתר הישן. אפשר גם להוריד קובץ עם כל המסמכים, ליתר ביטחון.
        </p>
        <div className="crash-actions">
          <Button onClick={() => window.location.reload()}>טעינה מחדש</Button>
          <Button variant="default" onClick={openOldSite}>
            מעבר לאתר הישן
          </Button>
          <Button
            variant="subtle"
            onClick={() =>
              downloadStorage(getLocalStorageCopy(), "localStorage.json")
            }
          >
            הורדת המסמכים כקובץ
          </Button>
        </div>
      </main>
    )
  }
}

export default ErrorBoundary
