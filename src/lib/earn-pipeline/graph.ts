import { StateGraph } from "@langchain/langgraph";
import { EarnPipelineState } from "./state";
import { parseIntentNode } from "./parse-intent";
import { scanOpportunitiesNode } from "./scan-opportunities";
import { generateStrategyNode } from "./generate-strategy";
import { riskAssessmentNode } from "./risk-assessment";
import { presentPlanNode } from "./present-plan";
import { executeTradeNode } from "./execute-trade";

const workflow = new StateGraph(EarnPipelineState)
  .addNode("parseIntent", parseIntentNode)
  .addNode("scanOpportunities", scanOpportunitiesNode)
  .addNode("generateStrategy", generateStrategyNode)
  .addNode("riskAssessment", riskAssessmentNode)
  .addNode("presentPlan", presentPlanNode)
  .addNode("executeTrade", executeTradeNode)

  .addEdge("__start__", "parseIntent")
  .addEdge("parseIntent", "scanOpportunities")
  .addEdge("scanOpportunities", "generateStrategy")
  .addEdge("generateStrategy", "riskAssessment")
  .addEdge("riskAssessment", "presentPlan")

  .addConditionalEdges("presentPlan", (state: any) => {
    if (state.confirmedStrategyIndex >= 0 && state.strategies?.[state.confirmedStrategyIndex]) {
      return "executeTrade";
    }
    return "__end__";
  })

  .addEdge("executeTrade", "__end__");

export const earnGraph = workflow.compile();
