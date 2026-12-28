import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownMini, ArrowUpMini, Photo, Trash } from "@medusajs/icons"
import {
  Button,
  Container,
  Heading,
  IconButton,
  Input,
  Label,
  Switch,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { staffApi } from "../../lib/api"

type Banner = {
  id: string
  image_url: string
  alt: string
  link: string | null
  position: number
  is_active: boolean
}

const AddBanner = ({ onAdded }: { onAdded: () => void }) => {
  const [picture, setPicture] = useState<File | null>(null)
  const [alt, setAlt] = useState("")
  const [link, setLink] = useState("")

  const add = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const upload = new FormData()
      upload.append("files", picture!)
      const { files } = await staffApi<{ files: { url: string }[] }>("uploads", {
        method: "POST",
        body: upload,
      })
      await staffApi("banners", {
        method: "POST",
        body: { image_url: files[0].url, alt, link: link.trim() || null },
      })
      form.reset()
    },
    onSuccess: () => {
      setPicture(null)
      setAlt("")
      setLink("")
      toast.success("Banner added")
      onAdded()
    },
    onError: (error) => toast.error("Not added", { description: error.message }),
  })

  return (
    <form
      className="grid grid-cols-1 items-end gap-4 px-6 py-4 md:grid-cols-4"
      onSubmit={(event) => {
        event.preventDefault()
        add.mutate(event.currentTarget)
      }}
    >
      <div className="flex flex-col gap-y-1">
        <Label htmlFor="banner-picture" size="small" weight="plus">
          Picture
        </Label>
        <input
          id="banner-picture"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          required
          className="txt-compact-small"
          onChange={(event) => setPicture(event.target.files?.[0] ?? null)}
        />
      </div>
      <div className="flex flex-col gap-y-1">
        <Label htmlFor="banner-alt" size="small" weight="plus">
          What it says
        </Label>
        <Input
          id="banner-alt"
          required
          placeholder="Festival offers on rice and oil"
          value={alt}
          onChange={(event) => setAlt(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-y-1">
        <Label htmlFor="banner-link" size="small" weight="plus">
          Page it opens (optional)
        </Label>
        <Input
          id="banner-link"
          placeholder="/in/categories/grocery"
          value={link}
          onChange={(event) => setLink(event.target.value)}
        />
      </div>
      <Button size="small" type="submit" isLoading={add.isPending}>
        Add banner
      </Button>
    </form>
  )
}

const BannersPage = () => {
  const client = useQueryClient()
  const prompt = usePrompt()
  const refresh = () => client.invalidateQueries({ queryKey: ["banners"] })
  const { data, error } = useQuery({
    queryKey: ["banners"],
    queryFn: () => staffApi<{ banners: Banner[] }>("banners"),
  })
  const banners = data?.banners ?? []

  const change = useMutation({
    mutationFn: async (work: () => Promise<unknown>) => work(),
    onError: (failure) => toast.error("Not saved", { description: failure.message }),
    onSettled: refresh,
  })
  const update = (id: string, body: Partial<Banner>) =>
    staffApi(`banners/${id}`, { method: "POST", body })

  /** Numbers every banner by its new place, so equal positions sort themselves out. */
  const move = (from: number, to: number) => {
    const order = [...banners]
    order.splice(to, 0, ...order.splice(from, 1))
    change.mutate(async () => {
      for (const [position, banner] of order.entries()) {
        if (banner.position !== position) {
          await update(banner.id, { position })
        }
      }
    })
  }

  const remove = async (banner: Banner) => {
    const confirmed = await prompt({
      title: "Delete this banner?",
      description: `"${banner.alt}" will disappear from the website. This cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Keep it",
    })
    if (confirmed) {
      change.mutate(() => staffApi(`banners/${banner.id}`, { method: "DELETE" }))
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Banners</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Pictures at the top of the home page, in this order. Wide pictures work best, about 1600 by 600.
        </Text>
      </div>
      <AddBanner onAdded={refresh} />
      {error && (
        <Text size="small" className="text-ui-fg-error px-6 py-4">
          {error.message}
        </Text>
      )}
      {data && !banners.length && (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          No banners yet.
        </Text>
      )}
      {banners.map((banner, index) => (
        <div key={banner.id} className="flex items-center gap-x-4 px-6 py-3" data-testid="banner-row">
          <img
            src={banner.image_url}
            alt=""
            className="bg-ui-bg-subtle h-14 w-36 rounded object-cover"
          />
          <div className="min-w-0 flex-1">
            <Text size="small" weight="plus" className="truncate">
              {banner.alt}
            </Text>
            <Text size="xsmall" className="text-ui-fg-subtle truncate">
              {banner.link ?? "Opens nothing"}
            </Text>
          </div>
          <Switch
            aria-label={`Show ${banner.alt}`}
            checked={banner.is_active}
            disabled={change.isPending}
            onCheckedChange={(is_active) => change.mutate(() => update(banner.id, { is_active }))}
          />
          <IconButton
            aria-label={`Move ${banner.alt} up`}
            variant="transparent"
            disabled={index === 0 || change.isPending}
            onClick={() => move(index, index - 1)}
          >
            <ArrowUpMini />
          </IconButton>
          <IconButton
            aria-label={`Move ${banner.alt} down`}
            variant="transparent"
            disabled={index === banners.length - 1 || change.isPending}
            onClick={() => move(index, index + 1)}
          >
            <ArrowDownMini />
          </IconButton>
          <IconButton
            aria-label={`Delete ${banner.alt}`}
            variant="transparent"
            disabled={change.isPending}
            onClick={() => remove(banner)}
          >
            <Trash />
          </IconButton>
        </div>
      ))}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Banners",
  icon: Photo,
})

export default BannersPage
