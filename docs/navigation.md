# Navigation and motion

The public site uses a production Next.js server. Public routes remain prerendered;
no database or request-time rendering is introduced. Next.js links prefetch full
public pages. `NavigationPrefetch` warms all nine public paths immediately
after hydration, including the current page and links in the closed mobile menu. It skips this background
work in development and on Save-Data or 2G connections. Normal links continue to
work if a visitor clicks before prefetch completes or a browser lacks native
view transitions.

## Navigation map

| Navigation                                               | Treatment                                                 |
| -------------------------------------------------------- | --------------------------------------------------------- |
| Header/footer main sections, home links, browser history | Concurrent 140–200 ms crossfade; no staged exit delay     |
| Concert overview to its detail page                      | Small forward slide and matching concert photograph morph |
| Choir overview card to its history                       | Small forward slide and matching choir photograph morph   |
| Choir detail breadcrumb to overview                      | Reverse slide and matching photograph morph               |

Each page owns a `PageTransition` before its first DOM node. The layout has no
transition wrapper. The live root keeps the footer outside the changing page snapshot. The header
is isolated in its own unanimated snapshot so it stays visible when a scrolled
card-to-detail navigation resets the viewport to the top. Shared photo names are unique to each choir/concert and
activate only for explicitly tagged deeper/return links. There are no dynamic
loading boundaries or reordering lists that need separate animation patterns.

The original React Bits homepage headline reveal is preserved. Page transitions
start immediately, run concurrently, and pass pointer events through to the live
page. Reduced-motion preferences disable page movement and morphs. Unsupported
browsers keep normal client-side navigation.

## Mobile browser canvas

The HTML and body backgrounds are black. Main content stays white. The header
and footer include top/bottom safe-area padding; `viewport-fit=cover` and a black
browser theme color continue the black identity into supported mobile browser
chrome and overscroll regions. Actual address-bar behavior remains controlled
by the browser and operating system.

## Regression checks

Run `bun run build`, install Playwright Chromium with `bunx playwright install
chromium`, then `bun run test:navigation`. `bun run test:server` starts an isolated production server on an allocated port,
not the development server. They check desktop and mobile navigation with new
documents and route payloads blocked after the initial prefetch, along
with native animation events, history, reduced motion, and the mobile canvas.
A failure means the content was not ready, not simply that a stopwatch threshold
was missed. The original closed-menu test failed against the previous static export.
