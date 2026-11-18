import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";

export async function invalidatePublication(paths: string[], type?: "layout") {
  revalidateTag("publications", { expire: 0 });
  for (const path of paths) revalidatePath(path, type);
}
