/**
 * The main parts of every template, in their order on the page, with the fields
 * that are in each of them. New parts are added between them, and the form is
 * divided by them. Templates that aren't here have no such parts.
 *
 * A part is found on the page by how its text starts, so the titles here have to
 * be the same as in the template.
 */
export interface TemplatePart {
  title: string
  fields: string[]
}

/** The titles of these are paragraphs, and not items of the main list. */
export const HEADING_TEMPLATES: Record<string, { nested: boolean }> = {
  "opinion-paper": { nested: false },
  "safra-veseifa": { nested: true },
}

/** Pages with a fixed design, that nothing can be added to. */
export const FIXED_TEMPLATES = ["letter-in-memory", "form-870"]

export const TEMPLATE_PARTS: Record<string, TemplatePart[]> = {
  debrief: [
    {
      title: "כללי",
      fields: [
        "event-moed",
        "event-location",
        "event-description",
        "event-results",
        "event-participants",
      ],
    },
    {
      title: "ממצאים",
      fields: ["background", "chronological-order", "additional-background"],
    },
    { title: "מסקנות", fields: ["causes", "mistakes", "notable-mentions"] },
    { title: "לקחים", fields: ["learned"] },
    { title: "המלצות", fields: ["suggestions"] },
  ],
  "plan-approval": [
    { title: "משימה", fields: ["main-mission", "responsibility", "success"] },
    {
      title: "מנהיג/ה",
      fields: [
        "why",
        "target-1",
        "goal-1",
        "challenge-1",
        "how-1",
        "goal-2",
        "challenge-2",
        "how-2",
        "target-2",
        "goal-3",
        "challenge-3",
        "how-3",
        "goal-4",
        "challenge-4",
        "how-4",
        "target-3",
        "goal-5",
        "challenge-5",
        "how-5",
        "goal-6",
        "challenge-6",
        "how-6",
        "challenges",
        "strengths-and-weaknesses",
      ],
    },
    { title: "מונהגים", fields: ["team-state"] },
    { title: "הקשר", fields: ["my-context", "relevant-context"] },
  ],
  "plan-approval-instructional": [
    { title: "משימה", fields: ["main-mission", "responsibility", "success"] },
    {
      title: "מנהיג/ה",
      fields: [
        "why",
        "target-1",
        "goal-1",
        "challenge-1",
        "how-1",
        "goal-2",
        "challenge-2",
        "how-2",
        "target-2",
        "goal-3",
        "challenge-3",
        "how-3",
        "goal-4",
        "challenge-4",
        "how-4",
        "target-3",
        "goal-5",
        "challenge-5",
        "how-5",
        "goal-6",
        "challenge-6",
        "how-6",
        "challenges",
        "strengths-and-weaknesses",
      ],
    },
    { title: "מונהגים", fields: ["team-state"] },
    { title: "הקשר", fields: ["my-context", "relevant-context"] },
    {
      title:
        "אם ההתנסות היא הדרכתית יש למלא את הפורמט הבא - אופן התנהלות השיעור/התנסות",
      fields: [
        "content-opening",
        "time-opening",
        "elements-opening",
        "content-body",
        "time-body",
        "elements-body",
        "content-end",
        "time-end",
        "elements-end",
        "general-question",
        "advancing-questions",
        "arguments-for",
        "arguments-against",
      ],
    },
  ],
  "post-experience-debrief": [
    {
      title: "סכם/י במילים שלך כיצד חווית את ההתנסות?",
      fields: ["experience-summary"],
    },
    { title: "פירוט", fields: ["details"] },
    {
      title:
        "פרט/י מה תיקח/י הלאה לתפקידך העתידי כקצין/ה מתוך התנהלותך במהלך ההתנסות",
      fields: ["future"],
    },
    {
      title: "דגשים למתנסים הבאים (מינימום 3 טיפים לבא/ה אחריך)",
      fields: ["tips"],
    },
    { title: "סיכום", fields: ["summary"] },
  ],
  "organization-order": [
    { title: "כללי", fields: ["general"] },
    { title: "מטרות", fields: ["goals"] },
    { title: "שיטה", fields: ["method"] },
    { title: "רציונאל", fields: ["rationale"] },
    { title: 'לו"ז עקרוני', fields: ["schedule"] },
    { title: "תחומי אחריות", fields: ["responsibilities"] },
    { title: "דגשים", fields: ["highlights"] },
  ],
  "meeting-plan": [
    {
      title: "כללי",
      fields: [
        "meeting-date",
        "meeting-title",
        "meeting-target",
        "meeting-duration",
        "meeting-leader",
        "meeting-location",
        "meeting-invitees",
      ],
    },
    { title: "לוח זמנים", fields: ["meeting-schedule"] },
    { title: "תחומי אחריות", fields: ["meeting-responsibilities"] },
    { title: "דגשים", fields: ["meeting-highlights"] },
  ],
  "meeting-summary": [
    {
      title: "כללי",
      fields: [
        "meeting-date",
        "meeting-title",
        "meeting-purpose",
        "meeting-participants",
      ],
    },
    {
      title: "סיכום מפקד וחלוקת אחריות",
      fields: ["meeting-summary-and-tasks"],
    },
  ],
  "simulation-processing": [
    { title: "שם המסומלצ/ת", fields: ["name"] },
    { title: "סוג הסימולציה", fields: ["simulation-type"] },
    { title: "איך הרגשת במהלך ביצוע הסימולציה?", fields: ["feeling"] },
    {
      title: "שתפ/י בנקודת אתגר שלך לאורך ביצוע הסימולציה",
      fields: ["challenge"],
    },
    {
      title: "שתפ/י בנקודת חוזק שלך לאורך ביצוע הסימולציה",
      fields: ["strength"],
    },
    { title: "האם את/ה מרוצה מהאופן בו פעלת?", fields: ["satisfied"] },
    { title: "מה היית עושה באופן אחר?", fields: ["would-change"] },
    {
      title: "האם תפיסתך הפיקודית באה לידי ביטוי? אם כן, באיזה אופן?",
      fields: ["leader-perception"],
    },
    { title: "מהן המסקנות שלך מביצוע הסימולציה?", fields: ["conclusions"] },
    {
      title:
        "אם מדובר בסימולציה בעיבוד צוותי - שתפ/י בכלים אשר קיבלת מהצוות במהלך עיבוד הסימולציה",
      fields: ["tools"],
    },
  ],
  "middle-review": [
    { title: "מטרה", fields: [] },
    {
      title: "כללי",
      fields: ["general-feelings", "personal-goals", "good", "bad"],
    },
    { title: "איך אני מרגיש/ה בפלוגה ובצוות?", fields: ["feeling-in-group"] },
    {
      title: "איך אני מרגיש/ה אל מול הסגל (מפק״ץ/מ״פ)?",
      fields: ["feeling-officers"],
    },
    {
      title: "רגע או תוכן בהכשרה שהיו משמעותיים עבורי",
      fields: ["important-moment"],
    },
    {
      title: "דיוק יעדים להמשך: במה אני הולכ/ת להתמקד בהמשך הדרך?",
      fields: ["future-tasks"],
    },
    { title: "התייחסויות נוספות", fields: ["notes"] },
  ],
  "safra-veseifa": [
    { title: "מבוא לעבודה", fields: ["introduction"] },
    {
      title: "גוף העבודה",
      fields: [
        "question-1",
        "question-2",
        "question-3",
        "question-4",
        "question-5",
      ],
    },
    { title: "סיכום העבודה", fields: ["summary"] },
    { title: "מקורות", fields: ["sources"] },
  ],
  "opinion-paper": [
    { title: "מבוא", fields: ["introduction"] },
    { title: "רקע", fields: ["background"] },
    { title: "הגדרת הבעיה", fields: ["problem-definition"] },
    { title: "נושא העמ״ט", fields: ["topic"] },
    { title: "מטרות העמ״ט", fields: ["objectives"] },
    { title: "הנחות יסוד", fields: ["base-assumptions"] },
    { title: "הנחות עבודה", fields: ["work-assumptions"] },
    { title: "שיטות עבודה", fields: ["methods"] },
    { title: "הצגת החלופות", fields: ["alternatives"] },
    {
      title: "ניתוח החלופות והשוואה ביניהן - שיטה א׳",
      fields: ["alternative-analysis-a"],
    },
    { title: "מסקנות ופתרונות - שיטה א׳", fields: ["conclusions-a"] },
    {
      title: "ניתוח החלופות והשוואה ביניהן - שיטה ב׳",
      fields: ["alternative-analysis-b"],
    },
    { title: "מסקנות ופתרונות - שיטה ב׳", fields: ["conclusions-b"] },
    { title: "ניתוח רגישות", fields: ["sensitivity"] },
    { title: "המלצות", fields: ["recommendations"] },
    { title: "סיכום", fields: ["conclusion"] },
    { title: "ביבליוגרפיה", fields: ["bibliography"] },
  ],
  "form-24": [
    { title: "המפקד", fields: [] },
    { title: "סעיף זה ימולא ע״י מנהלי המטווח", fields: [] },
    { title: "סעיף זה ימולא ע״י מפקד האימון", fields: [] },
    { title: "סעיף זה ימולא ע״י מפקדו של מפקד האימון", fields: [] },
    {
      title: "כללי",
      fields: [
        "event-date",
        "fire-area",
        "staff-count",
        "soldiers-count",
        "ratio",
        "outdoor-ratio",
      ],
    },
    {
      title: "מז״א",
      fields: [
        "expected-weather",
        "required-preparations",
        "required-approvals",
      ],
    },
    { title: "כוחות שכנים", fields: ["neighbor-forces"] },
    {
      title: "וידוא מוכנות לשטח",
      fields: [
        "driver-phone",
        "paramedic-phone",
        "evacuation-destination",
        "health-conditions",
        "pod-scan",
        "emergency-squad",
      ],
    },
    {
      title: "ניהול סיכונים משתנים",
      fields: [
        "training-framework",
        "staff-status",
        "neighbor-forces-status",
        "equipment-status",
        "risk",
      ],
    },
    { title: "דגשי מאשר האימון", fields: ["approval-notes"] },
    { title: "נספח דרכ״ש", fields: ["contact-list"] },
  ],
  "independence-day-award-recommendation": [
    {
      title: "פרטי המפקד/ת והחייל/ת",
      fields: [
        "commander-name",
        "commander-job",
        "soldier-name",
        "soldier-job",
        "familiarity-time",
      ],
    },
    { title: "מאפיינים מקצועיים", fields: ["is-outstanding"] },
    {
      title: "מאפיינים תעסוקתיים אישיים",
      fields: ["is-central-figure", "is-team-player"],
    },
    { title: "יוזמות/שינויים/פרויקטים", fields: ["did-initiate"] },
    { title: "חניכה", fields: ["did-mentor"] },
    {
      title: "מאפיינים ניהוליים (במידה ולמועמד/ת יש לפחות כפיפ/ה אחד/אחת)",
      fields: ["is-leader"],
    },
    { title: "התייחסות פתוחה", fields: ["extra"] },
    { title: "הצטיינות", fields: ["outstanding-attribute"] },
  ],
  "form-d1": [
    {
      title: "כללי",
      fields: [
        "unit-details",
        "event-details",
        "event-location",
        "event-participants",
        "event-schedule",
        "event-date",
        "food-and-drink",
        "event-instructor",
        "dress-code",
        "gift-distribution",
      ],
    },
    {
      title: "מענה הבטיחות",
      fields: [
        "safety-officer",
        "medical-response",
        "weather-forecast",
        "weather-notes",
        "physical-effort",
        "security-notes",
        "transportation",
        "safety-issues",
        "safety-book",
      ],
    },
  ],
  "special-population-meeting-summary": [
    {
      title: "רקע כללי",
      fields: [
        "family-background",
        "aliyah",
        "address-details",
        "family-support",
        "needs-housing",
        "is-satisfied-housing",
      ],
    },
    {
      title: "מצב כלכלי",
      fields: ["financial-difficulties", "work-permit", "financial-support"],
    },
    {
      title: "הסתגלות החייל/ת ביחידה",
      fields: ["social-adjustment", "tash-satisfaction", "issues"],
    },
    {
      title: "אוכלוסיית מפונים",
      fields: [
        "evacuation-time",
        "evacuation-benefits",
        "parents-job",
        "evacuation-registered",
        "difficult-issues",
        "evacuation-job-issues",
      ],
    },
    { title: "איחלתי לחייל/ת בהצלחה", fields: [] },
    { title: "העברתי את פורמט סיכום הראיון", fields: ["submission-date"] },
  ],
  "alon-plan-command": [
    { title: "כללי", fields: ["role", "duration"] },
    { title: "משימה", fields: ["main-mission", "success", "tutor-highlights"] },
    { title: "מנהיג", fields: ["why", "targets"] },
    {
      title: "מונהגים",
      fields: ["team-state", "leadership-concept", "followers-management"],
    },
    { title: "הקשר", fields: ["context-theme", "context-env"] },
    {
      title: "שלד השיעור",
      fields: [
        "content-opening",
        "time-opening",
        "content-body",
        "time-body",
        "content-end",
        "time-end",
      ],
    },
  ],
  "alon-plan-instructional": [
    { title: "משימה", fields: ["main-mission", "main-message"] },
    { title: "מנהיג", fields: ["why", "targets"] },
    { title: "מונהגים", fields: ["target-audience", "audience-reaction"] },
    { title: "הקשר", fields: ["timing", "conditions"] },
    {
      title: "שלד השיעור",
      fields: [
        "content-opening",
        "time-opening",
        "content-body",
        "time-body",
        "content-end",
        "time-end",
      ],
    },
  ],
  "alon-plan-tour": [
    { title: "משימה", fields: ["main-mission", "guidelines", "main-message"] },
    { title: "מנהיג", fields: ["why", "targets"] },
    { title: "מונהגים", fields: ["target-audience", "audience-reaction"] },
    { title: "הקשר", fields: ["timing", "conditions"] },
    { title: "שלד הסיור", fields: ["stations"] },
  ],
  "alon-post-experience-debrief": [
    { title: "משימה", fields: ["mission"] },
    { title: "הפקת לקחים", fields: ["learned-1", "learned-2"] },
  ],
}
