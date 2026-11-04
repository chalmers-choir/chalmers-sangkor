# Navigation and motion

The public site uses a production Next.js server. Home, concert listing and
concert detail read the current published snapshot per request; other public
pages remain prerendered. `NavigationPrefetch` warms the bounded public inventory
with the documented router API. Static pages are prepared in full; dynamic
concert routes may need a server request on navigation. Actual concert action
links use supported `prefetch={true}` to prepare their full route when visible.
Background inventory warming skips development, Save-Data and 2G connections.
Normal links work before prefetch completes and without native view transitions.

Publishing through a Server Action invalidates the affected paths and the
owner's prepared client routes. This does not broadcast to other browsers.
Already-open anonymous pages can remain unchanged until navigation or reload;
the publication regression test explicitly verifies this behavior. Drafts are
never part of public cache entries or the public navigation inventory.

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

Run `bun run test:server` for an isolated PostgreSQL-backed production build,
HTTP boundaries, public-page audits and desktop/mobile browser checks. Static
navigation tests block new document/route payloads after preparation; live
concert routes retain real server navigation and native transition checks.
History, reduced motion and the mobile canvas remain covered. The concert
workflow also warms the detail route, saves and previews privately, publishes,
checks all three public placements, then restores without discarding its draft.
