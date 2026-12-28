import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { RETAIL_MODULE } from "../modules/retail"
import type RetailModuleService from "../modules/retail/service"

export type BannerInput = {
  image_url: string
  alt: string
  link?: string | null
  position?: number
  is_active?: boolean
}

const createBannerStep = createStep(
  "create-banner",
  async (input: BannerInput, { container }) => {
    const retail: RetailModuleService = container.resolve(RETAIL_MODULE)
    const [last] = await retail.listBanners(
      {},
      { order: { position: "DESC" }, take: 1 }
    )
    const banner = await retail.createBanners({
      ...input,
      position: input.position ?? (last ? last.position + 1 : 0),
    })
    return new StepResponse(banner, banner.id)
  },
  async (id, { container }) => {
    if (id) {
      await container.resolve<RetailModuleService>(RETAIL_MODULE).deleteBanners(id)
    }
  }
)

const updateBannerStep = createStep(
  "update-banner",
  async (input: Partial<BannerInput> & { id: string }, { container }) => {
    const retail: RetailModuleService = container.resolve(RETAIL_MODULE)
    const { id, image_url, alt, link, position, is_active } =
      await retail.retrieveBanner(input.id)
    const banner = await retail.updateBanners(input)
    return new StepResponse(banner, { id, image_url, alt, link, position, is_active })
  },
  async (previous, { container }) => {
    if (previous) {
      await container.resolve<RetailModuleService>(RETAIL_MODULE).updateBanners(previous)
    }
  }
)

const deleteBannerStep = createStep(
  "delete-banner",
  async (id: string, { container }) => {
    await container.resolve<RetailModuleService>(RETAIL_MODULE).softDeleteBanners(id)
    return new StepResponse(id, id)
  },
  async (id, { container }) => {
    if (id) {
      await container.resolve<RetailModuleService>(RETAIL_MODULE).restoreBanners(id)
    }
  }
)

export const createBannerWorkflow = createWorkflow(
  "create-banner",
  (input: BannerInput) => new WorkflowResponse(createBannerStep(input))
)

export const updateBannerWorkflow = createWorkflow(
  "update-banner",
  (input: Partial<BannerInput> & { id: string }) =>
    new WorkflowResponse(updateBannerStep(input))
)

export const deleteBannerWorkflow = createWorkflow(
  "delete-banner",
  (input: { id: string }) => new WorkflowResponse(deleteBannerStep(input.id))
)
