import { TemplateInfo } from "../../typst";
import typstCode from "./template.typ?raw";

export const config: TemplateInfo = {
  typstPreamble: typstCode,
  name: "נייר מטה",
    group: "צה״לי",
    color: "#E63244",
    parameters: [
      {
        name: "introduction",
        label: "מבוא",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "background",
        label: "רקע",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "problem-definition",
        label: "הגדרת הבעיה",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "topic",
        label: "נושא העמ״ט",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "objectives",
        label: "מטרות העמ״ט",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "base-assumptions",
        label: "הנחות יסוד",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "work-assumptions",
        label: "הנחות עבודה",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "methods",
        label: "שיטות עבודה",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "alternatives",
        label: "הצגת החלופות (3 דפ״אות)",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "alternative-analysis-a",
        label: "ניתוח החלופות והשוואה ביניהן - שיטה א׳",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "conclusions-a",
        label: "מסקנות ופתרונות - שיטה א׳",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "alternative-analysis-b",
        label: "ניתוח החלופות והשוואה ביניהן - שיטה ב׳",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "conclusions-b",
        label: "מסקנות ופתרונות - שיטה ב׳",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "sensitivity",
        label: "ניתוח רגישות",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "recommendations",
        label: "המלצות",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "conclusion",
        label: "סיכום",
        isTypst: true,
        placeholder: "1. תתחילו לכתוב!",
      },
      {
        name: "bibliography",
        label: "ביבליוגרפיה",
        isTypst: true,
      },
    ],
  };
