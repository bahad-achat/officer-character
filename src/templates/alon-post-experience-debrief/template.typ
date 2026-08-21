#let alon-post-experience-debrief(
  mission: "", learned-1: "", learned-2: "", ..ignored
) = [
  + *משימה*
    + *#s("סכם", "סכמי") במילים שלך כיצד חווית את ההתנסות:*
      
      #eval(mission, mode: "markup")
  + *הפקת לקחים*
    + *דגשים למתנסים הבאים*
      
      #eval(learned-1, mode: "markup")
    + *הצעות לשיפור ההתנסות*
      
      #eval(learned-2, mode: "markup")
]