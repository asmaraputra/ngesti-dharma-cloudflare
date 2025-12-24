import { ApiResponse } from "../../shared/types"

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include', // Include cookies for auth
    ...init
  })

  // Check if response is JSON before parsing
  const contentType = res.headers.get('content-type')
  if (!contentType || !contentType.includes('application/json')) {
    // Response is not JSON (e.g., "Internal Server Error" text)
    const text = await res.text()
    console.error(`[API Error] Non-JSON response from ${path}:`, {
      status: res.status,
      statusText: res.statusText,
      contentType,
      body: text.substring(0, 200) // Log first 200 chars
    })
    throw new Error(
      res.status >= 500
        ? 'Server error. Please try again later.'
        : text || `Request failed with status ${res.status}`
    )
  }

  let json: ApiResponse<T>
  try {
    json = await res.json() as ApiResponse<T>
  } catch (parseError) {
    console.error(`[API Error] Failed to parse JSON from ${path}:`, parseError)
    throw new Error('Server returned invalid response. Please try again.')
  }

  if (!res.ok || !json.success || json.data === undefined) {
    throw new Error(json.error || 'Request failed')
  }

  return json.data
}