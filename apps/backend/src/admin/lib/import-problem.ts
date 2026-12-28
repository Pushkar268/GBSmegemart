type Problem = {
  message: string
  body?: { errors?: unknown[]; nothing_changed?: boolean }
}

/** Says what a failed check or import means for the shop, and never more than is known. */
export function describeImportProblem(problem: Problem, wasImporting: boolean) {
  const count = problem.body?.errors?.length
  if (count) {
    return `${count} ${count === 1 ? "problem" : "problems"} found. Nothing was changed. Correct the file and choose it again.`
  }
  if (!wasImporting || problem.body?.nothing_changed) {
    return `Nothing was changed. ${problem.message}`
  }
  return `The import may be partly done or still running. Check the products before trying again. ${problem.message}`
}
