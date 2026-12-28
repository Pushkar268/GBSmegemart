import type { MedusaContainer } from "@medusajs/framework/types"
import { TransactionState } from "@medusajs/framework/orchestration"
import {
  ContainerRegistrationKeys,
  TransactionHandlerType,
} from "@medusajs/framework/utils"

type Runnable<Input, Output> = (container: MedusaContainer) => {
  run(args: { input: Input; context?: any }): Promise<{ result: any; transaction: any }>
  cancel(args: any): Promise<{ transaction: any }>
}

/**
 * Runs any number of workflows as one: if a later one fails, the finished ones
 * are undone, newest first. Their events wait for the calling workflow to
 * finish, so nothing hears about products that were rolled back.
 */
export class RunTogether {
  private readonly undo: (() => Promise<string[]>)[] = []
  private readonly context: Record<string, unknown>

  constructor(
    private readonly container: MedusaContainer,
    stepContext: { context?: Record<string, any>; idempotencyKey?: string }
  ) {
    this.context = {
      eventGroupId: stepContext.context?.eventGroupId,
      parentStepIdempotencyKey: stepContext.idempotencyKey,
      preventReleaseEvents: true,
    }
  }

  async run<Input, Output>(workflow: Runnable<Input, Output>, input: Input): Promise<Output> {
    const { result, transaction } = await workflow(this.container).run({
      input,
      context: { ...this.context },
    })
    this.undo.push(async () => {
      const cancelled = await workflow(this.container).cancel({
        transaction,
        transactionId: transaction.transactionId,
        context: { ...this.context },
        // Its message would only be "Unknown error"; the cause is read below.
        throwOnError: false,
      })
      if (cancelled.transaction.getState() === TransactionState.REVERTED) {
        return []
      }
      const causes = cancelled.transaction
        .getErrors(TransactionHandlerType.COMPENSATE)
        .map(({ action, error }: any) => `${action}: ${error?.stack ?? error?.message ?? error}`)
      return causes.length ? causes : ["Unknown cause"]
    })
    return result as Output
  }

  /**
   * Undoes as much as it can: one undo that fails does not stop the rest.
   * Returns whether everything was undone.
   */
  async undoAll(): Promise<boolean> {
    const logger = this.container.resolve(ContainerRegistrationKeys.LOGGER)
    let isClean = true
    for (const undo of this.undo.reverse()) {
      const problems = await undo().catch((error) => [String(error?.stack ?? error)])
      if (problems.length) {
        isClean = false
        logger.error(`Could not undo part of an import. ${problems.join("\n")}`)
      }
    }
    return isClean
  }
}
