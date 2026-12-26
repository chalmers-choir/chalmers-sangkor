// Playwright runs on Node, while the private storage adapter requires Bun.
import { libraryImage } from "./library-image";
import { requireDisposableDatabase } from "../integration/disposable";

requireDisposableDatabase();
const [, , alt, credit] = process.argv;
console.log(await libraryImage(alt, credit));
