import "server-only";
import { library } from "./server";

// Read every published image during the build, so a missing original fails it.
// Delivery still checks the current reference before serving any bytes.
export async function warmPublicImages() {
  const images = library();
  for (const id of await images.publicImageIds()) {
    const result = await images.delivery(id, false);
    if (!result || result.statusCode !== 200 || !result.stream)
      throw new Error(`Unable to warm published image ${id}`);
    await new Response(result.stream).arrayBuffer();
  }
}
