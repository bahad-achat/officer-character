import { Link } from "react-router-dom"
import Container from "../components/Container"
import Icon from "../components/Icon"
import { setLocalStorage } from "../hooks"
import { OCPracticeInfo, OCSessionStatistics } from "../models"

const startPractice = () => {
  setLocalStorage("Session Statistics", {
    startDate: new Date().toString(),
  } as OCSessionStatistics)
  setLocalStorage("Practice Info", {
    remainingQuestionIndices: [],
    autoRestart: true,
  } as OCPracticeInfo)
}

const ReadingsPage = () => (
  <Container>
    <div className="page-header">
      <h1>מקראות</h1>
    </div>
    <ul className="list">
      <li>
        <Link
          className="row row-tall"
          to="/readings/practice"
          onClick={startPractice}
        >
          <Icon icon="dumbbell" />
          <span className="row-text">
            <span className="row-name">תרגול כללי</span>
            <span>שאלות אקראיות מכל המאגר, ללא הגבלת זמן או טעויות</span>
          </span>
          <Icon icon="chevron-left" />
        </Link>
      </li>
      <li>
        <Link className="row row-tall" to="/readings/chapters">
          <Icon icon="bookmark" />
          <span className="row-text">
            <span className="row-name">תרגול לפי פרק</span>
            <span>שאלות אקראיות מפרק אחד, ללא הגבלת זמן או טעויות</span>
          </span>
          <Icon icon="chevron-left" />
        </Link>
      </li>
    </ul>
  </Container>
)

export default ReadingsPage
