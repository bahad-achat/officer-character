import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  name: "משוב התנסות - צוער חונך צוער",
    group: "בה״די",
    color: "#6C6874",
    parameters: [
      {
        name: "phenomena",
        label: "תופעה",
        variadic: true,
        children: [
          { name: "axis", label: "ציר", tutorial: "מנהיגות/ערכים/מקצועיות" },
          { name: "name", label: "שם התופעה" },
          { name: "explanation", label: "הסבר קצר על התופעה" },
          {
            name: "examples",
            label: "דוגמאות לתופעה (לפחות 2)",
            isTypst: true,
          },
          {
            name: "importance",
            label: "חשיבות התופעה לקצין בצבא ההגנה לישראל",
          },
          { name: "extras", label: "נוסף" },
        ],
      },
      {
        name: "overview",
        label: "הערכה כללית על ההתנסות",
        isTypst: true,
      },
    ],
  };
