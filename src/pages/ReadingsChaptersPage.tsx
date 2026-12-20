import { ActionIcon } from "@mantine/core"
import { Link } from "react-router-dom"
import Container from "../components/Container"
import Icon from "../components/Icon"
import { chapters, questions } from "../questions"
import { setLocalStorage } from "../hooks"
import { OCPracticeInfo, OCSessionStatistics } from "../models"

const getQuestionIndices = (chapterIndex: number) =>
  questions.flatMap((question, index) =>
    question.chapter === chapterIndex + 1 ? [index] : [],
  )

const startPractice = (remainingQuestionIndices: number[]) => {
  setLocalStorage("Session Statistics", {
    startDate: new Date().toString(),
  } as OCSessionStatistics)
  setLocalStorage("Practice Info", {
    remainingQuestionIndices,
    autoRestart: false,
  } as OCPracticeInfo)
}

const ReadingsChaptersPage = () => (
  <Container>
    <div className="page-header">
      <ActionIcon component={Link} to="/readings" aria-label="חזרה למקראות">
        <Icon icon="arrow-right" />
      </ActionIcon>
      <h1>תרגול לפי פרק</h1>
    </div>
    <ul className="list">
      {chapters.map((chapter, chapterIndex) => {
        const indices = getQuestionIndices(chapterIndex)
        return (
          <li key={chapterIndex}>
            <Link
              className="row"
              to="/readings/practice"
              onClick={() => startPractice(indices)}
            >
              <span className="row-number">{chapterIndex + 1}</span>
              <span className="row-name">{chapter.name}</span>
              <span className="row-count">{indices.length} שאלות</span>
              <Icon icon="chevron-left" />
            </Link>
          </li>
        )
      })}
    </ul>
  </Container>
)

export default ReadingsChaptersPage
