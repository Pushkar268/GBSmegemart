import type { MedusaContainer } from "@medusajs/framework/types"

type Runnable<Input, Output> = (container: MedusaContainer) => {
  run(args: { input: Input; context?: any }): Promise<{ result: any; transaction: any }>
  cancel(args: any): Promise<unknown>
}

/**
 * Runs any number of workflows as one: if a later one fails, the finished ones
 * are undone, newest first. Their events wait for the calling workflow to
 * finish, so nothing hears about products that were rolled back.
 */
export class RunTogether {
  private readonly undo: (() => Promise<unknown>)[] = []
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
    this.undo.push(() =>
      workflow(this.container).cancel({
        transaction,
        transactionId: transaction.transactionId,
        context: { ...this.context },
      })
    )
    return result as Output
  }

  async undoAll() {
    for (const undo of this.undo.reverse()) {
      await undo()
    }
  }
}
