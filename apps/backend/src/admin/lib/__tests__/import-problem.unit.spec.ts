import { describeImportProblem } from "../import-problem"

describe("import problem", () => {
  it("says nothing changed only when that is certain", () => {
    const certain = [
      describeImportProblem({ message: "Bad", body: { errors: [{}] } }, true),
      describeImportProblem({ message: "Bad", body: { nothing_changed: true } }, true),
      describeImportProblem(new Error("Failed to fetch"), false),
    ]
    certain.forEach((text) => expect(text).toContain("Nothing was changed"))
  })

  it("says the result is unknown when the server did not confirm", () => {
    for (const problem of [new Error("Failed to fetch"), { message: "Gateway timeout", body: {} }]) {
      const text = describeImportProblem(problem, true)
      expect(text).not.toContain("Nothing was changed")
      expect(text).toContain("Check the products")
    }
  })
})
