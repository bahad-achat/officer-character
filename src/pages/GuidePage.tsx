import { Button } from "@mantine/core"
import Container from "../components/Container"
import Icon from "../components/Icon"

const GuidePage = () => {
  return (
    <Container>
      <div className="page-header">
        <h1>מדריך כתיבה</h1>
        <Button
          component="a"
          href="/instructions.pdf"
          variant="default"
          leftSection={<Icon icon="file-lines" />}
        >
          הוראות שימוש באתר
        </Button>
      </div>
      <p className="page-intro">
        באתר תוכלו לכתוב מסמכים בצורה נוחה והוא יעזור לכם לייצר אותם עם כתיבה
        צבאית נכונה.
      </p>
      <img className="guide" src="/guide.webp" alt="מדריך לכתיבה צבאית" />
    </Container>
  )
}

export default GuidePage
