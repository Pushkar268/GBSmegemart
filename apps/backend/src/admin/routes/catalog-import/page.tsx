import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownTray, ArrowUpTray } from "@medusajs/icons"
import { Alert, Button, Container, Heading, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
import template from "../../../../../../docs/catalog-template.csv?raw"
import type { CatalogRowError } from "../../../lib/catalog-csv"
import { ApiError, staffApi } from "../../lib/api"

type Counts = { created: number; updated: number }

const downloadTemplate = () => {
  const url = URL.createObjectURL(new Blob([template], { type: "text/csv;charset=utf-8" }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = "gbs-mega-mart-products.csv"
  anchor.click()
  URL.revokeObjectURL(url)
}

const CatalogImportPage = () => {
  const client = useQueryClient()
  const picker = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<{ name: string; csv: string } | null>(null)

  const upload = (dry_run: boolean) =>
    staffApi<Counts>("catalog-import", {
      method: "POST",
      body: { csv: file!.csv, dry_run },
    })
  const check = useMutation({ mutationFn: () => upload(true) })
  const save = useMutation({
    mutationFn: () => upload(false),
    onSuccess: ({ created, updated }) => {
      toast.success(`${created} products added, ${updated} updated`)
      client.invalidateQueries()
    },
  })

  const problem = save.error ?? check.error
  const rowErrors: CatalogRowError[] =
    problem instanceof ApiError ? (problem.body.errors ?? []) : []

  const choose = async (chosen: File | undefined) => {
    check.reset()
    save.reset()
    setFile(chosen ? { name: chosen.name, csv: await chosen.text() } : null)
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading>Import products</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Add or update many products from a spreadsheet. Products missing from the file are left alone.
          </Text>
        </div>
        <Button size="small" variant="secondary" onClick={downloadTemplate}>
          <ArrowDownTray /> Download template
        </Button>
      </div>

      <div className="flex flex-col gap-y-4 px-6 py-4">
        <Text size="small">
          Fill in the template in Excel, then save it as <b>CSV UTF-8</b>. A cell left empty keeps what the shop already has.
        </Text>
        <div className="flex items-center gap-x-3">
          <input
            ref={picker}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            aria-label="Product file"
            onChange={(event) => {
              choose(event.target.files?.[0])
              // Lets the same file be chosen again after it is corrected.
              event.target.value = ""
            }}
          />
          <Button size="small" variant="secondary" onClick={() => picker.current?.click()}>
            Choose file
          </Button>
          <Text size="small" className="text-ui-fg-subtle">
            {file?.name ?? "No file chosen"}
          </Text>
        </div>
        <div className="flex gap-x-2">
          <Button
            size="small"
            variant="secondary"
            disabled={!file || save.isPending}
            isLoading={check.isPending}
            onClick={() => {
              save.reset()
              check.mutate()
            }}
          >
            Check file
          </Button>
          <Button
            size="small"
            disabled={!check.isSuccess || save.isSuccess}
            isLoading={save.isPending}
            onClick={() => save.mutate()}
          >
            <ArrowUpTray /> Import
          </Button>
        </div>

        {save.isSuccess ? (
          <Alert variant="success">
            Done: {save.data.created} added, {save.data.updated} updated.
          </Alert>
        ) : check.isSuccess && !save.error ? (
          <Alert variant="info">
            The file is fine. Importing will add {check.data.created} products and update {check.data.updated}.
          </Alert>
        ) : null}
        {problem && (
          <Alert variant="error">
            {rowErrors.length
              ? `${rowErrors.length} ${rowErrors.length === 1 ? "problem" : "problems"} found. Nothing was changed. Correct the file and choose it again.`
              : `Nothing was changed. ${problem.message}`}
          </Alert>
        )}
      </div>

      {rowErrors.length > 0 && (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Row</Table.HeaderCell>
              <Table.HeaderCell>Column</Table.HeaderCell>
              <Table.HeaderCell>Problem</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rowErrors.slice(0, 200).map((error, index) => (
              <Table.Row key={index}>
                <Table.Cell>{error.row}</Table.Cell>
                <Table.Cell>{error.column}</Table.Cell>
                <Table.Cell className="whitespace-normal">{error.message}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
      {rowErrors.length > 200 && (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          Showing the first 200 of {rowErrors.length} problems.
        </Text>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Import products",
  icon: ArrowUpTray,
})

export default CatalogImportPage
