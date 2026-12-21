import { ReactNode } from "react"
import Icon from "./Icon"

/** A part of the form, which can be closed. */
const FormSection = ({
  title,
  tools,
  children,
}: {
  title: string
  tools?: ReactNode
  children: ReactNode
}) => (
  <details className="section" open>
    <summary>
      <h2>{title}</h2>
      {tools && (
        // Using the tools doesn't close the section.
        <span className="section-tools" onClick={(e) => e.preventDefault()}>
          {tools}
        </span>
      )}
      <Icon icon="chevron-down" className="section-arrow" />
    </summary>
    <div className="fields">{children}</div>
  </details>
)

export default FormSection
