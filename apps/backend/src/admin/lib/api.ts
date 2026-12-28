/// <reference types="vite/client" />
declare const __BACKEND_URL__: string | undefined

const base = (__BACKEND_URL__ ?? "/").replace(/\/$/, "")

/** An error reply. `body` holds what the server said, such as a list of row errors. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly body: any
  ) {
    super(message)
  }
}

/** Calls the shop's own staff routes with the signed-in session. */
export async function staffApi<T>(
  path: string,
  options: { method?: "GET" | "POST" | "DELETE"; body?: unknown } = {}
): Promise<T> {
  const isForm = options.body instanceof FormData
  const response = await fetch(`${base}/admin/${path}`, {
    method: options.method ?? "GET",
    credentials: "include",
    headers: isForm || !options.body ? {} : { "content-type": "application/json" },
    body: isForm
      ? (options.body as FormData)
      : options.body
        ? JSON.stringify(options.body)
        : undefined,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(body.message ?? "Something went wrong. Please try again.", body)
  }
  return body
}
