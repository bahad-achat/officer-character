import { TemplateInfo } from "../typst";
import baseTypstCode from "./base.typ?raw";

import { config as workConfig } from "./work/config";
import { config as riskManagementConfig } from "./risk-management/config";
import { config as debriefConfig } from "./debrief/config";
import { config as planApprovalConfig } from "./plan-approval/config";
import { config as planApprovalInstructionalConfig } from "./plan-approval-instructional/config";
import { config as postExperienceDebriefConfig } from "./post-experience-debrief/config";
import { config as organizationOrderConfig } from "./organization-order/config";
import { config as meetingPlanConfig } from "./meeting-plan/config";
import { config as meetingSummaryConfig } from "./meeting-summary/config";
import { config as simulationProcessingConfig } from "./simulation-processing/config";
import { config as letterInMemoryConfig } from "./letter-in-memory/config";
import { config as cadetTutorsCadetFeedbackConfig } from "./cadet-tutors-cadet-feedback/config";
import { config as middleReviewConfig } from "./middle-review/config";
import { config as safraVeseifaConfig } from "./safra-veseifa/config";
import { config as opinionPaperConfig } from "./opinion-paper/config";
import { config as form24Config } from "./form-24/config";
import { config as form870Config } from "./form-870/config";
import { config as independenceDayAwardRecommendationConfig } from "./independence-day-award-recommendation/config";
import { config as formD1Config } from "./form-d1/config";
import { config as specialPopulationMeetingSummaryConfig } from "./special-population-meeting-summary/config";
import { config as tripPlanConfig } from "./trip-plan/config";
import { config as alonPlanCommandConfig } from "./alon-plan-command/config";
import { config as alonPlanInstructionalConfig } from "./alon-plan-instructional/config";
import { config as alonPlanTourConfig } from "./alon-plan-tour/config";
import { config as alonPostExperienceDebriefConfig } from "./alon-post-experience-debrief/config";

export const TEMPLATES: Record<string, TemplateInfo> = {
  "work": workConfig,
  "risk-management": riskManagementConfig,
  "debrief": debriefConfig,
  "plan-approval": planApprovalConfig,
  "plan-approval-instructional": planApprovalInstructionalConfig,
  "post-experience-debrief": postExperienceDebriefConfig,
  "organization-order": organizationOrderConfig,
  "meeting-plan": meetingPlanConfig,
  "meeting-summary": meetingSummaryConfig,
  "simulation-processing": simulationProcessingConfig,
  "letter-in-memory": letterInMemoryConfig,
  "cadet-tutors-cadet-feedback": cadetTutorsCadetFeedbackConfig,
  "middle-review": middleReviewConfig,
  "safra-veseifa": safraVeseifaConfig,
  "opinion-paper": opinionPaperConfig,
  "form-24": form24Config,
  "form-870": form870Config,
  "independence-day-award-recommendation": independenceDayAwardRecommendationConfig,
  "form-d1": formD1Config,
  "special-population-meeting-summary": specialPopulationMeetingSummaryConfig,
  "trip-plan": tripPlanConfig,
  "alon-plan-command": alonPlanCommandConfig,
  "alon-plan-instructional": alonPlanInstructionalConfig,
  "alon-plan-tour": alonPlanTourConfig,
  "alon-post-experience-debrief": alonPostExperienceDebriefConfig,
};

export const LIBRARY_CODE = baseTypstCode;