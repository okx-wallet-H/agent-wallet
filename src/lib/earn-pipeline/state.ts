import { Annotation } from "@langchain/langgraph";
import type {
  EarnIntent, DeFiOpportunity, TokenPriceInfo, WalletBalanceInfo,
  EarnStrategy, ProtocolRisk, ExecutionResult, PipelineStage,
} from "./types";

export const EarnPipelineState = Annotation.Root({
  userInput: Annotation<string>(),
  sessionId: Annotation<string>(),
  userId: Annotation<string>(),

  intent: Annotation<EarnIntent>(),
  opportunities: Annotation<DeFiOpportunity[]>(),
  tokenPrices: Annotation<TokenPriceInfo[]>(),
  walletBalance: Annotation<WalletBalanceInfo>(),

  strategies: Annotation<EarnStrategy[]>(),
  riskReports: Annotation<ProtocolRisk[]>(),

  presentationMarkdown: Annotation<string>(),
  confirmedStrategyIndex: Annotation<number>(),

  executionResult: Annotation<ExecutionResult>(),
  error: Annotation<string>(),
  stage: Annotation<PipelineStage>(),
});
