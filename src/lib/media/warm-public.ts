import "server-only";
import { library } from "./server";

// Populate the private Blob CDN for the current public inventory during build.
// Delivery still checks the current reference before serving any cached bytes.
export async function warmPublicImages() {
  const images = library();
  for (const id of await images.publicImageIds()) {
    const result = await images.delivery(id, false);
    if (!result || result.statusCode !== 200 || !result.stream)
      throw new Error(`Unable to warm published image ${id}`);
    await new Response(result.stream).arrayBuffer();
  }
}
