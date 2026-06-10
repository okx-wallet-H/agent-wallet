import { earnGraph } from "./graph";
import type { EarnPipelineInput } from "./types";

export interface PipelineCallbacks {
  onStage?: (stage: string, data?: any) => void;
  onComplete?: (state: any) => void;
  onError?: (error: string) => void;
}

export async function runEarnPipeline(
  input: EarnPipelineInput,
  initialState?: Record<string, unknown>,
  callbacks?: PipelineCallbacks,
) {
  try {
    callbacks?.onStage?.("parsing", {});

    const invokeState: Record<string, unknown> = {
      userInput: input.userInput,
      sessionId: input.sessionId || "",
      userId: input.userId || "",
      stage: "parsing",
      confirmedStrategyIndex: -1,
      ...initialState,
    };

    const finalState = await earnGraph.invoke(invokeState);

    if (finalState.error && finalState.stage !== "awaiting_confirmation") {
      callbacks?.onError?.(finalState.error);
    }

    callbacks?.onComplete?.(finalState);
    return finalState;
  } catch (err: any) {
    callbacks?.onError?.(err.message);
    throw err;
  }
}
